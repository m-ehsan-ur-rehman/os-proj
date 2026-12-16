import { useMemo } from 'react';
import { ALGOS, simulate, type Proc } from '../lib/scheduler';
import { parseReferenceString, simulatePaging, type PageAlgo } from '../lib/paging';
import { Badge, Card, colorAt, Stat } from './ui';
import Gantt from './Gantt';

interface Props {
  procs: Proc[];
  quantum: number;
  refsText: string;
  frames: number;
}

const SERIES_COLORS = { wait: '#fbbf24', tat: '#22d3ee', resp: '#a78bfa' };
const PAGE_COLORS: Record<PageAlgo, string> = { FIFO: '#22d3ee', LRU: '#a78bfa', OPT: '#34d399' };

export default function Analytics({ procs, quantum, refsText, frames }: Props) {
  const runs = useMemo(() => ALGOS.map((a) => simulate(procs, a.id, quantum, false)), [procs, quantum]);
  const colors = useMemo(
    () => Object.fromEntries(procs.map((p, i) => [p.id, colorAt(i)])) as Record<string, string>,
    [procs],
  );
  const maxSpan = Math.max(1, ...runs.map((r) => r.makespan));

  const bestOf = (f: (r: (typeof runs)[number]) => number, mode: 'min' | 'max') => {
    const vals = runs.map(f);
    const target = mode === 'min' ? Math.min(...vals) : Math.max(...vals);
    return runs.filter((r) => f(r) === target).map((r) => r.algo);
  };
  const bestWait = bestOf((r) => r.avgWaiting, 'min');
  const bestResp = bestOf((r) => r.avgResponse, 'min');
  const bestUtil = bestOf((r) => r.cpuUtil, 'max');
  const nameOf = (id: string) => ALGOS.find((a) => a.id === id)?.name ?? id;

  // ----- Page replacement sweep -----
  const refs = useMemo(() => parseReferenceString(refsText), [refsText]);
  const sweep = useMemo(() => {
    const xs = [1, 2, 3, 4, 5, 6, 7];
    const rows = xs.map((f) => ({
      frames: f,
      FIFO: simulatePaging(refs, f, 'FIFO').faults,
      LRU: simulatePaging(refs, f, 'LRU').faults,
      OPT: simulatePaging(refs, f, 'OPT').faults,
    }));
    return rows;
  }, [refs]);
  const belady = sweep.find((r, i) => i > 0 && r.FIFO > sweep[i - 1].FIFO);
  const currentRow = sweep[Math.min(Math.max(frames, 1), 7) - 1];
  const pageBest = (['FIFO', 'LRU', 'OPT'] as PageAlgo[]).reduce((best, a) =>
    currentRow[a] < currentRow[best] ? a : best,
  'FIFO' as PageAlgo);

  return (
    <div className="space-y-6">
      {/* ---------- Summary ---------- */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Lowest avg waiting" value={bestWait.map(nameOf).join(' / ')} value2={`${runs.find((r) => r.algo === bestWait[0])!.avgWaiting} units`} tone="amber" />
        <SummaryCard label="Lowest avg response" value={bestResp.map(nameOf).join(' / ')} value2={`${runs.find((r) => r.algo === bestResp[0])!.avgResponse} units`} tone="violet" />
        <SummaryCard label="Highest CPU utilization" value={bestUtil.map(nameOf).join(' / ')} value2={`${runs.find((r) => r.algo === bestUtil[0])!.cpuUtil}%`} tone="green" />
        <SummaryCard label={`Fewest faults @ ${frames} frame${frames > 1 ? 's' : ''}`} value={pageBest} value2={`${currentRow[pageBest]} faults`} tone="cyan" />
      </div>

      {/* ---------- CPU comparison ---------- */}
      <Card
        title="1 · CPU Scheduling Comparison"
        subtitle={`All five algorithms on the same ${procs.length} processes (Round Robin quantum = ${quantum}).`}
      >
        <div className="thin-scroll overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500">
                <th className="pb-2">Algorithm</th>
                <th className="pb-2">Avg Waiting</th>
                <th className="pb-2">Avg Turnaround</th>
                <th className="pb-2">Avg Response</th>
                <th className="pb-2">CPU Util.</th>
                <th className="pb-2">Throughput</th>
                <th className="pb-2">Ctx Switches</th>
              </tr>
            </thead>
            <tbody>
              {runs.map((r) => {
                const cell = (ok: boolean) => (ok ? 'font-bold text-emerald-300' : 'text-slate-300');
                return (
                  <tr key={r.algo} className="border-t border-slate-800/80 tabular-nums">
                    <td className="py-2.5 font-semibold text-slate-100">{nameOf(r.algo)}</td>
                    <td className={cell(bestWait.includes(r.algo))}>{r.avgWaiting}</td>
                    <td className={cell(false)}>{r.avgTurnaround}</td>
                    <td className={cell(bestResp.includes(r.algo))}>{r.avgResponse}</td>
                    <td className={cell(bestUtil.includes(r.algo))}>{r.cpuUtil}%</td>
                    <td className={cell(false)}>{r.throughput}</td>
                    <td className={cell(false)}>{r.contextSwitches}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-500">Green = best value in that column. Change processes or quantum in the CPU Scheduling tab.</p>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Average times (units)</div>
            <GroupedBars
              groups={runs.map((r) => ({ label: r.algo, values: [r.avgWaiting, r.avgTurnaround, r.avgResponse] }))}
              series={[
                { name: 'Waiting', color: SERIES_COLORS.wait },
                { name: 'Turnaround', color: SERIES_COLORS.tat },
                { name: 'Response', color: SERIES_COLORS.resp },
              ]}
            />
          </div>
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">CPU utilization (%)</div>
            <div className="space-y-3 pt-2">
              {runs.map((r) => (
                <div key={r.algo}>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-slate-300">{nameOf(r.algo)}</span>
                    <span className="font-semibold tabular-nums text-emerald-300">{r.cpuUtil}%</span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-700"
                      style={{ width: `${r.cpuUtil}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Gantt charts side by side (same time scale)</div>
          <div className="space-y-3">
            {runs.map((r) => (
              <div key={r.algo} className="grid grid-cols-[72px_1fr] items-center gap-3">
                <span className="text-xs font-semibold text-slate-300">{nameOf(r.algo)}</span>
                <Gantt segments={r.segments} colors={colors} span={maxSpan} height={34} compact />
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* ---------- Page replacement comparison ---------- */}
      <div className="grid gap-6 xl:grid-cols-12">
        <Card
          className="xl:col-span-7"
          title="2 · Page Fault Comparison"
          subtitle={`Faults for each frame count using the reference string on the Memory tab (${refs.length} references).`}
        >
          <FaultChart
            xs={sweep.map((r) => r.frames)}
            series={[
              { name: 'FIFO', color: PAGE_COLORS.FIFO, ys: sweep.map((r) => r.FIFO) },
              { name: 'LRU', color: PAGE_COLORS.LRU, ys: sweep.map((r) => r.LRU) },
              { name: 'Optimal', color: PAGE_COLORS.OPT, ys: sweep.map((r) => r.OPT) },
            ]}
          />
          <div className="mt-4">
            {belady ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                ⚠ <b>Belady’s anomaly</b> detected for FIFO: adding frames raised the fault count to {belady.FIFO} at{' '}
                {belady.frames} frames. LRU and Optimal never show this behaviour.
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-sm text-slate-400">
                No Belady’s anomaly in this sweep. Try the “Belady’s anomaly” preset on the Memory tab.
              </div>
            )}
          </div>
        </Card>

        <Card className="xl:col-span-5" title="3 · Faults by Frame Count" subtitle="Hits = references − faults.">
          <div className="thin-scroll overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="pb-2">Frames</th>
                  <th className="pb-2 text-cyan-300">FIFO</th>
                  <th className="pb-2 text-violet-300">LRU</th>
                  <th className="pb-2 text-emerald-300">Optimal</th>
                </tr>
              </thead>
              <tbody>
                {sweep.map((r) => (
                  <tr key={r.frames} className={`border-t border-slate-800/80 tabular-nums ${r.frames === frames ? 'bg-cyan-500/5' : ''}`}>
                    <td className="py-2 font-semibold text-slate-200">{r.frames}</td>
                    {(['FIFO', 'LRU', 'OPT'] as PageAlgo[]).map((a) => (
                      <td key={a} className={`py-2 ${r[a] === Math.min(r.FIFO, r.LRU, r.OPT) ? 'font-bold text-emerald-300' : 'text-slate-300'}`}>
                        {r[a]}
                        <span className="ml-1 text-[10px] text-slate-500">({refs.length - r[a]} hit)</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {(['FIFO', 'LRU', 'OPT'] as PageAlgo[]).map((a) => (
              <Stat
                key={a}
                label={a === 'OPT' ? 'Optimal' : a}
                value={currentRow[a]}
                hint={`faults @ ${currentRow.frames} frames`}
                tone={a === 'FIFO' ? 'cyan' : a === 'LRU' ? 'violet' : 'green'}
              />
            ))}
          </div>
          <div className="mt-3">
            <Badge tone="green">Lowest: {pageBest === 'OPT' ? 'Optimal' : pageBest}</Badge>
          </div>
        </Card>
      </div>
    </div>
  );
}

function SummaryCard({ label, value, value2, tone }: { label: string; value: string; value2: string; tone: 'amber' | 'violet' | 'green' | 'cyan' }) {
  const text = { amber: 'text-amber-300', violet: 'text-violet-300', green: 'text-emerald-300', cyan: 'text-cyan-300' }[tone];
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-xl shadow-black/30">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`mt-2 text-xl font-bold ${text}`}>{value}</div>
      <div className="mt-1 text-sm text-slate-400">{value2}</div>
    </div>
  );
}

function GroupedBars({
  groups,
  series,
}: {
  groups: { label: string; values: number[] }[];
  series: { name: string; color: string }[];
}) {
  const W = 640;
  const H = 240;
  const padL = 36;
  const padB = 30;
  const padT = 20;
  const innerH = H - padT - padB;
  const innerW = W - padL - 10;
  const max = Math.max(1, ...groups.flatMap((g) => g.values));
  const gw = innerW / groups.length;
  const bw = Math.min(26, (gw * 0.8) / series.length);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {[0, 0.5, 1].map((f) => {
          const y = padT + innerH - f * innerH;
          return (
            <g key={f}>
              <line x1={padL} x2={W - 10} y1={y} y2={y} stroke="#1e293b" />
              <text x={padL - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#64748b">
                {Math.round(max * f * 10) / 10}
              </text>
            </g>
          );
        })}
        {groups.map((g, gi) => {
          const gx = padL + gi * gw + gw / 2;
          return (
            <g key={g.label}>
              {g.values.map((v, si) => {
                const h = (v / max) * innerH;
                const x = gx - (series.length * bw) / 2 + si * bw;
                return (
                  <g key={si}>
                    <rect x={x + 1} y={padT + innerH - h} width={bw - 3} height={h} rx={3} fill={series[si].color} className="transition-all duration-500" />
                    <text x={x + (bw - 3) / 2 + 1} y={padT + innerH - h - 4} textAnchor="middle" fontSize="10" fill="#e2e8f0">
                      {v}
                    </text>
                  </g>
                );
              })}
              <text x={gx} y={H - 8} textAnchor="middle" fontSize="12" fill="#94a3b8">
                {g.label}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-400">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}

function FaultChart({
  xs,
  series,
}: {
  xs: number[];
  series: { name: string; color: string; ys: number[] }[];
}) {
  const W = 640;
  const H = 260;
  const padL = 40;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const max = Math.max(1, ...series.flatMap((s) => s.ys));
  const x = (i: number) => padL + (xs.length === 1 ? innerW / 2 : (i * innerW) / (xs.length - 1));
  const y = (v: number) => padT + innerH - (v / max) * innerH;

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const yy = padT + innerH - f * innerH;
          return (
            <g key={f}>
              <line x1={padL} x2={W - padR} y1={yy} y2={yy} stroke="#1e293b" />
              <text x={padL - 8} y={yy + 4} textAnchor="end" fontSize="10" fill="#64748b">
                {Math.round(max * f)}
              </text>
            </g>
          );
        })}
        {xs.map((v, i) => (
          <text key={v} x={x(i)} y={H - 12} textAnchor="middle" fontSize="11" fill="#94a3b8">
            {v}
          </text>
        ))}
        <text x={W / 2} y={H - 0} textAnchor="middle" fontSize="10" fill="#64748b">
          number of frames
        </text>
        {series.map((s) => (
          <g key={s.name}>
            <polyline
              fill="none"
              stroke={s.color}
              strokeWidth={2.5}
              points={s.ys.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
              className="transition-all duration-500"
            />
            {s.ys.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r={4} fill="#0f172a" stroke={s.color} strokeWidth={2} />
            ))}
          </g>
        ))}
      </svg>
      <div className="mt-1 flex flex-wrap gap-4 text-xs text-slate-400">
        {series.map((s) => (
          <span key={s.name} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}
