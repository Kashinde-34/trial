import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Loader2,
  RefreshCw,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';

interface ObjectCameraChallengeProps {
  householdObjects: string[];
  onComplete: (objectName: string) => void;
  onFallbackToHardPuzzle: () => void;
}

interface VerificationState {
  status: 'idle' | 'verifying' | 'verified' | 'rejected' | 'error';
  message?: string;
  detectedObject?: string;
  confidence?: number;
}

function pickRandomObject(pool: string[], exclude?: string): string {
  const candidates = pool.filter((item) => item !== exclude);
  const source = candidates.length > 0 ? candidates : pool;
  if (source.length === 0) return 'Coffee Mug';
  return source[Math.floor(Math.random() * source.length)];
}

export function ObjectCameraChallenge({
  householdObjects,
  onComplete,
  onFallbackToHardPuzzle,
}: ObjectCameraChallengeProps) {
  const [targetObject, setTargetObject] = useState<string>(() =>
    pickRandomObject(householdObjects)
  );
  const [rerollsLeft, setRerollsLeft] = useState(1);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [verifyState, setVerifyState] = useState<VerificationState>({ status: 'idle' });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError('');
    setPreviewDataUrl(null);
    setVerifyState({ status: 'idle' });
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Live camera unavailable on this browser. Use the photo capture button below.');
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        'Camera permission denied or unavailable. Use "Take / Upload Photo" below or switch to the hard puzzle backup.'
      );
      setCameraActive(false);
    }
  }, [stopCamera]);

  useEffect(() => {
    startCamera();
    return () => {
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  const sendForVerification = useCallback(
    async (dataUrl: string) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setVerifyState({
          status: 'error',
          message:
            'You are offline. Camera photo verification needs internet — tap "Switch to 2 hard puzzles" below to turn off the alarm offline.',
        });
        return;
      }
      setVerifyState({ status: 'verifying', message: `Checking photo for ${targetObject}...` });
      try {
        const mimeMatch = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

        const resp = await fetch('/api/verify-object', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetObject,
            imageBase64: dataUrl,
            mimeType,
          }),
        });

        const payload = (await resp.json()) as {
          verified?: boolean;
          confidence?: number;
          detectedObject?: string;
          feedback?: string;
          error?: string;
        };

        if (!resp.ok) {
          setVerifyState({
            status: 'error',
            message: payload.error || 'Object verification failed. Try again or use puzzle backup.',
          });
          return;
        }

        if (payload.verified) {
          setVerifyState({
            status: 'verified',
            detectedObject: payload.detectedObject,
            confidence: payload.confidence,
            message: payload.feedback || `Verified: ${targetObject}`,
          });
          stopCamera();
          window.setTimeout(() => onComplete(targetObject), 750);
        } else {
          setVerifyState({
            status: 'rejected',
            detectedObject: payload.detectedObject,
            confidence: payload.confidence,
            message:
              payload.feedback ||
              `Not a clear match for ${targetObject}. Move closer to good light and retake.`,
          });
        }
      } catch {
        setVerifyState({
          status: 'error',
          message: 'Network error reaching verifier. Retake or use the hard puzzle backup.',
        });
      }
    },
    [onComplete, stopCamera, targetObject]
  );

  const captureFromVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video || !cameraActive) return;

    const canvas = document.createElement('canvas');
    const maxDim = 768;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const scale = Math.min(1, maxDim / Math.max(vw, vh));
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
    setPreviewDataUrl(dataUrl);
    sendForVerification(dataUrl);
  }, [cameraActive, sendForVerification]);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 768;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
          setPreviewDataUrl(dataUrl);
          sendForVerification(dataUrl);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    },
    [sendForVerification]
  );

  const handleReroll = () => {
    if (rerollsLeft <= 0) return;
    setTargetObject((prev) => pickRandomObject(householdObjects, prev));
    setRerollsLeft((r) => r - 1);
    setPreviewDataUrl(null);
    setVerifyState({ status: 'idle' });
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-400">Get out of bed &amp; photograph</p>
          <h3 className="text-2xl font-bold tracking-tight text-white">{targetObject}</h3>
        </div>
        {rerollsLeft > 0 && (
          <button
            type="button"
            onClick={handleReroll}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Swap ({rerollsLeft})
          </button>
        )}
      </div>

      {/* Viewfinder / Captured preview */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-slate-700 bg-slate-950">
        {previewDataUrl ? (
          <img
            src={previewDataUrl}
            alt={`Captured photo for ${targetObject}`}
            className="h-full w-full object-cover"
          />
        ) : (
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full object-cover ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
          />
        )}

        {!cameraActive && !previewDataUrl && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <Camera className="mb-3 h-10 w-10 text-slate-500" />
            <p className="text-sm font-medium text-slate-300">
              {cameraError || 'Starting camera...'}
            </p>
          </div>
        )}

        {verifyState.status === 'verifying' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/75 p-4 text-center backdrop-blur-xs">
            <Loader2 className="mb-2 h-8 w-8 animate-spin text-blue-400" />
            <p className="text-sm font-semibold text-white">Verifying {targetObject}...</p>
          </div>
        )}

        {verifyState.status === 'verified' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-emerald-950/80 p-4 text-center backdrop-blur-xs">
            <CheckCircle2 className="mb-2 h-10 w-10 text-emerald-400" />
            <p className="text-base font-bold text-white">Confirmed!</p>
            <p className="mt-1 text-xs text-emerald-200">{verifyState.message}</p>
          </div>
        )}
      </div>

      {/* Feedback Banner */}
      {(verifyState.status === 'rejected' || verifyState.status === 'error') && (
        <div
          role="alert"
          className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs ${
            verifyState.status === 'rejected'
              ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
              : 'border-red-500/35 bg-red-500/10 text-red-200'
          }`}
        >
          {verifyState.status === 'rejected' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          ) : (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          )}
          <div className="space-y-0.5">
            <p className="font-semibold">
              {verifyState.status === 'rejected'
                ? `Not confirmed${verifyState.detectedObject ? ` — saw ${verifyState.detectedObject}` : ''}`
                : 'Verification issue'}
            </p>
            <p className="opacity-90">{verifyState.message}</p>
          </div>
        </div>
      )}

      {/* Primary capture controls */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {cameraActive && !previewDataUrl ? (
          <button
            type="button"
            disabled={verifyState.status === 'verifying'}
            onClick={captureFromVideo}
            className="inline-flex h-13 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
          >
            <Camera className="h-4 w-4" />
            Snap &amp; Verify
          </button>
        ) : (
          <button
            type="button"
            disabled={verifyState.status === 'verifying'}
            onClick={() => {
              setPreviewDataUrl(null);
              setVerifyState({ status: 'idle' });
              if (!cameraActive) startCamera();
            }}
            className="inline-flex h-13 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 disabled:opacity-50"
          >
            <Camera className="h-4 w-4" />
            {previewDataUrl ? 'Retake Photo' : 'Retry Camera'}
          </button>
        )}

        <button
          type="button"
          disabled={verifyState.status === 'verifying'}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex h-13 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-50"
        >
          <Upload className="h-4 w-4" />
          Native Camera / Upload
        </button>
      </div>

      {/* Honest fallback if camera hardware/API is unavailable */}
      <button
        type="button"
        onClick={() => {
          stopCamera();
          onFallbackToHardPuzzle();
        }}
        className="w-full py-2 text-center text-xs font-medium text-slate-400 underline-offset-4 hover:text-slate-200 hover:underline"
      >
        Camera blocked or unavailable? Switch to 2 hard puzzles
      </button>
    </div>
  );
}
