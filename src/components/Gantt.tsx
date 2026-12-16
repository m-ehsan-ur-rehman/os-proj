import type { Segment } from '../lib/scheduler';

interface GanttProps {
  segments: Segment[];
  colors: Record<string, string>;
  span: number;
  revealed?: number;
  height?: number;
  compact?: boolean;
}

/** Proportional Gantt chart. `revealed` animates the timeline up to a given time unit. */
export default function Gantt({ segments, colors, span, revealed, height = 56, compact = false }: GanttProps) {
  const total = Math.max(span, 1);
  const shown = revealed ?? total;
  const boundaries = new Set<number>();
  segments.forEach((s) => {
    boundaries.add(s.start);
    boundaries.add(s.end);
  });
  const ordered = [...boundaries].sort((a, b) => a - b);

  return (
    <div className="w-full">
      <div
        className="relative w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950"
        style={{ height }}
      >
        {segments.map((s, i) => {
          const visibleEnd = Math.min(s.end, shown);
          if (visibleEnd <= s.start) return null;
          const left = (s.start / total) * 100;
          const width = ((visibleEnd - s.start) / total) * 100;
          const idle = s.pid === null;
          return (
            <div
              key={`${s.start}-${i}`}
              className="absolute top-0 flex h-full items-center justify-center overflow-hidden border-r border-slate-950/70 text-xs font-bold text-slate-950 transition-all duration-300"
              style={{
                left: `${left}%`,
                width: `${width}%`,
                background: idle
                  ? 'repeating-linear-gradient(45deg,#1e293b 0 6px,#0f172a 6px 12px)'
                  : colors[s.pid!],
              }}
              title={idle ? `Idle t=${s.start}–${s.end}` : `${s.pid}: t=${s.start}–${s.end}`}
            >
              {!idle && width > 3.5 && <span>{s.pid}</span>}
              {idle && width > 8 && <span className="text-[10px] font-medium text-slate-500">idle</span>}
            </div>
          );
        })}
        {revealed !== undefined && revealed > 0 && revealed < total && (
          <div
            className="absolute top-0 h-full w-0.5 bg-white shadow-[0_0_12px_#fff] transition-all duration-300"
            style={{ left: `${(revealed / total) * 100}%` }}
          />
        )}
      </div>
      {!compact && (
        <div className="relative mt-1 h-4 text-[10px] text-slate-500">
          {ordered.map((b) => (
            <span key={b} className="absolute -translate-x-1/2 tabular-nums" style={{ left: `${(b / total) * 100}%` }}>
              {b}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
