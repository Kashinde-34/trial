import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// Allow compressed JPEG camera captures (up to ~6MB JSON body)
app.use(express.json({ limit: '6mb' }));

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

let cachedAi: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

interface VerifyObjectRequest {
  targetObject?: unknown;
  imageBase64?: unknown;
  mimeType?: unknown;
}

interface VerifyObjectResponse {
  verified: boolean;
  confidence: number;
  detectedObject: string;
  feedback: string;
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    visionConfigured: getGeminiClient() !== null,
  });
});

app.post('/api/verify-object', async (req, res) => {
  const body = (req.body || {}) as VerifyObjectRequest;
  const rawTarget = typeof body.targetObject === 'string' ? body.targetObject.trim() : '';
  const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
  const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : 'image/jpeg';

  if (!rawTarget || rawTarget.length > 80) {
    res.status(400).json({ error: 'A valid target object name is required.' });
    return;
  }

  if (!rawImage) {
    res.status(400).json({ error: 'Camera image data is required.' });
    return;
  }

  if (!ALLOWED_MIME_TYPES.has(rawMime)) {
    res.status(400).json({ error: 'Unsupported image format. Use JPEG, PNG, or WebP.' });
    return;
  }

  const base64Data = rawImage.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
  if (!base64Data || base64Data.length < 100) {
    res.status(400).json({ error: 'Captured image appears empty. Please retake the photo.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'Image verification is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets, or switch to the hard puzzle backup.',
    });
    return;
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You are a strict, fair alarm clock wake-up verifier. Inspect the camera photo to confirm the user physically got out of bed and is clearly showing the requested household object. Do NOT accept blank/black frames, blurry unrecognizable blobs, screenshots of a screen showing the object, or wrong objects. If the requested object is genuinely and clearly present in the real-world photo, set verified=true. Otherwise set verified=false and briefly tell the user what you actually saw in one crisp sentence.',
      generation_config: {
        thinking_level: 'low',
      },
      input: [
        {
          type: 'image',
          mime_type: rawMime,
          data: base64Data,
        },
        {
          type: 'text',
          text: `Target household object to verify: "${rawTarget}". Is this real object clearly visible in the photo?`,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            verified: {
              type: 'boolean',
              description: 'True only if the requested real-world object is clearly visible.',
            },
            confidence: {
              type: 'integer',
              description: 'Confidence score from 0 to 100.',
            },
            detectedObject: {
              type: 'string',
              description: 'Short name of the main object seen in the photo.',
            },
            feedback: {
              type: 'string',
              description: 'One brief, direct sentence explaining the verdict.',
            },
          },
          required: ['verified', 'confidence', 'detectedObject', 'feedback'],
        },
      },
    });

    const jsonText = interaction.output_text?.trim() || '';
    if (!jsonText) {
      res.status(502).json({ error: 'Verification returned an empty response. Please try again.' });
      return;
    }

    const parsed = JSON.parse(jsonText) as Partial<VerifyObjectResponse>;
    const verified = Boolean(parsed.verified);
    const confidence =
      typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
        ? Math.max(0, Math.min(100, Math.round(parsed.confidence)))
        : verified
          ? 85
          : 20;

    res.json({
      verified: verified && confidence >= 60,
      confidence,
      detectedObject: typeof parsed.detectedObject === 'string' ? parsed.detectedObject : 'Unknown',
      feedback:
        typeof parsed.feedback === 'string' && parsed.feedback.trim()
          ? parsed.feedback.trim()
          : verified
            ? 'Object confirmed. Alarm ready to silence.'
            : `Could not confirm a ${rawTarget}. Please hold it clearly in frame with good light.`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unexpected verification error.';
    const lower = message.toLowerCase();
    if (lower.includes('api_key_invalid') || lower.includes('permission_denied')) {
      res.status(403).json({
        error: 'Gemini API key check failed. Please verify your key in Settings > Secrets.',
      });
      return;
    }
    if (lower.includes('resource_exhausted') || lower.includes('429')) {
      res.status(429).json({
        error: 'Verification quota temporarily reached. Try again shortly or use the hard puzzle backup.',
      });
      return;
    }
    console.error('Error in /api/verify-object:', message);
    res.status(502).json({
      error: 'Could not reach the object verifier right now. Retake or use the hard puzzle backup.',
    });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ChronoGrid server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
