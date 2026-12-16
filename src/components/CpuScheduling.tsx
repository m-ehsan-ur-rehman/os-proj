import { useMemo, useState } from 'react';
import { ALGOS, DEFAULT_PROCS, randomProcs, simulate, type AlgoId, type Proc } from '../lib/scheduler';
import { Badge, Button, Card, colorAt, NumInput, PlaybackControls, ProcChip, SPEED_MS, Stat, usePlayback, type SpeedKey } from './ui';
import Gantt from './Gantt';

interface Props {
  procs: Proc[];
  setProcs: (p: Proc[]) => void;
  quantum: number;
  setQuantum: (q: number) => void;
}

const MAX_PROCS = 8;

export default function CpuScheduling({ procs, setProcs, quantum, setQuantum }: Props) {
  const [algo, setAlgo] = useState<AlgoId>('FCFS');
  const [prioPreemptive, setPrioPreemptive] = useState(false);
  const [speed, setSpeed] = useState<SpeedKey>('normal');

  const colors = useMemo(
    () => Object.fromEntries(procs.map((p, i) => [p.id, colorAt(i)])) as Record<string, string>,
    [procs],
  );
  const result = useMemo(
    () => simulate(procs, algo, quantum, prioPreemptive),
    [procs, algo, quantum, prioPreemptive],
  );
  const resetKey = `${algo}|${quantum}|${prioPreemptive}|${JSON.stringify(procs)}`;
  const pb = usePlayback(result.ticks.length, resetKey, SPEED_MS[speed]);

  const tick = pb.pos > 0 ? result.ticks[pb.pos - 1] : null;
  const now = tick ? tick.time : -1;
  const remainingOf = (p: Proc) => (tick ? tick.remaining[p.id] : p.burst);
  const readyIds = tick ? tick.ready : [];
  const meta = ALGOS.find((a) => a.id === algo)!;

  const log = result.ticks
    .slice(0, pb.pos)
    .flatMap((t) => t.events.map((text) => ({ time: t.time, text })))
    .reverse();

  const narration = tick
    ? `t = ${tick.time}: ${tick.running ? `${tick.running} is executing on the CPU` : 'the CPU is idle'}. Ready queue ${
        readyIds.length ? `(front → back): ${readyIds.join(' → ')}` : 'is empty'
      }.`
    : 'Press ▶ Play to watch the scheduler make a decision at every time unit.';

  const busyUnits = result.ticks.slice(0, pb.pos).filter((t) => t.running !== null).length;
  const completedNow = tick
    ? procs.filter((p) => p.arrival <= now && tick.remaining[p.id] === 0).length
    : 0;

  const update = (id: string, field: 'arrival' | 'burst' | 'priority', v: number) =>
    setProcs(procs.map((p) => (p.id === id ? { ...p, [field]: v } : p)));

  const addProcess = () => {
    const next = Math.max(0, ...procs.map((p) => parseInt(p.id.replace(/\D/g, ''), 10) || 0)) + 1;
    setProcs([...procs, { id: `P${next}`, arrival: 0, burst: 4, priority: 3 }]);
  };

  const stateOf = (p: Proc) => {
    if (!tick || p.arrival > now) return 'pending';
    if (tick.remaining[p.id] === 0) return 'done';
    if (tick.running === p.id) return 'running';
    return 'ready';
  };

  const stateBadge = (s: string) => {
    switch (s) {
      case 'running':
        return <Badge tone="cyan">● Running</Badge>;
      case 'ready':
        return <Badge tone="amber">Waiting</Badge>;
      case 'done':
        return <Badge tone="green">✓ Done</Badge>;
      default:
        return <Badge tone="slate">Not arrived</Badge>;
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-12">
      {/* ---------- Left: inputs ---------- */}
      <div className="space-y-6 xl:col-span-5">
        <Card
          title="1 · Process Input"
          subtitle="Create processes dynamically — every change re-runs the simulation instantly."
          right={
            <div className="flex flex-wrap gap-2">
              <Button onClick={addProcess} disabled={procs.length >= MAX_PROCS}>
                + Add
              </Button>
              <Button onClick={() => setProcs(randomProcs(5))}>🎲 Random</Button>
              <Button onClick={() => setProcs(DEFAULT_PROCS)} variant="ghost">
                Reset
              </Button>
            </div>
          }
        >
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="pb-2 pr-2">PID</th>
                  <th className="pb-2 pr-2">Arrival</th>
                  <th className="pb-2 pr-2">Burst</th>
                  <th className="pb-2 pr-2" title="Lower number = higher priority">
                    Priority ⓘ
                  </th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody>
                {procs.map((p, i) => (
                  <tr key={p.id} className="border-t border-slate-800/80">
                    <td className="py-2 pr-2">
                      <ProcChip id={p.id} color={colorAt(i)} />
                    </td>
                    <td className="py-2 pr-2">
                      <NumInput value={p.arrival} min={0} max={50} onChange={(v) => update(p.id, 'arrival', v)} />
                    </td>
                    <td className="py-2 pr-2">
                      <NumInput value={p.burst} min={1} max={30} onChange={(v) => update(p.id, 'burst', v)} />
                    </td>
                    <td className="py-2 pr-2">
                      <NumInput value={p.priority} min={1} max={20} onChange={(v) => update(p.id, 'priority', v)} />
                    </td>
                    <td className="py-2 text-right">
                      <button
                        className="rounded-md px-2 py-1 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-30"
                        onClick={() => setProcs(procs.filter((x) => x.id !== p.id))}
                        disabled={procs.length <= 1}
                        title="Remove process"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Arrival = time the process enters the system · Burst = CPU time needed · Priority = lower number runs first.
          </p>
        </Card>

        <Card title="2 · Choose Algorithm" subtitle="Each rule is applied by the dispatcher at every time unit.">
          <div className="grid gap-2 sm:grid-cols-2">
            {ALGOS.map((a) => (
              <button
                key={a.id}
                onClick={() => setAlgo(a.id)}
                className={`rounded-xl border p-3 text-left transition ${
                  algo === a.id
                    ? 'border-cyan-500/60 bg-cyan-500/10 shadow-lg shadow-cyan-500/10'
                    : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">{a.name}</span>
                  <Badge tone={a.preemptive ? 'violet' : 'cyan'}>{a.preemptive ? 'Preemptive' : 'Non-preemptive'}</Badge>
                </div>
                <div className="mt-1 text-xs text-slate-400">{a.short}</div>
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            {algo === 'RR' && (
              <label className="flex items-center gap-2 text-sm text-slate-300">
                Time quantum
                <NumInput value={quantum} min={1} max={10} onChange={setQuantum} />
              </label>
            )}
            {algo === 'PRIORITY' && (
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                <input
                  type="checkbox"
                  checked={prioPreemptive}
                  onChange={(e) => setPrioPreemptive(e.target.checked)}
                  className="h-4 w-4 accent-cyan-500"
                />
                Preemptive priority
              </label>
            )}
            {algo !== 'RR' && algo !== 'PRIORITY' && (
              <span className="text-sm text-slate-400">No extra parameters for {meta.name}.</span>
            )}
          </div>
        </Card>
      </div>

      {/* ---------- Right: live simulation ---------- */}
      <div className="space-y-6 xl:col-span-7">
        <Card
          title="3 · Live CPU Simulation"
          subtitle={meta.rule}
          right={
            <Badge tone={meta.preemptive ? 'violet' : 'cyan'}>
              {meta.name} · {meta.preemptive ? 'Preemptive' : 'Non-preemptive'}
              {algo === 'RR' ? ` · q=${quantum}` : ''}
            </Badge>
          }
        >
          <PlaybackControls pb={pb} speed={speed} onSpeed={setSpeed} />

          <div className="mt-4 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-sm leading-relaxed text-cyan-100">
            <span className="mr-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">OS Narrator</span>
            {narration}
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {/* CPU */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">CPU</div>
              <div className="mt-3 flex items-center gap-3">
                {tick?.running ? (
                  <div
                    key={`${tick.running}-${tick.time}`}
                    className="pop-in glow flex h-16 w-16 items-center justify-center rounded-2xl text-lg font-black text-slate-950"
                    style={{ background: colors[tick.running] }}
                  >
                    {tick.running}
                  </div>
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-slate-700 text-xs font-semibold text-slate-500">
                    IDLE
                  </div>
                )}
                <div className="text-sm text-slate-300">
                  {tick?.running ? (
                    <>
                      Executing <b className="text-white">{tick.running}</b>
                      <br />
                      <span className="text-slate-500">remaining {tick.remaining[tick.running]}</span>
                    </>
                  ) : (
                    <span className="text-slate-500">{pb.pos === 0 ? 'Not started' : 'No process running'}</span>
                  )}
                </div>
              </div>
            </div>

            {/* Ready queue */}
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 md:col-span-2">
              <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">
                Ready Queue {algo === 'RR' ? '(FIFO · front → back)' : ''}
              </div>
              <div className="mt-3 flex min-h-[2rem] flex-wrap items-center gap-2">
                {readyIds.length === 0 && <span className="text-sm text-slate-500">Empty</span>}
                {readyIds.map((id, k) => (
                  <div key={id} className="flex items-center gap-2">
                    <ProcChip id={id} color={colors[id]} />
                    {k < readyIds.length - 1 && <span className="text-slate-600">→</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Process progress */}
          <div className="mt-4 space-y-2">
            {procs.map((p) => {
              const s = stateOf(p);
              const rem = remainingOf(p);
              const done = p.burst - (tick && p.arrival <= now ? rem : 0);
              const pct = Math.max(0, Math.min(100, (done / p.burst) * 100));
              return (
                <div key={p.id} className="flex items-center gap-3">
                  <ProcChip id={p.id} color={colors[p.id]} muted={s === 'pending'} />
                  <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${s === 'pending' ? 0 : pct}%`, background: colors[p.id] }}
                    />
                  </div>
                  <span className="w-28 text-right text-xs tabular-nums text-slate-400">
                    {s === 'pending' ? `arrives t=${p.arrival}` : `${rem}/${p.burst} left`}
                  </span>
                  <span className="hidden w-24 justify-end sm:flex">{stateBadge(s)}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="4 · Gantt Chart" subtitle="Animates in sync with the playback. Striped blocks = CPU idle.">
          <Gantt segments={result.segments} colors={colors} span={result.makespan} revealed={pb.pos} height={64} />
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="5 · Event Log" subtitle="Every dispatcher decision, newest first.">
            <div className="thin-scroll max-h-72 space-y-1.5 overflow-y-auto pr-1">
              {log.length === 0 && <p className="text-sm text-slate-500">Events will appear here as the simulation runs.</p>}
              {log.slice(0, 120).map((e, k) => (
                <div
                  key={`${e.time}-${k}`}
                  className={`flex gap-2 rounded-lg px-2.5 py-1.5 text-xs leading-snug ${
                    k === 0 ? 'bg-cyan-500/10 text-cyan-100 ring-1 ring-cyan-500/30' : 'bg-slate-950/60 text-slate-300'
                  }`}
                >
                  <span className="shrink-0 font-mono text-slate-500">t={e.time}</span>
                  <span>{e.text}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card title="6 · Live Metrics" subtitle="Measured from what the CPU has actually done so far.">
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Elapsed time" value={pb.pos} hint="time units" tone="cyan" />
              <Stat
                label="CPU busy"
                value={`${pb.pos ? Math.round((busyUnits / pb.pos) * 100) : 0}%`}
                hint={`${busyUnits} busy / ${pb.pos} units`}
                tone="green"
              />
              <Stat label="Completed" value={`${completedNow}/${procs.length}`} hint="processes finished" tone="violet" />
              <Stat
                label="Final context switches"
                value={result.contextSwitches}
                hint="total for this run"
                tone="amber"
              />
            </div>
          </Card>
        </div>

        <Card title="7 · Results & Performance Metrics" subtitle="Computed for the complete run.">
          <div className="overflow-x-auto thin-scroll">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider text-slate-500">
                  <th className="pb-2">PID</th>
                  <th className="pb-2">Arrival</th>
                  <th className="pb-2">Burst</th>
                  <th className="pb-2">Priority</th>
                  <th className="pb-2">First run</th>
                  <th className="pb-2">Completion</th>
                  <th className="pb-2">Turnaround</th>
                  <th className="pb-2">Waiting</th>
                  <th className="pb-2">Response</th>
                </tr>
              </thead>
              <tbody>
                {result.results.map((r) => (
                  <tr key={r.id} className="border-t border-slate-800/80 tabular-nums text-slate-200">
                    <td className="py-2">
                      <ProcChip id={r.id} color={colors[r.id]} />
                    </td>
                    <td>{r.arrival}</td>
                    <td>{r.burst}</td>
                    <td>{r.priority}</td>
                    <td>{r.start}</td>
                    <td>{r.completion}</td>
                    <td>{r.turnaround}</td>
                    <td className="font-semibold text-amber-300">{r.waiting}</td>
                    <td className="text-violet-300">{r.response}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Stat label="Avg Waiting" value={result.avgWaiting} hint="TAT − Burst" tone="amber" />
            <Stat label="Avg Turnaround" value={result.avgTurnaround} hint="Completion − Arrival" tone="cyan" />
            <Stat label="Avg Response" value={result.avgResponse} hint="First run − Arrival" tone="violet" />
            <Stat label="CPU Utilization" value={`${result.cpuUtil}%`} hint="Busy ÷ makespan" tone="green" />
            <Stat label="Throughput" value={result.throughput} hint="processes per time unit" tone="slate" />
            <Stat label="Context Switches" value={result.contextSwitches} hint="dispatches to a different process" tone="red" />
          </div>
        </Card>
      </div>
    </div>
  );
}
