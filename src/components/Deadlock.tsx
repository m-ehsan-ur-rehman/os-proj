import { useMemo, useState } from 'react';
import {
  SAMPLE_DEADLOCK,
  SAMPLE_SAFE,
  addProcess,
  addResource,
  available,
  buildRag,
  evaluateRequest,
  needMatrix,
  reduce,
  removeProcess,
  removeResource,
  resourceLetter,
  validateModel,
  type DeadlockModel,
  type Matrix,
  type RagInfo,
  type ReductionStep,
} from '../lib/deadlock';
import { Badge, Button, Card, NumInput, PlaybackControls, Segmented, SPEED_MS, usePlayback, type SpeedKey } from './ui';

type Tab = 'avoid' | 'detect';
type Sample = 'safe' | 'deadlock' | 'custom';

export default function Deadlock() {
  const [model, setModel] = useState<DeadlockModel>(SAMPLE_SAFE);
  const [sample, setSample] = useState<Sample>('safe');
  const [tab, setTab] = useState<Tab>('avoid');
  const [speed, setSpeed] = useState<SpeedKey>('normal');
  const [reqProc, setReqProc] = useState(1);
  const [reqVec, setReqVec] = useState<number[]>([1, 0, 2]);

  const n = model.alloc.length;
  const m = model.total.length;
  const resetKey = JSON.stringify(model);

  const avail = useMemo(() => available(model), [model]);
  const need = useMemo(() => needMatrix(model), [model]);
  const issues = useMemo(() => validateModel(model), [model]);
  const safety = useMemo(() => reduce(avail, model.alloc, need, 'safety'), [avail, model.alloc, need]);
  const detection = useMemo(
    () => reduce(avail, model.alloc, model.request, 'detection'),
    [avail, model.alloc, model.request],
  );
  const rag = useMemo(() => buildRag(model), [model]);

  const sPB = usePlayback(safety.steps.length, `safe|${resetKey}`, SPEED_MS[speed]);
  const dPB = usePlayback(detection.steps.length, `det|${resetKey}`, SPEED_MS[speed]);

  const rp = Math.min(reqProc, n - 1);
  const rv = reqVec.length === m ? reqVec : Array.from({ length: m }, () => 0);
  const outcome = useMemo(() => evaluateRequest(model, rp, rv), [model, rp, rv]);

  const setCell = (key: 'alloc' | 'max' | 'request', i: number, j: number, v: number) => {
    setSample('custom');
    setModel((md) => ({
      ...md,
      [key]: md[key].map((row, r) => (r === i ? row.map((c, cj) => (cj === j ? v : c)) : row)),
    }));
  };
  const setTotal = (j: number, v: number) => {
    setSample('custom');
    setModel((md) => ({ ...md, total: md.total.map((t, k) => (k === j ? v : t)) }));
  };
  const loadSample = (s: 'safe' | 'deadlock') => {
    setSample(s);
    setModel(s === 'safe' ? SAMPLE_SAFE : SAMPLE_DEADLOCK);
    setReqProc(1);
    setReqVec([1, 0, 2]);
  };
  const structural = (fn: (md: DeadlockModel) => DeadlockModel) => {
    setSample('custom');
    setModel((md) => fn(md));
  };

  const finishedIn = (steps: ReductionStep[], pos: number, i: number) => {
    const cur = pos > 0 ? steps[pos - 1] : null;
    if (cur && cur.p === i) return 'current';
    if (steps.slice(0, pos).some((s) => s.p === i)) return 'finished';
    return 'waiting';
  };

  const sWork = sPB.pos > 0 ? safety.steps[sPB.pos - 1].newWork : avail;
  const dWork = dPB.pos > 0 ? detection.steps[dPB.pos - 1].newWork : avail;
  const sSeq = safety.steps.slice(0, sPB.pos).flatMap((s) => (s.p === null ? [] : [s.p]));
  const dSeq = detection.steps.slice(0, dPB.pos).flatMap((s) => (s.p === null ? [] : [s.p]));

  return (
    <div className="space-y-6">
      {/* ---------- System model ---------- */}
      <Card
        title="1 · System Model"
        subtitle="Edit any value — Need, Available, the safety check and the graph all recompute live."
        right={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => loadSample('safe')} className={sample === 'safe' ? 'ring-1 ring-cyan-500' : ''}>
              Safe state sample
            </Button>
            <Button variant="secondary" onClick={() => loadSample('deadlock')} className={sample === 'deadlock' ? 'ring-1 ring-rose-500' : ''}>
              Deadlock sample
            </Button>
          </div>
        }
      >
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="w-24 text-slate-400">Processes ({n})</span>
              <Button onClick={() => structural(addProcess)} disabled={n >= 7}>+</Button>
              <Button onClick={() => structural(removeProcess)} disabled={n <= 1}>−</Button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="w-24 text-slate-400">Resources ({m})</span>
              <Button onClick={() => structural(addResource)} disabled={m >= 5}>+</Button>
              <Button onClick={() => structural(removeResource)} disabled={m <= 1}>−</Button>
            </div>
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Total instances</div>
              <div className="flex flex-wrap gap-2">
                {model.total.map((t, j) => (
                  <div key={j} className="flex flex-col items-center gap-1">
                    <span className="text-xs font-bold text-amber-300">{resourceLetter(j)}</span>
                    <NumInput value={t} min={0} max={30} onChange={(v) => setTotal(j, v)} className="w-14" />
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">Available (derived)</div>
              <div className="flex flex-wrap gap-2">
                {avail.map((a, j) => (
                  <div
                    key={j}
                    className={`rounded-lg border px-3 py-1.5 text-center text-sm font-bold tabular-nums ${
                      a < 0 ? 'border-rose-500/50 bg-rose-500/10 text-rose-300' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    }`}
                  >
                    <div className="text-[10px] font-medium text-slate-400">{resourceLetter(j)}</div>
                    {a}
                  </div>
                ))}
              </div>
            </div>
            {issues.length > 0 && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                {issues.slice(0, 4).map((x) => (
                  <div key={x}>⚠ {x}</div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            <MatrixEditor
              title="Allocation"
              hint="held now"
              accent="text-cyan-300"
              matrix={model.alloc}
              colCount={m}
              onCell={(i, j, v) => setCell('alloc', i, j, v)}
            />
            <MatrixEditor
              title="Maximum Claim"
              hint="needed in total"
              accent="text-violet-300"
              matrix={model.max}
              colCount={m}
              onCell={(i, j, v) => setCell('max', i, j, v)}
            />
            <MatrixEditor
              title="Request"
              hint="waiting for (detection)"
              accent="text-amber-300"
              matrix={model.request}
              colCount={m}
              onCell={(i, j, v) => setCell('request', i, j, v)}
            />
            <MatrixEditor title="Need = Max − Alloc" hint="derived" accent="text-emerald-300" matrix={need} colCount={m} readOnly />
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'avoid', label: "Avoidance · Banker's" },
            { value: 'detect', label: 'Detection · Graph (RAG)' },
          ]}
        />
        <div className="flex items-center gap-2 text-xs text-slate-500">
          Animation speed
          <Segmented<SpeedKey>
            value={speed}
            onChange={setSpeed}
            options={[
              { value: 'slow', label: 'Slow' },
              { value: 'normal', label: 'Normal' },
              { value: 'fast', label: 'Fast' },
            ]}
          />
        </div>
      </div>

      {tab === 'avoid' && (
        <div className="grid gap-6 xl:grid-cols-12">
          <Card
            className="xl:col-span-7"
            title="2 · Banker's Safety Algorithm"
            subtitle="Find an order in which every process can finish. Watch Work grow as resources are released."
            right={
              safety.ok ? <Badge tone="green">✓ SAFE</Badge> : <Badge tone="red">✗ UNSAFE</Badge>
            }
          >
            <PlaybackControls pb={sPB} speed={speed} onSpeed={setSpeed} />
            <div className="mt-4 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-sm text-cyan-100">
              <span className="mr-2 text-[11px] font-bold uppercase tracking-widest text-cyan-400">OS Narrator</span>
              {sPB.pos > 0 ? safety.steps[sPB.pos - 1].note : 'Press ▶ Play. Work starts equal to Available; any process whose Need fits in Work can run and then returns its Allocation.'}
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Work vector</div>
                <WorkBars values={sWork} />
              </div>
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Process status</div>
                <div className="flex flex-wrap gap-2">
                  {model.alloc.map((_, i) => (
                    <ProcStatus key={i} id={i} state={finishedIn(safety.steps, sPB.pos, i)} />
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Safe sequence</div>
              <SequenceChips seq={sSeq} />
              {sPB.pos === sPB.total && (
                <p className={`mt-2 text-sm font-semibold ${safety.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {safety.ok
                    ? `Safe sequence found: ${safety.sequence.map((i) => `P${i}`).join(' → ')}`
                    : `Unsafe — processes ${safety.blocked.map((i) => `P${i}`).join(', ')} can never proceed.`}
                </p>
              )}
            </div>
          </Card>

          <Card
            className="xl:col-span-5"
            title="3 · Resource Request Simulator"
            subtitle="Banker's resource-request algorithm: decide whether a request can be granted safely."
          >
            <div className="space-y-4">
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Requesting process</div>
                <div className="flex flex-wrap gap-2">
                  {model.alloc.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => setReqProc(i)}
                      className={`rounded-lg px-3 py-1.5 text-sm font-bold transition ${
                        rp === i ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      P{i}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Request vector</div>
                <div className="flex flex-wrap gap-3">
                  {rv.map((v, j) => (
                    <div key={j} className="flex flex-col items-center gap-1">
                      <span className="text-xs font-bold text-amber-300">{resourceLetter(j)}</span>
                      <NumInput
                        value={v}
                        min={0}
                        max={30}
                        className="w-14"
                        onChange={(nv) => setReqVec(rv.map((x, k) => (k === j ? nv : x)))}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {outcome.checks.map((c) => (
                  <div
                    key={c.label}
                    className={`rounded-lg border p-3 text-xs ${
                      c.passed ? 'border-emerald-500/25 bg-emerald-500/5' : 'border-rose-500/30 bg-rose-500/5'
                    }`}
                  >
                    <div className={`font-semibold ${c.passed ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {c.passed ? '✓' : '✗'} {c.label}
                    </div>
                    <div className="mt-0.5 text-slate-400">{c.detail}</div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {outcome.granted ? <Badge tone="green">GRANTED — state stays safe</Badge> : <Badge tone="red">DENIED — process must wait</Badge>}
                <Button
                  variant="primary"
                  disabled={!outcome.granted || rv.every((v) => v === 0)}
                  onClick={() =>
                    structural((md) => ({
                      ...md,
                      alloc: md.alloc.map((r, i) => (i === rp ? r.map((v, j) => v + rv[j]) : r)),
                    }))
                  }
                >
                  Apply grant to system
                </Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === 'detect' && (
        <div className="grid gap-6 xl:grid-cols-12">
          <Card
            className="xl:col-span-7"
            title="4 · Deadlock Detection Algorithm"
            subtitle="Uses Request (not Need). Processes holding nothing start finished; the rest are reduced like the safety check."
            right={
              detection.ok ? <Badge tone="green">✓ No deadlock</Badge> : <Badge tone="red">⚠ DEADLOCK</Badge>
            }
          >
            <PlaybackControls pb={dPB} speed={speed} onSpeed={setSpeed} />
            <div className="mt-4 rounded-xl border border-violet-500/20 bg-violet-500/5 p-4 text-sm text-violet-100">
              <span className="mr-2 text-[11px] font-bold uppercase tracking-widest text-violet-300">OS Narrator</span>
              {dPB.pos > 0 ? detection.steps[dPB.pos - 1].note : 'Press ▶ Play. Each process whose outstanding Request fits in Work is assumed to finish and release everything it holds.'}
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Work vector</div>
                <WorkBars values={dWork} />
              </div>
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Process status</div>
                <div className="flex flex-wrap gap-2">
                  {model.alloc.map((_, i) => (
                    <ProcStatus key={i} id={i} state={finishedIn(detection.steps, dPB.pos, i)} />
                  ))}
                </div>
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500">Completion order</div>
              <SequenceChips seq={dSeq} />
              {dPB.pos === dPB.total && (
                <p className={`mt-2 text-sm font-semibold ${detection.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {detection.ok
                    ? 'Every process can complete — the system is not deadlocked.'
                    : `Deadlocked processes: ${detection.blocked.map((i) => `P${i}`).join(', ')} (circular wait).`}
                </p>
              )}
            </div>
          </Card>

          <Card
            className="xl:col-span-5"
            title="5 · Resource Allocation Graph"
            subtitle="Solid cyan = assignment (resource → process). Dashed amber = request (process → resource)."
            right={
              rag.cycle ? <Badge tone="red">Cycle found</Badge> : <Badge tone="green">No cycle</Badge>
            }
          >
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
              <RagGraph model={model} rag={rag} />
            </div>
            <div className="mt-3 space-y-2 text-xs leading-relaxed text-slate-400">
              {rag.cycle ? (
                <p>
                  <span className="font-semibold text-rose-300">Cycle:</span>{' '}
                  {[...rag.cycle, rag.cycle[0]].join(' → ')}
                </p>
              ) : (
                <p>No directed cycle exists in the graph, so no circular wait is present.</p>
              )}
              <p>
                With single-instance resources a cycle means deadlock. With multiple instances a cycle is only a warning —
                the detection algorithm above gives the definitive answer.
              </p>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

/* ---------------- helpers ---------------- */

function MatrixEditor({
  title,
  hint,
  accent,
  matrix,
  colCount,
  onCell,
  readOnly = false,
}: {
  title: string;
  hint: string;
  accent: string;
  matrix: Matrix;
  colCount: number;
  onCell?: (i: number, j: number, v: number) => void;
  readOnly?: boolean;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className={`text-sm font-semibold ${accent}`}>{title}</h3>
        <span className="text-[10px] text-slate-500">{hint}</span>
      </div>
      <div className="thin-scroll overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr>
              <th />
              {Array.from({ length: colCount }, (_, j) => (
                <th key={j} className="px-0.5 pb-1 text-center text-[11px] font-semibold text-slate-500">
                  {resourceLetter(j)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, i) => (
              <tr key={i}>
                <td className="pr-2 text-xs font-bold text-slate-400">P{i}</td>
                {row.map((v, j) => (
                  <td key={j} className="p-0.5">
                    {readOnly ? (
                      <div className="w-12 rounded-md bg-slate-950 py-1 text-center tabular-nums text-slate-200">{v}</div>
                    ) : (
                      <NumInput value={v} min={0} max={30} className="w-12" onChange={(nv) => onCell?.(i, j, nv)} />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function WorkBars({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="space-y-1.5">
      {values.map((v, j) => (
        <div key={j} className="flex items-center gap-2">
          <span className="w-5 text-xs font-bold text-amber-300">{resourceLetter(j)}</span>
          <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${(Math.max(0, v) / max) * 100}%` }}
            />
          </div>
          <span className="w-8 text-right text-xs font-semibold tabular-nums text-slate-200">{v}</span>
        </div>
      ))}
    </div>
  );
}

function ProcStatus({ id, state }: { id: number; state: string }) {
  const style =
    state === 'current'
      ? 'bg-cyan-500 text-slate-950 glow'
      : state === 'finished'
        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
        : 'bg-slate-800 text-slate-400 border border-slate-700';
  return (
    <div className={`flex h-11 w-16 flex-col items-center justify-center rounded-lg text-xs font-bold transition ${style}`}>
      P{id}
      <span className="text-[9px] font-medium opacity-80">
        {state === 'current' ? 'finishing' : state === 'finished' ? 'done ✓' : 'waiting'}
      </span>
    </div>
  );
}

function SequenceChips({ seq }: { seq: number[] }) {
  if (seq.length === 0) return <p className="text-sm text-slate-500">Sequence builds here step by step…</p>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {seq.map((p, k) => (
        <div key={`${p}-${k}`} className="flex items-center gap-2">
          <span className="pop-in rounded-lg bg-gradient-to-br from-cyan-400 to-violet-500 px-3 py-1 text-sm font-bold text-slate-950 shadow-md">
            P{p}
          </span>
          {k < seq.length - 1 && <span className="text-slate-500">→</span>}
        </div>
      ))}
    </div>
  );
}

function RagGraph({ model, rag }: { model: DeadlockModel; rag: RagInfo }) {
  const W = 640;
  const H = 320;
  const R = 24;
  const n = model.alloc.length;
  const m = model.total.length;
  const pos: Record<string, { x: number; y: number }> = {};
  const spread = (k: number, total: number) => (total === 1 ? W / 2 : 90 + (k * (W - 180)) / (total - 1));
  model.alloc.forEach((_, i) => {
    pos[`P${i}`] = { x: spread(i, n), y: 70 };
  });
  model.total.forEach((_, j) => {
    pos[resourceLetter(j)] = { x: spread(j, m), y: 250 };
  });

  const cycle = rag.cycle ?? [];
  const cycleNodes = new Set(cycle);
  const cycleEdges = new Set<string>();
  cycle.forEach((node, k) => cycleEdges.add(`${node}>${cycle[(k + 1) % cycle.length]}`));

  const markers: [string, string][] = [
    ['cyan', '#22d3ee'],
    ['amber', '#fbbf24'],
    ['red', '#f43f5e'],
  ];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
      <defs>
        {markers.map(([k, c]) => (
          <marker key={k} id={`arr-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill={c} />
          </marker>
        ))}
      </defs>

      {rag.edges.map((e) => {
        const a = pos[e.from];
        const b = pos[e.to];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        const x1 = a.x + ux * R;
        const y1 = a.y + uy * R;
        const x2 = b.x - ux * R;
        const y2 = b.y - uy * R;
        const key = `${e.from}>${e.to}`;
        const hot = cycleEdges.has(key);
        const color = hot ? '#f43f5e' : e.kind === 'assign' ? '#22d3ee' : '#fbbf24';
        const marker = hot ? 'red' : e.kind === 'assign' ? 'cyan' : 'amber';
        const animate = hot || e.kind === 'request';
        return (
          <g key={key}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={color}
              strokeWidth={hot ? 3 : 2}
              markerEnd={`url(#arr-${marker})`}
              className={animate ? 'flow-edge' : ''}
            />
            {e.weight > 1 && (
              <text
                x={(x1 + x2) / 2 - uy * 12}
                y={(y1 + y2) / 2 + ux * 12}
                fontSize={11}
                fill="#cbd5e1"
                textAnchor="middle"
              >
                ×{e.weight}
              </text>
            )}
          </g>
        );
      })}

      {Object.entries(pos).map(([id, p]) => {
        const isRes = !id.startsWith('P');
        const hot = cycleNodes.has(id);
        const stroke = hot ? '#f43f5e' : isRes ? '#fbbf24' : '#22d3ee';
        return (
          <g key={id}>
            {isRes ? (
              <rect x={p.x - 22} y={p.y - 22} width={44} height={44} rx={10} fill="#0f172a" stroke={stroke} strokeWidth={2.5} />
            ) : (
              <circle cx={p.x} cy={p.y} r={R} fill="#0f172a" stroke={stroke} strokeWidth={2.5} />
            )}
            <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize={14} fontWeight={700} fill="#f1f5f9">
              {id}
            </text>
            {isRes && (
              <text x={p.x} y={p.y + 40} textAnchor="middle" fontSize={11} fill="#94a3b8">
                instances: {model.total[id.charCodeAt(0) - 65]}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
