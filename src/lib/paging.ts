// Page replacement engine: FIFO, LRU and Optimal (OPT), recording every step.

export type PageAlgo = 'FIFO' | 'LRU' | 'OPT';

export const PAGE_ALGOS: { id: PageAlgo; name: string; rule: string }[] = [
  {
    id: 'FIFO',
    name: 'FIFO',
    rule: 'Evict the page that has been in memory the longest (oldest arrival). Simple, but can suffer Belady’s anomaly.',
  },
  {
    id: 'LRU',
    name: 'LRU',
    rule: 'Evict the page that has not been referenced for the longest time. Uses the recent past as a predictor.',
  },
  {
    id: 'OPT',
    name: 'Optimal',
    rule: 'Evict the page whose next use is farthest in the future (or never). Best possible, but needs future knowledge.',
  },
];

export interface PageStep {
  index: number;
  page: number;
  hit: boolean;
  frames: (number | null)[];
  slot: number | null; // frame index touched in this step
  victim: number | null; // evicted page (if any)
  meta: string[]; // per-frame annotation (loaded time / last use / next use)
  note: string;
  hits: number;
  faults: number;
}

export interface PagingResult {
  algo: PageAlgo;
  steps: PageStep[];
  hits: number;
  faults: number;
  hitRatio: number;
  faultRatio: number;
}

export function parseReferenceString(text: string, max = 60): number[] {
  return text
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0)
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0)
    .slice(0, max);
}

export function simulatePaging(refs: number[], frameCount: number, algo: PageAlgo): PagingResult {
  const F = Math.max(1, Math.round(frameCount));
  const frames: (number | null)[] = Array.from({ length: F }, () => null);
  const loadedAt: number[] = Array.from({ length: F }, () => -1);
  const lastUsed: number[] = Array.from({ length: F }, () => -1);
  const steps: PageStep[] = [];
  let hits = 0;
  let faults = 0;

  const nextUse = (page: number, from: number): number => {
    for (let k = from; k < refs.length; k++) if (refs[k] === page) return k;
    return -1;
  };

  for (let i = 0; i < refs.length; i++) {
    const page = refs[i];
    const hitSlot = frames.indexOf(page);

    if (hitSlot >= 0) {
      hits++;
      lastUsed[hitSlot] = i;
      steps.push({
        index: i,
        page,
        hit: true,
        frames: [...frames],
        slot: hitSlot,
        victim: null,
        meta: frames.map((pg, s) => metaFor(pg, s, i)),
        note: `Page ${page} is already in Frame ${hitSlot + 1} → HIT. No disk access needed.`,
        hits,
        faults,
      });
      continue;
    }

    faults++;
    let slot = frames.indexOf(null);
    let victim: number | null = null;
    let note: string;

    if (slot === -1) {
      // Frames are full: choose a victim frame according to the algorithm
      let vs = 0;
      let detail = '';
      if (algo === 'FIFO') {
        for (let s = 1; s < F; s++) if (loadedAt[s] < loadedAt[vs]) vs = s;
        detail = `oldest page, loaded at position ${loadedAt[vs]}`;
      } else if (algo === 'LRU') {
        for (let s = 1; s < F; s++) if (lastUsed[s] < lastUsed[vs]) vs = s;
        detail = `least recently used, last referenced at position ${lastUsed[vs]}`;
      } else {
        let far = -2;
        for (let s = 0; s < F; s++) {
          const nu = nextUse(frames[s]!, i + 1);
          const score = nu === -1 ? Infinity : nu;
          if (score > far) {
            far = score;
            vs = s;
          }
        }
        const nuV = nextUse(frames[vs]!, i + 1);
        detail = nuV === -1 ? 'it is never referenced again' : `its next use is farthest away (position ${nuV})`;
      }
      slot = vs;
      victim = frames[vs];
      note = `Page ${page} is missing → FAULT. Frames full: evict ${victim} (${detail}) and load ${page} into Frame ${slot + 1}.`;
    } else {
      note = `Page ${page} is missing → FAULT. Free Frame ${slot + 1} is used to load ${page}.`;
    }

    frames[slot] = page;
    loadedAt[slot] = i;
    lastUsed[slot] = i;
    steps.push({
      index: i,
      page,
      hit: false,
      frames: [...frames],
      slot,
      victim,
      meta: frames.map((pg, s) => metaFor(pg, s, i)),
      note,
      hits,
      faults,
    });
  }

  function metaFor(pg: number | null, s: number, i: number): string {
    if (pg === null) return '—';
    if (algo === 'FIFO') return `in @${loadedAt[s]}`;
    if (algo === 'LRU') return `used @${lastUsed[s]}`;
    const nu = nextUse(pg, i + 1);
    return nu === -1 ? 'never' : `next @${nu}`;
  }

  const total = refs.length || 1;
  return {
    algo,
    steps,
    hits,
    faults,
    hitRatio: refs.length ? Math.round((hits / total) * 10000) / 100 : 0,
    faultRatio: refs.length ? Math.round((faults / total) * 10000) / 100 : 0,
  };
}
