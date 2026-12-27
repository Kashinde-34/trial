import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, CheckCircle2, HelpCircle, AlertCircle } from 'lucide-react';
import { PuzzleDifficulty, PuzzleType } from '../../types';

interface PuzzleChallengeProps {
  difficulty: PuzzleDifficulty;
  forcedType?: PuzzleType;
  onComplete: (puzzleLabel: string) => void;
}

const PUZZLE_POOL: PuzzleType[] = [
  'arithmetic',
  'binary',
  'logic-gate',
  'memory-grid',
  'sequence',
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

type GateOp = 'AND' | 'OR' | 'XOR' | 'NAND' | 'NOR';

function evalGate(op: GateOp, a: number, b: number): number {
  switch (op) {
    case 'AND':
      return a & b;
    case 'OR':
      return a | b;
    case 'XOR':
      return a ^ b;
    case 'NAND':
      return (a & b) ^ 1;
    case 'NOR':
      return (a | b) ^ 1;
  }
}

interface ArithmeticProblem {
  expression: string;
  answer: number;
}

function createArithmeticProblem(difficulty: PuzzleDifficulty): ArithmeticProblem {
  if (difficulty === 'standard') {
    const a = randInt(12, 39);
    const b = randInt(11, 29);
    const c = randInt(4, 15);
    return { expression: `${a} + ${b} - ${c}`, answer: a + b - c };
  }
  if (difficulty === 'hard') {
    const a = randInt(6, 14);
    const b = randInt(4, 9);
    const c = randInt(12, 35);
    return { expression: `(${a} × ${b}) + ${c}`, answer: a * b + c };
  }
  const a = randInt(7, 15);
  const b = randInt(5, 11);
  const c = randInt(18, 46);
  const d = randInt(4, 17);
  return { expression: `(${a} × ${b}) + ${c} - ${d}`, answer: a * b + c - d };
}

interface BinaryProblem {
  mode: 'bin' | 'hex';
  promptValue: string;
  answer: number;
  bits: number[];
}

function createBinaryProblem(difficulty: PuzzleDifficulty): BinaryProblem {
  if (difficulty === 'engineer' && Math.random() > 0.45) {
    const val = randInt(18, 127);
    return {
      mode: 'hex',
      promptValue: `0x${val.toString(16).toUpperCase().padStart(2, '0')}`,
      answer: val,
      bits: [],
    };
  }
  const width = difficulty === 'standard' ? 4 : difficulty === 'hard' ? 5 : 6;
  const maxVal = (1 << width) - 1;
  const val = randInt(Math.max(3, 1 << (width - 2)), maxVal);
  const binStr = val.toString(2).padStart(width, '0');
  const bits = binStr.split('').map(Number);
  return {
    mode: 'bin',
    promptValue: binStr,
    answer: val,
    bits,
  };
}

interface LogicCircuitProblem {
  gate1: GateOp;
  gate2: GateOp;
  a: number;
  b: number;
  c: number;
  expected: number;
}

function createLogicProblem(): LogicCircuitProblem {
  const ops: GateOp[] = ['AND', 'OR', 'XOR', 'NAND', 'NOR'];
  const gate1 = pickRandom(ops);
  const gate2 = pickRandom(ops);
  const a = randInt(0, 1);
  const b = randInt(0, 1);
  const c = randInt(0, 1);
  const mid = evalGate(gate1, a, b);
  const expected = evalGate(gate2, mid, c);
  return { gate1, gate2, a, b, c, expected };
}

function createMemoryPattern(difficulty: PuzzleDifficulty): number[] {
  const count = difficulty === 'standard' ? 4 : difficulty === 'hard' ? 5 : 6;
  const set = new Set<number>();
  while (set.size < count) {
    set.add(randInt(0, 15));
  }
  return Array.from(set);
}

function createSequenceNumbers(): number[] {
  const set = new Set<number>();
  while (set.size < 9) {
    set.add(randInt(1, 99));
  }
  return Array.from(set);
}

export function PuzzleChallenge({ difficulty, forcedType, onComplete }: PuzzleChallengeProps) {
  const [puzzleType] = useState<PuzzleType>(() => forcedType ?? pickRandom(PUZZLE_POOL));
  const [errorMsg, setErrorMsg] = useState('');

  // Arithmetic state
  const [mathProb, setMathProb] = useState<ArithmeticProblem>(() =>
    createArithmeticProblem(difficulty)
  );
  const [mathInput, setMathInput] = useState('');

  // Binary / Hex state
  const [binProb, setBinProb] = useState<BinaryProblem>(() => createBinaryProblem(difficulty));
  const [binInput, setBinInput] = useState('');
  const [showBitHint, setShowBitHint] = useState(false);

  // Logic gate state (require 2 consecutive correct answers)
  const [logicProb, setLogicProb] = useState<LogicCircuitProblem>(() => createLogicProblem());
  const [logicStreak, setLogicStreak] = useState(0);

  // Memory grid state
  const [memPattern, setMemPattern] = useState<number[]>(() => createMemoryPattern(difficulty));
  const [memPhase, setMemPhase] = useState<'memorize' | 'recall'>('memorize');
  const [memSelected, setMemSelected] = useState<number[]>([]);

  // Sequence tap state
  const [seqNums, setSeqNums] = useState<number[]>(() => createSequenceNumbers());
  const [seqTapped, setSeqTapped] = useState<number[]>([]);
  const seqSorted = useMemo(() => [...seqNums].sort((a, b) => a - b), [seqNums]);

  useEffect(() => {
    if (puzzleType !== 'memory-grid' || memPhase !== 'memorize') return;
    const t = window.setTimeout(() => {
      setMemPhase('recall');
    }, 2200);
    return () => clearTimeout(t);
  }, [puzzleType, memPhase, memPattern]);

  const handleMathSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const val = Number(mathInput.trim());
      if (mathInput.trim() === '' || !Number.isFinite(val)) {
        setErrorMsg('Enter the numeric result.');
        return;
      }
      if (val === mathProb.answer) {
        setErrorMsg('');
        onComplete('Arithmetic Puzzle');
      } else {
        setErrorMsg('Incorrect. Try again carefully.');
        setMathInput('');
      }
    },
    [mathInput, mathProb.answer, onComplete]
  );

  const handleBinarySubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const val = Number(binInput.trim());
      if (binInput.trim() === '' || !Number.isFinite(val)) {
        setErrorMsg('Enter the decimal value.');
        return;
      }
      if (val === binProb.answer) {
        setErrorMsg('');
        onComplete(binProb.mode === 'hex' ? 'Hex Conversion' : 'Binary Conversion');
      } else {
        setErrorMsg('Incorrect conversion. Check the bit weights.');
        setBinInput('');
      }
    },
    [binInput, binProb, onComplete]
  );

  const handleLogicAnswer = useCallback(
    (choice: number) => {
      if (choice === logicProb.expected) {
        setErrorMsg('');
        const nextStreak = logicStreak + 1;
        if (nextStreak >= 2) {
          onComplete('Logic Gate Circuit');
        } else {
          setLogicStreak(nextStreak);
          setLogicProb(createLogicProblem());
        }
      } else {
        setLogicStreak(0);
        setErrorMsg('Wrong output. Streak reset — evaluate a new circuit.');
        setLogicProb(createLogicProblem());
      }
    },
    [logicProb.expected, logicStreak, onComplete]
  );

  const handleMemoryTap = useCallback(
    (idx: number) => {
      if (memPhase !== 'recall') return;
      if (memSelected.includes(idx)) return;

      if (!memPattern.includes(idx)) {
        setErrorMsg('Wrong cell! Watch the new pattern carefully.');
        setMemSelected([]);
        setMemPattern(createMemoryPattern(difficulty));
        setMemPhase('memorize');
        return;
      }

      const next = [...memSelected, idx];
      setMemSelected(next);
      setErrorMsg('');
      if (next.length === memPattern.length) {
        onComplete('Memory Matrix');
      }
    },
    [difficulty, memPattern, memPhase, memSelected, onComplete]
  );

  const handleSequenceTap = useCallback(
    (num: number) => {
      if (seqTapped.includes(num)) return;
      const expected = seqSorted[seqTapped.length];
      if (num === expected) {
        const next = [...seqTapped, num];
        setSeqTapped(next);
        setErrorMsg('');
        if (next.length === seqSorted.length) {
          onComplete('Ascending Sequence');
        }
      } else {
        setErrorMsg(`Expected ${expected}, got ${num}. Sequence reset.`);
        setSeqTapped([]);
      }
    },
    [seqSorted, seqTapped, onComplete]
  );

  const regenerate = () => {
    setErrorMsg('');
    if (puzzleType === 'arithmetic') {
      setMathProb(createArithmeticProblem(difficulty));
      setMathInput('');
    } else if (puzzleType === 'binary') {
      setBinProb(createBinaryProblem(difficulty));
      setBinInput('');
    } else if (puzzleType === 'logic-gate') {
      setLogicProb(createLogicProblem());
      setLogicStreak(0);
    } else if (puzzleType === 'memory-grid') {
      setMemSelected([]);
      setMemPattern(createMemoryPattern(difficulty));
      setMemPhase('memorize');
    } else {
      setSeqNums(createSequenceNumbers());
      setSeqTapped([]);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-400">
            {puzzleType === 'arithmetic' && 'Mental Arithmetic'}
            {puzzleType === 'binary' &&
              (binProb.mode === 'hex' ? 'Hexadecimal to Decimal' : 'Binary to Decimal')}
            {puzzleType === 'logic-gate' && 'Digital Logic Gate'}
            {puzzleType === 'memory-grid' && '4×4 Memory Matrix'}
            {puzzleType === 'sequence' && 'Ascending Order Tap'}
          </p>
          <h3 className="text-lg font-semibold text-white">
            {puzzleType === 'arithmetic' && 'Solve the expression'}
            {puzzleType === 'binary' && 'Convert to base 10'}
            {puzzleType === 'logic-gate' && `Evaluate output (${logicStreak}/2)`}
            {puzzleType === 'memory-grid' &&
              (memPhase === 'memorize' ? 'Memorize lit cells' : 'Tap the cells you saw')}
            {puzzleType === 'sequence' && `Tap lowest to highest (${seqTapped.length}/9)`}
          </h3>
        </div>
        <button
          type="button"
          onClick={regenerate}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-700 bg-slate-800/80 text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
          title="New puzzle instance"
          aria-label="Generate new puzzle instance"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {puzzleType === 'arithmetic' && (
        <form onSubmit={handleMathSubmit} className="space-y-4">
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 px-5 py-7 text-center">
            <span className="font-mono text-3xl font-semibold tracking-tight text-white tabular-nums sm:text-4xl">
              {mathProb.expression} = ?
            </span>
          </div>
          <input
            type="number"
            inputMode="numeric"
            value={mathInput}
            onChange={(e) => setMathInput(e.target.value)}
            placeholder="Type answer"
            autoFocus
            className="h-14 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-center font-mono text-2xl text-white placeholder-slate-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
          />
          <button
            type="submit"
            className="h-13 w-full rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.99]"
          >
            Submit Answer
          </button>
        </form>
      )}

      {puzzleType === 'binary' && (
        <form onSubmit={handleBinarySubmit} className="space-y-4">
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 px-5 py-6 text-center">
            <div className="font-mono text-3xl font-semibold tracking-widest text-blue-400 tabular-nums sm:text-4xl">
              {binProb.mode === 'bin' ? `0b${binProb.promptValue}` : binProb.promptValue}
            </div>
            {binProb.mode === 'bin' && showBitHint && (
              <div className="mt-4 flex justify-center gap-3 font-mono text-xs text-slate-400 tabular-nums">
                {binProb.bits.map((bit, i) => {
                  const weight = 1 << (binProb.bits.length - 1 - i);
                  return (
                    <div key={i} className="flex flex-col items-center">
                      <span className={bit === 1 ? 'font-semibold text-white' : 'text-slate-600'}>
                        {bit}
                      </span>
                      <span className="mt-0.5 text-[11px] text-slate-500">{weight}</span>
                    </div>
                  );
                })}
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowBitHint((v) => !v)}
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showBitHint ? 'Hide place values' : 'Show place-value hint'}
            </button>
          </div>
          <input
            type="number"
            inputMode="numeric"
            value={binInput}
            onChange={(e) => setBinInput(e.target.value)}
            placeholder="Decimal value (base 10)"
            autoFocus
            className="h-14 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-center font-mono text-2xl text-white placeholder-slate-500 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
          />
          <button
            type="submit"
            className="h-13 w-full rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-500 active:scale-[0.99]"
          >
            Verify Decimal Value
          </button>
        </form>
      )}

      {puzzleType === 'logic-gate' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4">
            <svg
              viewBox="0 0 360 150"
              className="h-auto w-full"
              role="img"
              aria-label={`Circuit: (${logicProb.a} ${logicProb.gate1} ${logicProb.b}) ${logicProb.gate2} ${logicProb.c}`}
            >
              {/* Input labels */}
              <text x="16" y="34" fill="#94A3B8" fontFamily="JetBrains Mono" fontSize="13">
                A = {logicProb.a}
              </text>
              <text x="16" y="76" fill="#94A3B8" fontFamily="JetBrains Mono" fontSize="13">
                B = {logicProb.b}
              </text>
              <text x="16" y="124" fill="#94A3B8" fontFamily="JetBrains Mono" fontSize="13">
                C = {logicProb.c}
              </text>

              {/* Wires to Gate 1 */}
              <line x1="64" y1="30" x2="108" y2="30" stroke="#475569" strokeWidth="2.5" />
              <line x1="64" y1="72" x2="108" y2="72" stroke="#475569" strokeWidth="2.5" />

              {/* Gate 1 */}
              <rect
                x="108"
                y="18"
                width="74"
                height="66"
                rx="10"
                fill="#1E293B"
                stroke="#3B82F6"
                strokeWidth="2"
              />
              <text
                x="145"
                y="55"
                textAnchor="middle"
                fill="#F1F5F9"
                fontFamily="JetBrains Mono"
                fontWeight="600"
                fontSize="13"
              >
                {logicProb.gate1}
              </text>

              {/* Wire Gate 1 -> Gate 2 */}
              <polyline
                points="182,51 206,51 206,78 228,78"
                fill="none"
                stroke="#3B82F6"
                strokeWidth="2.5"
              />
              {/* Wire C -> Gate 2 */}
              <line x1="64" y1="120" x2="228" y2="120" stroke="#475569" strokeWidth="2.5" />

              {/* Gate 2 */}
              <rect
                x="228"
                y="62"
                width="74"
                height="70"
                rx="10"
                fill="#1E293B"
                stroke="#60A5FA"
                strokeWidth="2"
              />
              <text
                x="265"
                y="102"
                textAnchor="middle"
                fill="#F1F5F9"
                fontFamily="JetBrains Mono"
                fontWeight="600"
                fontSize="13"
              >
                {logicProb.gate2}
              </text>

              {/* Output wire */}
              <line x1="302" y1="97" x2="328" y2="97" stroke="#60A5FA" strokeWidth="2.5" />
              <text
                x="336"
                y="102"
                fill="#F1F5F9"
                fontFamily="JetBrains Mono"
                fontWeight="700"
                fontSize="15"
              >
                ?
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[0, 1].map((bit) => (
              <button
                key={bit}
                type="button"
                onClick={() => handleLogicAnswer(bit)}
                className="h-16 rounded-xl border border-slate-700 bg-slate-800 font-mono text-2xl font-bold text-white transition-colors hover:border-blue-500 hover:bg-blue-600/20 active:scale-[0.98]"
              >
                {bit}
              </button>
            ))}
          </div>
          <p className="text-center text-xs text-slate-400">
            Expression: ({logicProb.a} {logicProb.gate1} {logicProb.b}) {logicProb.gate2} {logicProb.c}
          </p>
        </div>
      )}

      {puzzleType === 'memory-grid' && (
        <div className="space-y-4">
          <div className="mx-auto grid max-w-[300px] grid-cols-4 gap-2.5">
            {Array.from({ length: 16 }).map((_, idx) => {
              const isTarget = memPattern.includes(idx);
              const isShown = memPhase === 'memorize' && isTarget;
              const isHit = memSelected.includes(idx);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={memPhase === 'memorize'}
                  onClick={() => handleMemoryTap(idx)}
                  aria-label={`Grid cell ${idx + 1}`}
                  className={`aspect-square rounded-xl border transition-all duration-150 ${
                    isShown
                      ? 'border-blue-400 bg-blue-500 shadow-lg shadow-blue-500/30'
                      : isHit
                        ? 'border-emerald-400 bg-emerald-500/80'
                        : 'border-slate-700 bg-slate-800/90 hover:border-slate-500'
                  }`}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-center gap-2 text-xs text-slate-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              {memPhase === 'memorize'
                ? `Hold tight — recalling ${memPattern.length} cells shortly...`
                : `Matched ${memSelected.length} of ${memPattern.length} cells`}
            </span>
          </div>
        </div>
      )}

      {puzzleType === 'sequence' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            {seqNums.map((num) => {
              const done = seqTapped.includes(num);
              return (
                <button
                  key={num}
                  type="button"
                  disabled={done}
                  onClick={() => handleSequenceTap(num)}
                  className={`h-16 rounded-xl border font-mono text-xl font-semibold tabular-nums transition-all ${
                    done
                      ? 'border-emerald-500/40 bg-emerald-600/20 text-emerald-300'
                      : 'border-slate-700 bg-slate-800 text-white hover:border-blue-500 hover:bg-slate-700 active:scale-[0.97]'
                  }`}
                >
                  {num}
                </button>
              );
            })}
          </div>
          <p className="text-center text-xs text-slate-400">
            Tap every number from smallest to largest without skipping.
          </p>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-medium text-red-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
