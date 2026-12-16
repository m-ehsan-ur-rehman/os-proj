import { useState, type ReactNode } from 'react';
import CpuScheduling from './components/CpuScheduling';
import Deadlock from './components/Deadlock';
import Memory from './components/Memory';
import Analytics from './components/Analytics';
import { Badge, Button } from './components/ui';
import { DEFAULT_PROCS, type Proc } from './lib/scheduler';

type Tab = 'home' | 'cpu' | 'deadlock' | 'memory' | 'analytics';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: 'Overview', icon: '◉' },
  { id: 'cpu', label: 'CPU Scheduling', icon: '⚙' },
  { id: 'deadlock', label: 'Deadlock', icon: '🔒' },
  { id: 'memory', label: 'Memory', icon: '▦' },
  { id: 'analytics', label: 'Analytics', icon: '📊' },
];

const MODULE_INFO: Record<Exclude<Tab, 'home'>, { title: string; text: string }> = {
  cpu: {
    title: 'CPU Scheduling Simulator',
    text: 'Create processes, pick an algorithm and watch the dispatcher decide time unit by time unit.',
  },
  deadlock: {
    title: 'Deadlock Management',
    text: "Edit the allocation matrices, test safety with Banker's algorithm, grant requests and detect deadlock on a live graph.",
  },
  memory: {
    title: 'Memory Management',
    text: 'Feed a page reference string and compare FIFO, LRU and Optimal replacement frame by frame.',
  },
  analytics: {
    title: 'Performance Analytics',
    text: 'Compare every CPU algorithm and every page replacement policy using the inputs you configured.',
  },
};

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [procs, setProcs] = useState<Proc[]>(DEFAULT_PROCS);
  const [quantum, setQuantum] = useState(2);
  const [refsText, setRefsText] = useState('7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1');
  const [frames, setFrames] = useState(3);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 selection:bg-cyan-500/30">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_20%_0%,rgba(34,211,238,0.08),transparent_40%),radial-gradient(circle_at_90%_10%,rgba(167,139,250,0.08),transparent_40%)]" />

      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <button onClick={() => setTab('home')} className="flex items-center gap-3 text-left">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-600 text-sm font-black text-slate-950 shadow-lg shadow-cyan-500/30">
              OS
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">OS Command Center</div>
              <div className="text-[11px] text-slate-500">Interactive Operating System Laboratory</div>
            </div>
          </button>
          <nav className="thin-scroll flex max-w-full gap-1 overflow-x-auto rounded-xl border border-slate-800 bg-slate-900 p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  tab === t.id ? 'bg-slate-700 text-white shadow-inner' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                }`}
              >
                <span className="mr-1.5 opacity-80">{t.icon}</span>
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="relative mx-auto max-w-7xl px-4 py-8">
        {tab === 'home' && <Home onOpen={setTab} />}

        {tab !== 'home' && (
          <>
            <ModuleHeader title={MODULE_INFO[tab].title} text={MODULE_INFO[tab].text} />
            <div className="mt-6">
              {tab === 'cpu' && (
                <CpuScheduling procs={procs} setProcs={setProcs} quantum={quantum} setQuantum={setQuantum} />
              )}
              {tab === 'deadlock' && <Deadlock />}
              {tab === 'memory' && (
                <Memory refsText={refsText} setRefsText={setRefsText} frames={frames} setFrames={setFrames} />
              )}
              {tab === 'analytics' && (
                <Analytics procs={procs} quantum={quantum} refsText={refsText} frames={frames} />
              )}
            </div>
          </>
        )}
      </main>

      <footer className="relative mx-auto max-w-7xl px-4 pb-8 pt-4 text-center text-xs text-slate-600">
        OS Command Center · Scheduling, Deadlock, Paging & Analytics — all computed live in your browser.
      </footer>
    </div>
  );
}

function ModuleHeader({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-black tracking-tight text-white md:text-3xl">{title}</h1>
      <p className="max-w-3xl text-sm text-slate-400">{text}</p>
    </div>
  );
}

function Home({ onOpen }: { onOpen: (t: Tab) => void }) {
  const modules: { id: Tab; title: string; items: string[]; accent: string }[] = [
    {
      id: 'cpu',
      title: 'CPU Scheduling',
      accent: 'from-cyan-400/20',
      items: [
        'FCFS, SJF, SRTF, Priority and Round Robin',
        'Dynamic process creation & editing',
        'Animated Gantt chart with idle time',
        'Waiting, turnaround, response & CPU utilization',
      ],
    },
    {
      id: 'deadlock',
      title: 'Deadlock Management',
      accent: 'from-rose-400/20',
      items: [
        "Banker's safety algorithm with safe-sequence build-up",
        'Resource-request simulator (grant / deny)',
        'Deadlock detection algorithm',
        'Resource Allocation Graph with cycle highlighting',
      ],
    },
    {
      id: 'memory',
      title: 'Memory Management',
      accent: 'from-violet-400/20',
      items: [
        'FIFO, LRU and Optimal page replacement',
        'Page hit & page fault counts with hit ratio',
        'Frame-by-frame animation and textbook frame table',
        "Belady's anomaly demo preset",
      ],
    },
    {
      id: 'analytics',
      title: 'Performance Analytics',
      accent: 'from-emerald-400/20',
      items: [
        'Side-by-side algorithm comparison',
        'CPU utilization & average waiting time charts',
        'Page fault comparison across frame counts',
        'Automatic best-algorithm summary',
      ],
    },
  ];

  const steps = [
    { n: '01', t: 'Enter your values', d: 'Add processes, edit burst times, paste a page reference string or change allocation matrices.' },
    { n: '02', t: 'Press Play', d: 'The engine animates each time unit, grant, eviction or check — so you can see what the OS is doing.' },
    { n: '03', t: 'Read the narrator', d: 'Every step has a plain-language explanation, and the final metrics are computed from the actual run.' },
  ];

  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-violet-950/50 p-8 md:p-12">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-cyan-500/20 blur-3xl" />
        <div className="absolute -bottom-28 left-1/3 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative max-w-3xl space-y-5">
          <Badge tone="cyan">★ Unique feature · Live OS Narrator</Badge>
          <h1 className="text-4xl font-black tracking-tight md:text-5xl">
            Watch your operating system{' '}
            <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-violet-400 bg-clip-text text-transparent">
              think, step by step.
            </span>
          </h1>
          <p className="text-lg leading-relaxed text-slate-400">
            Enter your own processes, page references or resource matrices. The simulator animates every dispatcher
            decision, safety check and page replacement — and explains what is happening inside the OS in plain language.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button variant="primary" className="px-5 py-2.5" onClick={() => onOpen('cpu')}>
              Start with CPU Scheduling →
            </Button>
            <Button className="px-5 py-2.5" onClick={() => onOpen('analytics')}>
              View performance analytics
            </Button>
          </div>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        {modules.map((m) => (
          <button
            key={m.id}
            onClick={() => onOpen(m.id)}
            className="group relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 p-6 text-left shadow-xl shadow-black/30 transition hover:-translate-y-0.5 hover:border-slate-600"
          >
            <div className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${m.accent} to-transparent opacity-0 transition group-hover:opacity-100`} />
            <div className="relative flex items-center justify-between">
              <h3 className="text-xl font-bold text-white">{m.title}</h3>
              <span className="text-cyan-300 transition group-hover:translate-x-1">Open →</span>
            </div>
            <ul className="relative mt-4 grid gap-2 text-sm text-slate-400">
              {m.items.map((it) => (
                <li key={it} className="flex gap-2">
                  <span className="text-cyan-400">▸</span>
                  {it}
                </li>
              ))}
            </ul>
          </button>
        ))}
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-white">How it works</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map((s) => (
            <Step key={s.n} n={s.n} title={s.t} text={s.d} />
          ))}
        </div>
      </section>
    </div>
  );
}

function Step({ n, title, text }: { n: string; title: string; text: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
      <div className="text-xs font-black tracking-widest text-cyan-400">{n}</div>
      <div className="mt-1 font-semibold text-slate-100">{title}</div>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{text}</p>
    </div>
  );
}
