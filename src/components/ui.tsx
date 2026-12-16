import { useEffect, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

export const PALETTE = ['#22d3ee', '#a78bfa', '#f472b6', '#facc15', '#34d399', '#fb923c', '#60a5fa', '#f87171', '#a3e635', '#e879f9'];
export const colorAt = (i: number) => PALETTE[i % PALETTE.length];

export type SpeedKey = 'slow' | 'normal' | 'fast';
export const SPEED_MS: Record<SpeedKey, number> = { slow: 1400, normal: 800, fast: 300 };

type Tone = 'green' | 'red' | 'amber' | 'cyan' | 'violet' | 'slate';

export function Card({
  title,
  subtitle,
  right,
  children,
  className = '',
}: {
  title?: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl shadow-black/30 backdrop-blur ${className}`}
    >
      {(title || right) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-lg font-semibold tracking-tight text-slate-100">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-slate-400">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  );
}

const BTN: Record<'primary' | 'secondary' | 'danger' | 'ghost', string> = {
  primary: 'bg-cyan-500 text-slate-950 hover:bg-cyan-400 shadow-md shadow-cyan-500/20',
  secondary: 'bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700',
  danger: 'bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/30',
  ghost: 'text-slate-300 hover:bg-slate-800',
};

export function Button({
  variant = 'secondary',
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BTN }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${BTN[variant]} ${className}`}
      {...rest}
    />
  );
}

export function NumInput({
  value,
  onChange,
  min = 0,
  max = 99,
  className = '',
  ...rest
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'min' | 'max' | 'type'>) {
  return (
    <input
      type="number"
      value={value}
      min={min}
      max={max}
      onChange={(e) => {
        const v = parseInt(e.target.value, 10);
        onChange(Number.isNaN(v) ? min : Math.min(max, Math.max(min, v)));
      }}
      className={`w-16 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-center text-sm text-slate-100 outline-none transition focus:border-cyan-500 ${className}`}
      {...rest}
    />
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
            o.value === value ? 'bg-slate-700 text-white shadow' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const TONE: Record<Tone, string> = {
  green: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  red: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  amber: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  cyan: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  violet: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
  slate: 'bg-slate-700/40 text-slate-300 border-slate-600',
};

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${TONE[tone]}`}>
      {children}
    </span>
  );
}

const STAT_TEXT: Record<Tone, string> = {
  green: 'text-emerald-300',
  red: 'text-rose-300',
  amber: 'text-amber-300',
  cyan: 'text-cyan-300',
  violet: 'text-violet-300',
  slate: 'text-slate-200',
};

export function Stat({ label, value, hint, tone = 'cyan' }: { label: string; value: ReactNode; hint?: string; tone?: Tone }) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
      <div className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold tabular-nums ${STAT_TEXT[tone]}`}>{value}</div>
      {hint && <div className="mt-0.5 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

/** Drives step-by-step animations. `pos` = number of revealed steps (0..total). */
export function usePlayback(total: number, resetKey: string, intervalMs: number) {
  const [raw, setRaw] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setRaw(0);
    setPlaying(false);
  }, [resetKey]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => setRaw((p) => p + 1), intervalMs);
    return () => window.clearInterval(id);
  }, [playing, intervalMs]);

  const pos = Math.min(raw, total);

  useEffect(() => {
    if (playing && pos >= total) setPlaying(false);
  }, [playing, pos, total]);

  return {
    pos,
    total,
    playing,
    play: () => {
      if (pos >= total) setRaw(0);
      setPlaying(true);
    },
    pause: () => setPlaying(false),
    step: (d: number) => {
      setPlaying(false);
      setRaw(Math.max(0, Math.min(total, pos + d)));
    },
    reset: () => {
      setPlaying(false);
      setRaw(0);
    },
    end: () => {
      setPlaying(false);
      setRaw(total);
    },
  };
}

export type Playback = ReturnType<typeof usePlayback>;

export function PlaybackControls({
  pb,
  speed,
  onSpeed,
}: {
  pb: Playback;
  speed: SpeedKey;
  onSpeed: (s: SpeedKey) => void;
}) {
  const pct = pb.total ? (pb.pos / pb.total) * 100 : 0;
  const iconBtn =
    'flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-100 transition hover:bg-slate-700 disabled:opacity-40';
  const finished = pb.total > 0 && pb.pos >= pb.total;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button className={iconBtn} onClick={pb.reset} disabled={pb.pos === 0} title="Reset">
          ⟲
        </button>
        <button className={iconBtn} onClick={() => pb.step(-1)} disabled={pb.pos === 0} title="Step back">
          ◀
        </button>
        <button
          className="h-9 min-w-[7.5rem] rounded-lg bg-cyan-500 px-4 text-sm font-semibold text-slate-950 shadow-md shadow-cyan-500/20 transition hover:bg-cyan-400 disabled:opacity-40"
          onClick={pb.playing ? pb.pause : pb.play}
          disabled={pb.total === 0}
        >
          {pb.playing ? '❚❚ Pause' : finished ? '↻ Replay' : pb.pos > 0 ? '▶ Resume' : '▶ Play'}
        </button>
        <button className={iconBtn} onClick={() => pb.step(1)} disabled={pb.pos >= pb.total} title="Step forward">
          ▶
        </button>
        <button className={iconBtn} onClick={pb.end} disabled={pb.pos >= pb.total} title="Skip to end">
          ⏭
        </button>
        <span className="ml-1 text-xs tabular-nums text-slate-500">
          step {pb.pos}/{pb.total}
        </span>
        <div className="ml-auto">
          <Segmented<SpeedKey>
            value={speed}
            onChange={onSpeed}
            options={[
              { value: 'slow', label: 'Slow' },
              { value: 'normal', label: 'Normal' },
              { value: 'fast', label: 'Fast' },
            ]}
          />
        </div>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-400 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function ProcChip({ id, color, muted = false }: { id: string; color: string; muted?: boolean }) {
  return (
    <span
      className={`pop-in inline-flex h-8 min-w-[2.5rem] items-center justify-center rounded-lg px-2 text-xs font-bold text-slate-950 ${
        muted ? 'opacity-50' : ''
      }`}
      style={{ background: color }}
    >
      {id}
    </span>
  );
}
