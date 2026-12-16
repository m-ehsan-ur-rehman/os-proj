import { useMemo, useState } from 'react';
import { PAGE_ALGOS, parseReferenceString, simulatePaging, type PageAlgo } from '../lib/paging';
import { Badge, Button, Card, PlaybackControls, Segmented, SPEED_MS, Stat, usePlayback, type SpeedKey } from './ui';

interface Props {
  refsText: string;
  setRefsText: (s: string) => void;
  frames: number;
  setFrames: (n: number) => void;
}

const PRESETS = [
  { label: 'Classic (20 refs)', value: '7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1' },
  { label: "Belady's anomaly", value: '1 2 3 4 1 2 5 1 2 3 4 5' },
  { label: 'Random (20)', value: '' },
];

const ALGO_COLOR: Record<PageAlgo, string> = {
  FIFO: 'text-cyan-300 bg-cyan-500',
  LRU: 'text-violet-300 bg-violet-500',
  OPT: 'text-emerald-300 bg-emerald-500',
};

export default function Memory({ refsText, setRefsText, frames, setFrames }: Props) {
  const [algo, setAlgo] = useState<PageAlgo>('FIFO');
  const [speed, setSpeed] = useState<SpeedKey>('normal');

  const refs = useMemo(() => parseReferenceString(refsText), [refsText]);
  const results = useMemo(
    () => ({
      FIFO: simulatePaging(refs, frames, 'FIFO'),
      LRU: simulatePaging(refs, frames, 'LRU'),
      OPT: simulatePaging(refs, frames, 'OPT'),
    }),
    [refs, frames],
  );
  const selected = results[algo];
  const minFaults = Math.min(results.FIFO.faults, results.LRU.faults, results.OPT.faults);
  const resetKey = `${algo}|${refsText}|${frames}`;
  const pb = usePlayback(selected.steps.length, resetKey, SPEED_MS[speed]);
  const step = pb.pos > 0 ? selected.steps[pb.pos - 1] : null;
  const meta = PAGE_ALGOS.find((a) => a.id === algo)!;

  const randomize = () => {
    const seq = Array.from({ length: 20 }, () => Math.floor(Math.random() * 10));
    setRefsText(seq.join(' '));
  };

  const log = selected.steps.slice(0, pb.pos).map((s) => ({ index: s.index, hit: s.hit, note: s.note })).reverse();

  return (
    <div className="space-y-6">
      {/* ---------- Inputs ---------- */}
      <Card
        title="1 · Reference String & Memory Frames"
        subtitle="Enter page numbers separated by spaces or commas. Every algorithm uses the same input so results are comparable."
        right={
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <Button
                key={p.label}
                onClick={() => (p.value ? setRefsText(p.value) : randomize())}
                variant="secondary"
              >
                {p.label}
              </Button>
            ))}
          </div>
        }
      >
        <div className="grid gap-5 lg:grid-cols-[1fr_auto]">
          <div className="space-y-3">
            <input
              value={refsText}
              onChange={(e) => setRefsText(e.target.value)}
              placeholder="e.g. 7 0 1 2 0 3 0 4"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 font-mono text-sm text-slate-100 outline-none transition focus:border-cyan-500"
            />
            <div className="flex flex-wrap gap-1.5">
              {refs.length === 0 && <span className="text-sm text-slate-500">Enter at least one page number.</span>}
              {refs.map((r, i) => (
                <span
                  key={i}
                  className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-xs text-slate-200"
                >
                  {r}
                </span>
              ))}
            </div>
            <p className="text-xs text-slate-500">{refs.length} references (max 60 are used).</p>
          </div>
          <div>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Frames</div>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7].map((f) => (
                <button
                  key={f}
                  onClick={() => setFrames(f)}
                  className={`h-10 w-10 rounded-lg text-sm font-bold transition ${
                    frames === f ? 'bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/20' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {PAGE_ALGOS.map((a) => {
            const r = results[a.id];
            const isBest = r.faults === minFaults && refs.length > 0;
            return (
              <button
                key={a.id}
                onClick={() => setAlgo(a.id)}
                className={`rounded-xl border p-4 text-left transition ${
                  algo === a.id ? 'border-cyan-500/60 bg-cyan-500/10' : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-100">{a.name}</span>
                  {isBest ? <Badge tone="green">Fewest faults</Badge> : null}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Hits</div>
                    <div className="text-lg font-bold text-emerald-300">{r.hits}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Faults</div>
                    <div className="text-lg font-bold text-rose-300">{r.faults}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-500">Hit ratio</div>
                    <div className="text-lg font-bold text-cyan-300">{r.hitRatio}%</div>
                  </div>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400" style={{ width: `${r.hitRatio}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* ---------- Playback ---------- */}
      <Card
        title="2 · Frame-by-Frame Simulation"
        subtitle={meta.rule}
        right={
          <Segmented<PageAlgo>
            value={algo}
            onChange={setAlgo}
            options={PAGE_ALGOS.map((a) => ({ value: a.id, label: a.name }))}
          />
        }
      >
        <PlaybackControls pb={pb} speed={speed} onSpeed={setSpeed} />

        {/* Reference string strip */}
        <div className="mt-5">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Reference string</div>
          <div className="thin-scroll flex gap-1.5 overflow-x-auto pb-1">
            {refs.map((r, i) => {
              const current = i === pb.pos - 1;
              const past = i < pb.pos;
              return (
                <div key={i} className="flex flex-col items-center gap-1">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-lg font-mono text-sm font-bold transition ${
                      current
                        ? `${ALGO_COLOR[algo].split(' ')[1]} text-slate-950 scale-110 shadow-lg`
                        : past
                          ? 'bg-slate-700 text-slate-200'
                          : 'bg-slate-900 text-slate-500 border border-slate-800'
                    }`}
                  >
                    {r}
                  </span>
                  <span className="text-[9px] text-slate-600">{i}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Memory frames */}
        <div className="mt-5">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">Physical memory frames</div>
            <div className="flex items-center gap-2">
              {step && step.victim !== null && <Badge tone="red">Evicted page {step.victim}</Badge>}
              {step && <Badge tone={step.hit ? 'green' : 'red'}>{step.hit ? '✓ HIT' : '✗ PAGE FAULT'}</Badge>}
            </div>
          </div>
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${frames}, minmax(0, 1fr))` }}>
            {Array.from({ length: frames }, (_, k) => {
              const page = step ? step.frames[k] : null;
              const touched = step !== null && step.slot === k;
              const ring = touched ? (step!.hit ? 'ring-2 ring-emerald-400 shadow-emerald-500/30' : 'ring-2 ring-rose-400 shadow-rose-500/30') : '';
              return (
                <div
                  key={k}
                  className={`flex min-h-[7.5rem] flex-col items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-3 shadow-lg transition ${ring}`}
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Frame {k + 1}</div>
                  <div
                    key={`${k}-${touched ? pb.pos : 'x'}-${page}`}
                    className={`${touched ? 'pop-in' : ''} flex h-14 w-14 items-center justify-center rounded-xl text-2xl font-black ${
                      page === null || page === undefined
                        ? 'border border-dashed border-slate-700 text-sm font-medium text-slate-600'
                        : touched
                          ? step!.hit
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-rose-400 text-slate-950'
                          : 'bg-slate-800 text-slate-100'
                    }`}
                  >
                    {page === null || page === undefined ? 'empty' : page}
                  </div>
                  <div className="text-[10px] text-slate-500">{step ? step.meta[k] : '—'}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-[1fr_auto]">
          <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-sm leading-relaxed text-cyan-100">
            <span className="mr-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">OS Narrator</span>
            {step
              ? step.note
              : 'Press ▶ Play. The memory manager receives one page reference at a time, checks whether it is already resident and, if not, decides which frame to evict.'}
          </div>
          <div className="grid grid-cols-3 gap-2 md:w-72">
            <Stat label="Hits" value={step ? step.hits : 0} tone="green" />
            <Stat label="Faults" value={step ? step.faults : 0} tone="red" />
            <Stat label="Hit %" value={step && pb.pos ? `${Math.round((step.hits / pb.pos) * 100)}` : 0} tone="cyan" />
          </div>
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* ---------- Full frame table ---------- */}
        <Card
          className="xl:col-span-8"
          title="3 · Frame Table (Textbook View)"
          subtitle="Each column is the memory state after one reference. Red = fault, green = hit."
        >
          <div className="thin-scroll overflow-x-auto pb-2">
            <table className="border-separate border-spacing-1 text-sm">
              <tbody>
                <tr>
                  <td className="pr-3 text-xs font-semibold text-slate-500">Ref</td>
                  {refs.map((r, j) => (
                    <td
                      key={j}
                      className={`min-w-[2.25rem] rounded-md px-2 py-1 text-center font-mono font-bold transition ${
                        j === pb.pos - 1 ? 'bg-cyan-500 text-slate-950' : j < pb.pos ? 'text-slate-200' : 'text-slate-600'
                      }`}
                    >
                      {r}
                    </td>
                  ))}
                </tr>
                {Array.from({ length: frames }, (_, k) => (
                  <tr key={k}>
                    <td className="pr-3 text-xs font-semibold text-slate-500">Frame {k + 1}</td>
                    {selected.steps.map((s, j) => {
                      const revealed = j < pb.pos;
                      const touched = s.slot === k;
                      const cls = !revealed
                        ? 'bg-slate-900/40 text-slate-700'
                        : touched
                          ? s.hit
                            ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-500/50'
                            : 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-500/50'
                          : 'bg-slate-800/70 text-slate-200';
                      return (
                        <td
                          key={j}
                          className={`min-w-[2.25rem] rounded-md px-2 py-1 text-center font-mono font-bold transition ${cls}`}
                        >
                          {s.frames[k] ?? '–'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr>
                  <td className="pr-3 text-xs font-semibold text-slate-500">Result</td>
                  {selected.steps.map((s, j) => (
                    <td
                      key={j}
                      className={`text-center text-xs font-bold ${
                        j >= pb.pos ? 'text-slate-700' : s.hit ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {s.hit ? 'H' : 'F'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Card>

        {/* ---------- Event log ---------- */}
        <Card className="xl:col-span-4" title="4 · Event Log" subtitle="Newest first.">
          <div className="thin-scroll max-h-[28rem] space-y-1.5 overflow-y-auto pr-1">
            {log.length === 0 && <p className="text-sm text-slate-500">Events appear as the simulation runs.</p>}
            {log.map((e, k) => (
              <div
                key={`${e.index}-${k}`}
                className={`flex gap-2 rounded-lg px-2.5 py-1.5 text-xs leading-snug ${
                  k === 0 ? 'bg-cyan-500/10 text-cyan-100 ring-1 ring-cyan-500/30' : 'bg-slate-950/60 text-slate-300'
                }`}
              >
                <span className={`shrink-0 font-bold ${e.hit ? 'text-emerald-400' : 'text-rose-400'}`}>{e.hit ? 'HIT' : 'FLT'}</span>
                <span>{e.note}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
