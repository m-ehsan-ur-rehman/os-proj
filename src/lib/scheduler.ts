// CPU scheduling engine: tick-by-tick simulation of FCFS, SJF, SRTF, Priority and Round Robin.
// Every simulated time unit is recorded so the UI can animate each decision.

export type AlgoId = 'FCFS' | 'SJF' | 'SRTF' | 'PRIORITY' | 'RR';

export interface AlgoMeta {
  id: AlgoId;
  name: string;
  short: string;
  preemptive: boolean;
  rule: string;
}

export const ALGOS: AlgoMeta[] = [
  {
    id: 'FCFS',
    name: 'FCFS',
    short: 'First Come First Served',
    preemptive: false,
    rule: 'Processes run strictly in arrival order. A running process is never interrupted.',
  },
  {
    id: 'SJF',
    name: 'SJF',
    short: 'Shortest Job First',
    preemptive: false,
    rule: 'When the CPU is free, the ready process with the smallest burst time runs to completion.',
  },
  {
    id: 'SRTF',
    name: 'SRTF',
    short: 'Shortest Remaining Time First',
    preemptive: true,
    rule: 'Preemptive SJF. Whenever a process arrives with less remaining work, it takes the CPU.',
  },
  {
    id: 'PRIORITY',
    name: 'Priority',
    short: 'Priority Scheduling',
    preemptive: false,
    rule: 'The ready process with the highest priority (lowest number) runs. Enable preemption to interrupt on higher-priority arrivals.',
  },
  {
    id: 'RR',
    name: 'Round Robin',
    short: 'Round Robin',
    preemptive: true,
    rule: 'Each process gets one time quantum on the CPU, then moves to the back of the ready queue.',
  },
];

export interface Proc {
  id: string;
  arrival: number;
  burst: number;
  priority: number;
}

export interface SchedTick {
  time: number;
  running: string | null;
  ready: string[];
  remaining: Record<string, number>;
  events: string[];
}

export interface Segment {
  pid: string | null;
  start: number;
  end: number;
}

export interface ProcResult extends Proc {
  start: number;
  completion: number;
  turnaround: number;
  waiting: number;
  response: number;
}

export interface SchedResult {
  algo: AlgoId;
  quantum: number;
  preemptive: boolean;
  ticks: SchedTick[];
  segments: Segment[];
  results: ProcResult[];
  avgWaiting: number;
  avgTurnaround: number;
  avgResponse: number;
  cpuUtil: number;
  throughput: number;
  contextSwitches: number;
  makespan: number;
}

export const DEFAULT_PROCS: Proc[] = [
  { id: 'P1', arrival: 0, burst: 8, priority: 3 },
  { id: 'P2', arrival: 1, burst: 4, priority: 1 },
  { id: 'P3', arrival: 2, burst: 9, priority: 4 },
  { id: 'P4', arrival: 3, burst: 5, priority: 2 },
  { id: 'P5', arrival: 4, burst: 2, priority: 5 },
];

export function randomProcs(count = 5): Proc[] {
  const rnd = (a: number, b: number) => a + Math.floor(Math.random() * (b - a + 1));
  return Array.from({ length: count }, (_, i) => ({
    id: `P${i + 1}`,
    arrival: rnd(0, 8),
    burst: rnd(1, 10),
    priority: rnd(1, 6),
  }));
}

const round2 = (x: number) => Math.round(x * 100) / 100;

export function simulate(
  input: Proc[],
  algo: AlgoId,
  quantum = 2,
  priorityPreemptive = false,
): SchedResult {
  const procs = input.map((p) => ({ ...p }));
  const n = procs.length;
  const byId = new Map(procs.map((p) => [p.id, p]));
  const rem = new Map<string, number>(procs.map((p) => [p.id, p.burst]));
  const start = new Map<string, number>();
  const completion = new Map<string, number>();
  const ready: string[] = [];
  const ticks: SchedTick[] = [];
  const segments: Segment[] = [];
  const q = Math.max(1, Math.round(quantum));
  const preemptive = algo === 'SRTF' || algo === 'RR' || (algo === 'PRIORITY' && priorityPreemptive);

  // Primary key used for comparisons (smaller = better)
  const primary = (id: string): number => {
    const p = byId.get(id)!;
    switch (algo) {
      case 'SJF':
        return p.burst;
      case 'SRTF':
        return rem.get(id)!;
      case 'PRIORITY':
        return p.priority;
      default:
        return p.arrival;
    }
  };
  // true if `a` should get the CPU before `b`
  const better = (a: string, b: string): boolean => {
    const pa = primary(a);
    const pb = primary(b);
    if (pa !== pb) return pa < pb;
    const A = byId.get(a)!;
    const B = byId.get(b)!;
    if (A.arrival !== B.arrival) return A.arrival < B.arrival;
    return procs.indexOf(A) < procs.indexOf(B);
  };
  const bestOf = (ids: string[]): string | null => {
    let best: string | null = null;
    for (const id of ids) if (best === null || better(id, best)) best = id;
    return best;
  };
  const reason = (id: string): string => {
    const p = byId.get(id)!;
    switch (algo) {
      case 'SJF':
        return `shortest burst (${p.burst})`;
      case 'SRTF':
        return `least remaining time (${rem.get(id)} left)`;
      case 'PRIORITY':
        return `highest priority (level ${p.priority})`;
      case 'RR':
        return 'front of the ready queue';
      default:
        return `earliest arrival (t=${p.arrival})`;
    }
  };
  const pickNext = (): string => {
    if (algo === 'RR') return ready.shift()!;
    const best = bestOf(ready)!;
    ready.splice(ready.indexOf(best), 1);
    return best;
  };
  const addSeg = (pid: string | null, t: number) => {
    const last = segments[segments.length - 1];
    if (last && last.pid === pid && last.end === t) last.end = t + 1;
    else segments.push({ pid, start: t, end: t + 1 });
  };

  let running: string | null = null;
  let slice = 0;
  let done = 0;
  let lastRun: string | null = null;
  let contextSwitches = 0;
  const total = procs.reduce((s, p) => s + p.burst, 0);
  const maxArrival = procs.reduce((m, p) => Math.max(m, p.arrival), 0);
  const limit = total + maxArrival + 2;

  for (let t = 0; done < n && t < limit; t++) {
    const events: string[] = [];

    // 1. Arrivals
    for (const p of procs) {
      if (p.arrival === t) {
        ready.push(p.id);
        events.push(`${p.id} arrives and joins the ready queue`);
      }
    }

    // 2. Preemption checks
    if (running !== null) {
      if (algo === 'RR' && slice >= q) {
        if (ready.length > 0) {
          events.push(`${running} used its full quantum (${q}) → moved to the back of the queue`);
          ready.push(running);
          running = null;
        } else {
          slice = 0; // nobody else waiting, keep running with a fresh quantum
        }
      } else if (preemptive && algo !== 'RR' && ready.length > 0) {
        const best = bestOf(ready)!;
        if (better(best, running)) {
          events.push(`${best} with ${reason(best)} preempts ${running}`);
          ready.push(running);
          running = null;
        }
      }
    }

    // 3. Dispatch
    if (running === null && ready.length > 0) {
      const pid = pickNext();
      running = pid;
      slice = 0;
      if (lastRun !== null && lastRun !== pid) contextSwitches++;
      events.push(`Dispatcher loads ${pid} onto the CPU — chosen for ${reason(pid)}`);
    }

    // 4. Execute one time unit
    let exec: string | null = null;
    if (running !== null) {
      exec = running;
      if (!start.has(exec)) start.set(exec, t);
      const left = rem.get(exec)! - 1;
      rem.set(exec, left);
      slice++;
      lastRun = exec;
      addSeg(exec, t);
      if (left === 0) {
        completion.set(exec, t + 1);
        done++;
        events.push(`${exec} finishes its burst at t=${t + 1}`);
        running = null;
      } else {
        events.push(`${exec} executes for 1 unit (${left} left)`);
      }
    } else {
      addSeg(null, t);
      events.push('CPU is idle — no process is ready yet');
    }

    ticks.push({
      time: t,
      running: exec,
      ready: [...ready],
      remaining: Object.fromEntries(rem),
      events,
    });
  }

  const results: ProcResult[] = procs.map((p) => {
    const s = start.get(p.id) ?? 0;
    const c = completion.get(p.id) ?? 0;
    const tat = c - p.arrival;
    return {
      ...p,
      start: s,
      completion: c,
      turnaround: tat,
      waiting: tat - p.burst,
      response: s - p.arrival,
    };
  });

  const makespan = results.reduce((m, r) => Math.max(m, r.completion), 0);
  const avg = (f: (r: ProcResult) => number) =>
    results.length ? round2(results.reduce((s, r) => s + f(r), 0) / results.length) : 0;

  return {
    algo,
    quantum: q,
    preemptive,
    ticks,
    segments,
    results: results.map((r) => ({ ...r, id: r.id })),
    avgWaiting: avg((r) => r.waiting),
    avgTurnaround: avg((r) => r.turnaround),
    avgResponse: avg((r) => r.response),
    cpuUtil: makespan ? round2((total / makespan) * 100) : 0,
    throughput: makespan ? round2(n / makespan) : 0,
    contextSwitches,
    makespan,
  };
}
