// Deadlock engine: Banker's safety algorithm, resource-request algorithm,
// deadlock detection algorithm and Resource Allocation Graph (RAG) cycle search.

export type Matrix = number[][];

export interface DeadlockModel {
  total: number[]; // total instances per resource type
  alloc: Matrix; // Allocation[i][j]
  max: Matrix; // Maximum claim[i][j] (Banker's)
  request: Matrix; // Outstanding request[i][j] (detection)
}

export interface ReductionStep {
  p: number | null;
  work: number[];
  newWork: number[];
  note: string;
}

export interface ReductionResult {
  ok: boolean;
  sequence: number[];
  blocked: number[];
  steps: ReductionStep[];
}

export interface RequestCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export interface RequestOutcome {
  checks: RequestCheck[];
  granted: boolean;
  safe?: ReductionResult;
}

export interface RagEdge {
  from: string;
  to: string;
  kind: 'request' | 'assign';
  weight: number;
}

export interface RagInfo {
  nodes: string[];
  edges: RagEdge[];
  cycle: string[] | null;
}

export const vec = (m: number): number[] => Array.from({ length: m }, () => 0);
export const mat = (n: number, m: number): Matrix => Array.from({ length: n }, () => vec(m));
export const resourceLetter = (j: number) => String.fromCharCode(65 + j);
const pname = (i: number) => `P${i}`;
const fmt = (v: number[]) => `(${v.join(',')})`;

export const SAMPLE_SAFE: DeadlockModel = {
  total: [10, 5, 7],
  alloc: [
    [0, 1, 0],
    [2, 0, 0],
    [3, 0, 2],
    [2, 1, 1],
    [0, 0, 2],
  ],
  max: [
    [7, 5, 3],
    [3, 2, 2],
    [9, 0, 2],
    [2, 2, 2],
    [4, 3, 3],
  ],
  request: mat(5, 3),
};

export const SAMPLE_DEADLOCK: DeadlockModel = {
  total: [7, 2, 6],
  alloc: [
    [0, 1, 0],
    [2, 0, 0],
    [3, 0, 3],
    [2, 1, 1],
    [0, 0, 2],
  ],
  max: [
    [0, 1, 0],
    [2, 0, 2],
    [3, 0, 4],
    [3, 1, 1],
    [0, 0, 4],
  ],
  request: [
    [0, 0, 0],
    [2, 0, 2],
    [0, 0, 1],
    [1, 0, 0],
    [0, 0, 2],
  ],
};

export function available(md: DeadlockModel): number[] {
  return md.total.map((t, j) => t - md.alloc.reduce((s, row) => s + (row[j] ?? 0), 0));
}

export function needMatrix(md: DeadlockModel): Matrix {
  return md.max.map((row, i) => row.map((v, j) => v - (md.alloc[i]?.[j] ?? 0)));
}

export function validateModel(md: DeadlockModel): string[] {
  const issues: string[] = [];
  available(md).forEach((a, j) => {
    if (a < 0) issues.push(`Total allocation of ${resourceLetter(j)} exceeds its total instances.`);
  });
  needMatrix(md).forEach((row, i) =>
    row.forEach((v, j) => {
      if (v < 0) issues.push(`${pname(i)} has Allocation > Max claim for ${resourceLetter(j)}.`);
    }),
  );
  return issues;
}

export function addProcess(md: DeadlockModel): DeadlockModel {
  const m = md.total.length;
  return {
    ...md,
    alloc: [...md.alloc, vec(m)],
    max: [...md.max, vec(m)],
    request: [...md.request, vec(m)],
  };
}

export function removeProcess(md: DeadlockModel): DeadlockModel {
  if (md.alloc.length <= 1) return md;
  return {
    ...md,
    alloc: md.alloc.slice(0, -1),
    max: md.max.slice(0, -1),
    request: md.request.slice(0, -1),
  };
}

export function addResource(md: DeadlockModel): DeadlockModel {
  const grow = (mx: Matrix) => mx.map((r) => [...r, 0]);
  return {
    total: [...md.total, 0],
    alloc: grow(md.alloc),
    max: grow(md.max),
    request: grow(md.request),
  };
}

export function removeResource(md: DeadlockModel): DeadlockModel {
  if (md.total.length <= 1) return md;
  const shrink = (mx: Matrix) => mx.map((r) => r.slice(0, -1));
  return {
    total: md.total.slice(0, -1),
    alloc: shrink(md.alloc),
    max: shrink(md.max),
    request: shrink(md.request),
  };
}

/**
 * Generic reduction used by both the Banker's safety algorithm (mode 'safety',
 * demand = Need) and the deadlock detection algorithm (mode 'detection',
 * demand = Request; processes holding nothing are finished from the start).
 */
export function reduce(
  avail: number[],
  alloc: Matrix,
  demand: Matrix,
  mode: 'safety' | 'detection',
): ReductionResult {
  const n = alloc.length;
  const work = [...avail];
  const finish = alloc.map(() => false);
  const sequence: number[] = [];
  const steps: ReductionStep[] = [];

  if (mode === 'detection') {
    alloc.forEach((row, i) => {
      if (row.every((v) => v === 0)) {
        finish[i] = true;
        sequence.push(i);
        steps.push({
          p: i,
          work: [...work],
          newWork: [...work],
          note: `${pname(i)} holds no resources, so it cannot be part of a deadlock → marked finished.`,
        });
      }
    });
  }

  const label = mode === 'safety' ? 'Need' : 'Request';
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (let i = 0; i < n; i++) {
      if (finish[i]) continue;
      if (!demand[i].every((v, j) => v <= work[j])) continue;
      const before = [...work];
      alloc[i].forEach((v, j) => {
        work[j] += v;
      });
      finish[i] = true;
      sequence.push(i);
      steps.push({
        p: i,
        work: before,
        newWork: [...work],
        note: `${label} ${fmt(demand[i])} ≤ Work ${fmt(before)} → ${pname(i)} can finish and releases ${fmt(alloc[i])}. New Work ${fmt(work)}.`,
      });
      progressed = true;
      break;
    }
  }

  const blocked = finish.flatMap((f, i) => (f ? [] : [i]));
  const ok = blocked.length === 0;
  const seqText = sequence.map(pname).join(' → ');

  if (mode === 'safety') {
    steps.push({
      p: null,
      work: [...work],
      newWork: [...work],
      note: ok
        ? `All processes can finish → SAFE state. Safe sequence: ${seqText}`
        : `No remaining process can have its Need satisfied by Work → UNSAFE. Blocked: ${blocked.map(pname).join(', ')}`,
    });
  } else {
    steps.push({
      p: null,
      work: [...work],
      newWork: [...work],
      note: ok
        ? `All processes can complete → NO deadlock. Completion order: ${seqText}`
        : `DEADLOCK: ${blocked.map(pname).join(', ')} wait on each other forever (circular wait, no resources free to break it).`,
    });
  }

  return { ok, sequence, blocked, steps };
}

/** Banker's resource-request algorithm for process p requesting `req`. */
export function evaluateRequest(md: DeadlockModel, p: number, req: number[]): RequestOutcome {
  const avail = available(md);
  const need = needMatrix(md);
  const checks: RequestCheck[] = [];
  const le = (a: number[], b: number[]) => a.every((v, j) => v <= b[j]);

  const c1 = le(req, need[p]);
  checks.push({
    label: 'Step 1 · Request ≤ Need',
    passed: c1,
    detail: c1
      ? `${fmt(req)} ≤ Need ${fmt(need[p])} for ${pname(p)}.`
      : `${fmt(req)} exceeds ${pname(p)}'s remaining Need ${fmt(need[p])} → error: maximum claim exceeded.`,
  });
  if (!c1) return { checks, granted: false };

  const c2 = le(req, avail);
  checks.push({
    label: 'Step 2 · Request ≤ Available',
    passed: c2,
    detail: c2
      ? `${fmt(req)} ≤ Available ${fmt(avail)} → resources are free right now.`
      : `Only ${fmt(avail)} is free → ${pname(p)} must WAIT.`,
  });
  if (!c2) return { checks, granted: false };

  const alloc2 = md.alloc.map((r, i) => (i === p ? r.map((v, j) => v + req[j]) : r));
  const need2 = need.map((r, i) => (i === p ? r.map((v, j) => v - req[j]) : r));
  const avail2 = avail.map((v, j) => v - req[j]);
  const safe = reduce(avail2, alloc2, need2, 'safety');
  checks.push({
    label: 'Step 3 · Pretend to grant, then run safety check',
    passed: safe.ok,
    detail: safe.ok
      ? `Resulting state is SAFE. Safe sequence: ${safe.sequence.map(pname).join(' → ')}.`
      : `Resulting state would be UNSAFE → rollback, request is DENIED.`,
  });
  return { checks, granted: safe.ok, safe };
}

/** DFS-based cycle finder on a directed graph. Returns the nodes of one cycle in order. */
export function findCycle(nodes: string[], adj: Map<string, string[]>): string[] | null {
  const color = new Map<string, number>(); // 0/undefined = new, 1 = on stack, 2 = done
  const parent = new Map<string, string>();
  let cycle: string[] | null = null;

  const dfs = (u: string): boolean => {
    color.set(u, 1);
    for (const v of adj.get(u) ?? []) {
      const c = color.get(v);
      if (!c) {
        parent.set(v, u);
        if (dfs(v)) return true;
      } else if (c === 1) {
        const path: string[] = [];
        let x = u;
        while (x !== v) {
          path.push(x);
          x = parent.get(x)!;
        }
        path.push(v);
        cycle = path.reverse();
        return true;
      }
    }
    color.set(u, 2);
    return false;
  };

  for (const node of nodes) {
    if (!color.get(node) && dfs(node)) break;
  }
  return cycle;
}

export function buildRag(md: DeadlockModel): RagInfo {
  const nodes: string[] = [];
  md.alloc.forEach((_, i) => nodes.push(pname(i)));
  md.total.forEach((_, j) => nodes.push(resourceLetter(j)));

  const edges: RagEdge[] = [];
  md.alloc.forEach((row, i) =>
    row.forEach((v, j) => {
      if (v > 0) edges.push({ from: resourceLetter(j), to: pname(i), kind: 'assign', weight: v });
    }),
  );
  md.request.forEach((row, i) =>
    row.forEach((v, j) => {
      if (v > 0) edges.push({ from: pname(i), to: resourceLetter(j), kind: 'request', weight: v });
    }),
  );

  const adj = new Map<string, string[]>();
  nodes.forEach((n) => adj.set(n, []));
  edges.forEach((e) => adj.get(e.from)!.push(e.to));

  return { nodes, edges, cycle: findCycle(nodes, adj) };
}
