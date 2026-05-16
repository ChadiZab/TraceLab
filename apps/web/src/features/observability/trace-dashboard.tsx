'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  GitBranch,
  ListFilter,
  Play,
  Radio,
  Search,
  Server,
  Terminal,
  Timer,
  Zap,
} from 'lucide-react';

import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import type { AuthSession } from '../workspace/types';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

type TraceSpan = {
  id: string;
  name: string;
  startMs: number;
  durationMs: number;
  status: string;
};

type TraceLog = {
  id: string;
  level: string;
  message: string;
  offsetMs: number;
  timestamp: string;
};

type Trace = {
  id: string;
  method: string;
  route: string;
  statusCode: number;
  durationMs: number;
  timestamp: string;
  errorMessage: string | null;
  service: string;
  spans: TraceSpan[];
  logs: TraceLog[];
};

type Stats = {
  avgLatency: number;
  errorRate: number;
  totalRequests: number;
};

type TraceDashboardProps = {
  onSignOut: () => void;
  session: AuthSession;
};

export function TraceDashboard({ onSignOut, session }: TraceDashboardProps) {
  const [traces, setTraces] = useState<Trace[]>([]);
  const [selectedTraceId, setSelectedTraceId] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats>({ avgLatency: 0, errorRate: 0, totalRequests: 0 });
  const [streamState, setStreamState] = useState<'connected' | 'connecting' | 'offline'>(
    'connecting',
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [isRailCollapsed, setIsRailCollapsed] = useState(false);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'errors'>('all');

  const filteredTraces = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return traces.filter((trace) => {
      const matchesStatus = statusFilter === 'all' || trace.statusCode >= 500;
      const matchesQuery =
        !normalizedQuery ||
        `${trace.method} ${trace.route} ${trace.service}`.toLowerCase().includes(normalizedQuery);

      return matchesStatus && matchesQuery;
    });
  }, [query, statusFilter, traces]);

  const selectedTrace = useMemo(
    () => traces.find((trace) => trace.id === selectedTraceId) ?? filteredTraces[0],
    [filteredTraces, selectedTraceId, traces],
  );

  const slowestSpan = selectedTrace
    ? [...selectedTrace.spans].sort((a, b) => b.durationMs - a.durationMs)[0]
    : undefined;
  const maxSpanEnd = selectedTrace
    ? Math.max(...selectedTrace.spans.map((span) => span.startMs + span.durationMs), 1)
    : 1;

  useEffect(() => {
    void loadTraces();
    void loadStats();
  }, []);

  useEffect(() => {
    const events = new EventSource(
      `${API_URL}/traces/stream?access_token=${encodeURIComponent(session.accessToken)}`,
    );

    events.addEventListener('connected', () => setStreamState('connected'));
    events.addEventListener('trace', (event: MessageEvent<string>) => {
      const payload: unknown = JSON.parse(event.data);
      const trace = payload as Trace;
      setTraces((current) => [trace, ...current.filter((item) => item.id !== trace.id)].slice(0, 50));
      setSelectedTraceId(trace.id);
      setIsRailCollapsed(false);
      void loadStats();
    });
    events.onerror = () => setStreamState('offline');

    return () => events.close();
  }, [session.accessToken]);

  async function loadTraces() {
    const response = await fetch(`${API_URL}/traces`, {
      headers: authHeaders(session.accessToken),
    });
    const payload = (await response.json()) as Trace[];
    setTraces(payload);
    setSelectedTraceId((current) => current ?? payload[0]?.id ?? null);
  }

  async function loadStats() {
    const response = await fetch(`${API_URL}/traces/stats`, {
      headers: authHeaders(session.accessToken),
    });
    setStats((await response.json()) as Stats);
  }

  async function generateTrace(kind: 'error' | 'success') {
    setIsGenerating(true);

    try {
      const response = await fetch(`${API_URL}/traces/demo/${kind}`, {
        method: 'POST',
        headers: authHeaders(session.accessToken),
      });
      const trace = (await response.json()) as Trace;
      setTraces((current) => [trace, ...current.filter((item) => item.id !== trace.id)].slice(0, 50));
      setSelectedTraceId(trace.id);
      setIsRailCollapsed(false);
      await loadStats();
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#07090d] text-[var(--foreground)]">
      <div className="flex min-h-screen flex-col">
        <header className="flex h-16 items-center justify-between border-b border-[var(--border)] px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md border border-[#334052] bg-[#101722] text-[var(--accent)]">
              <Activity size={20} />
            </div>
            <div>
              <h1 className="text-sm font-semibold">TraceLab</h1>
              <p className="text-xs text-[var(--muted)]">Local observability workspace</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--panel)] px-3 py-2 text-xs text-[var(--muted)] md:flex">
              <Radio
                size={14}
                className={streamState === 'connected' ? 'text-[#70e1a1]' : 'text-[#ff9b85]'}
              />
              Stream {streamState}
            </div>
            <p className="hidden max-w-[220px] truncate text-xs text-[var(--muted)] lg:block">
              {session.user.email}
            </p>
            <Button type="button" variant="ghost" onClick={onSignOut}>
              Sign out
            </Button>
          </div>
        </header>

        <section className="grid gap-4 border-b border-[var(--border)] px-5 py-4 md:grid-cols-4">
          <Metric label="Total traces" value={stats.totalRequests.toString()} icon={CircleDot} />
          <Metric label="Avg latency" value={`${stats.avgLatency}ms`} icon={Timer} />
          <Metric label="Error rate" value={`${stats.errorRate}%`} icon={AlertTriangle} />
          <Metric
            label="Slowest span"
            value={slowestSpan ? `${slowestSpan.durationMs}ms` : '-'}
            icon={GitBranch}
          />
        </section>

        <section
          className={`grid flex-1 min-h-0 ${
            isRailCollapsed ? 'lg:grid-cols-[56px_1fr]' : 'lg:grid-cols-[390px_1fr]'
          }`}
        >
          <aside className="min-h-0 border-b border-[var(--border)] bg-[#090d13] lg:border-b-0 lg:border-r">
            <div className="flex h-full flex-col">
              <div className="flex items-center justify-between border-b border-[var(--border)] p-3">
                {isRailCollapsed ? null : (
                  <div>
                    <h2 className="text-sm font-semibold">Recent traces</h2>
                    <p className="text-xs text-[var(--muted)]">{filteredTraces.length} visible</p>
                  </div>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  className="h-9 w-9 px-0"
                  aria-label={isRailCollapsed ? 'Expand recent traces' : 'Collapse recent traces'}
                  onClick={() => setIsRailCollapsed((current) => !current)}
                >
                  {isRailCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
                </Button>
              </div>

              {isRailCollapsed ? (
                <div className="flex flex-1 flex-col items-center gap-3 py-3">
                  <ListFilter size={17} className="text-[var(--muted)]" />
                  {traces.slice(0, 8).map((trace) => (
                    <button
                      key={trace.id}
                      type="button"
                      className={`h-3 w-3 rounded-full ${
                        trace.statusCode >= 500 ? 'bg-[#ff6b35]' : 'bg-[#70e1a1]'
                      }`}
                      aria-label={`${trace.method} ${trace.route}`}
                      onClick={() => {
                        setSelectedTraceId(trace.id);
                        setIsRailCollapsed(false);
                      }}
                    />
                  ))}
                </div>
              ) : (
                <>
                  <div className="space-y-3 border-b border-[var(--border)] p-3">
                    <div className="grid grid-cols-[1fr_auto] gap-2">
                      <div className="relative">
                        <Search
                          size={15}
                          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                        />
                        <Input
                          className="pl-9"
                          placeholder="Filter route or service"
                          value={query}
                          onChange={(event) => setQuery(event.target.value)}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        className="h-10 px-3"
                        onClick={() =>
                          setStatusFilter((current) => (current === 'all' ? 'errors' : 'all'))
                        }
                      >
                        <ListFilter size={15} />
                        {statusFilter === 'all' ? 'All' : 'Errors'}
                      </Button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isGenerating}
                        onClick={() => void generateTrace('success')}
                      >
                        <Play size={14} />
                        Simulate 200
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={isGenerating}
                        onClick={() => void generateTrace('error')}
                      >
                        <Zap size={14} />
                        Simulate 502
                      </Button>
                    </div>
                  </div>

                  <div className="min-h-0 flex-1 overflow-auto p-3">
                    {filteredTraces.length ? (
                      <div className="space-y-2">
                        {filteredTraces.map((trace) => (
                          <TraceListItem
                            key={trace.id}
                            isSelected={selectedTrace?.id === trace.id}
                            trace={trace}
                            onSelect={() => setSelectedTraceId(trace.id)}
                          />
                        ))}
                      </div>
                    ) : (
                      <TraceRailEmpty hasAnyTrace={traces.length > 0} />
                    )}
                  </div>
                </>
              )}
            </div>
          </aside>

          <section className="min-w-0 overflow-auto p-5">
            {selectedTrace ? (
              <TraceDetail trace={selectedTrace} maxSpanEnd={maxSpanEnd} slowestSpan={slowestSpan} />
            ) : (
              <EmptyDashboard
                isGenerating={isGenerating}
                onGenerateError={() => void generateTrace('error')}
                onGenerateSuccess={() => void generateTrace('success')}
              />
            )}
          </section>
        </section>
      </div>
    </main>
  );
}

function TraceListItem({
  isSelected,
  onSelect,
  trace,
}: {
  isSelected: boolean;
  onSelect: () => void;
  trace: Trace;
}) {
  const isError = trace.statusCode >= 500;

  return (
    <button
      type="button"
      className={`w-full rounded-md border p-3 text-left transition ${
        isSelected
          ? 'border-[#4b5f78] bg-[#121925]'
          : 'border-[var(--border)] bg-[var(--panel)] hover:border-[#394558]'
      }`}
      onClick={onSelect}
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <span className="rounded border border-[var(--border)] px-2 py-1 font-mono text-xs text-[#dce6f5]">
          {trace.method}
        </span>
        <span
          className={`rounded border px-2 py-1 text-xs ${
            isError
              ? 'border-[#6b312c] bg-[#24110f] text-[#ff9b85]'
              : 'border-[#255c42] bg-[#102019] text-[#70e1a1]'
          }`}
        >
          {trace.statusCode}
        </span>
      </div>
      <p className="truncate text-sm font-medium">{trace.route}</p>
      <div className="mt-2 flex items-center justify-between text-xs text-[var(--muted)]">
        <span>{new Date(trace.timestamp).toLocaleTimeString()}</span>
        <span>{trace.durationMs}ms</span>
      </div>
    </button>
  );
}

function TraceDetail({
  maxSpanEnd,
  slowestSpan,
  trace,
}: {
  maxSpanEnd: number;
  slowestSpan?: TraceSpan;
  trace: Trace;
}) {
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="rounded-md border border-[var(--border)] bg-[var(--panel)] p-5">
        <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0">
            <p className="text-xs uppercase text-[var(--muted)]">Selected trace</p>
            <h2 className="mt-1 truncate text-2xl font-semibold">
              {trace.method} {trace.route}
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {trace.service} · {new Date(trace.timestamp).toLocaleString()}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Pill label="Trace ID" value={trace.id.slice(0, 12)} />
            <Pill label="Duration" value={`${trace.durationMs}ms`} />
            <Pill label="Status" value={trace.statusCode.toString()} tone={trace.statusCode >= 500 ? 'bad' : 'good'} />
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          <TraceFact label="Service" value={trace.service} icon={Server} />
          <TraceFact label="Slowest span" value={slowestSpan?.name ?? '-'} icon={GitBranch} />
          <TraceFact label="Logs" value={trace.logs.length.toString()} icon={Terminal} />
          <TraceFact label="Spans" value={trace.spans.length.toString()} icon={Activity} />
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="rounded-md border border-[var(--border)] bg-[var(--panel)] p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <GitBranch size={16} className="text-[var(--accent)]" />
              <h3 className="text-sm font-semibold">Performance waterfall</h3>
            </div>
            <p className="text-xs text-[var(--muted)]">Critical path: {trace.durationMs}ms</p>
          </div>
          <div className="space-y-3">
            {trace.spans.map((span) => (
              <div key={span.id} className="grid gap-2 md:grid-cols-[240px_1fr_72px]">
                <p className="truncate text-sm text-[#dce6f5]">{span.name}</p>
                <div className="relative h-8 rounded bg-[#080b10]">
                  <div
                    className={`absolute top-1 h-6 rounded ${
                      span.status === 'error' ? 'bg-[#ff6b35]' : 'bg-[#4da3ff]'
                    }`}
                    style={{
                      left: `${(span.startMs / maxSpanEnd) * 100}%`,
                      width: `${Math.max((span.durationMs / maxSpanEnd) * 100, 3)}%`,
                    }}
                  />
                </div>
                <p className="text-right text-sm text-[var(--muted)]">{span.durationMs}ms</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-[var(--border)] bg-[var(--panel)] p-5">
          <div className="mb-3 flex items-center gap-2">
            <Brain size={16} className="text-[var(--accent)]" />
            <h3 className="text-sm font-semibold">AI failure summary</h3>
          </div>
          <p className="text-sm leading-6 text-[var(--muted)]">{summarizeTrace(trace)}</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="rounded-md border border-[var(--border)] bg-[var(--panel)] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Terminal size={16} className="text-[var(--accent)]" />
            <h3 className="text-sm font-semibold">Correlated logs</h3>
          </div>
          <div className="space-y-2 font-mono text-xs">
            {trace.logs.map((log) => (
              <div
                key={log.id}
                className="grid grid-cols-[60px_72px_1fr] gap-3 rounded border border-[var(--border)] bg-[#080b10] px-3 py-2"
              >
                <span className="text-[var(--muted)]">+{log.offsetMs}ms</span>
                <span className={logTone(log.level)}>{log.level}</span>
                <span className="text-[#dce6f5]">{log.message}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-[var(--border)] bg-[var(--panel)] p-5">
          <div className="mb-4 flex items-center gap-2">
            <Server size={16} className="text-[var(--accent)]" />
            <h3 className="text-sm font-semibold">Service path</h3>
          </div>
          <div className="space-y-3 text-sm">
            {['browser/client', trace.service, 'postgres', 'external provider'].map((node, index) => (
              <div key={node} className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[#080b10] text-xs">
                  {index + 1}
                </span>
                <span className="text-[#dce6f5]">{node}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function EmptyDashboard({
  isGenerating,
  onGenerateError,
  onGenerateSuccess,
}: {
  isGenerating: boolean;
  onGenerateError: () => void;
  onGenerateSuccess: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[560px] max-w-3xl flex-col items-center justify-center rounded-md border border-dashed border-[#334052] bg-[#0a1018] p-8 text-center">
      <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-md border border-[#334052] bg-[#101722] text-[var(--accent)]">
        <Activity size={24} />
      </div>
      <h2 className="text-xl font-semibold">No traces captured yet</h2>
      <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--muted)]">
        This account starts blank. Generate a demo trace to see the observability workflow, or later
        connect your local service through instrumentation.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button type="button" disabled={isGenerating} onClick={onGenerateSuccess}>
          <CheckCircle2 size={16} />
          Generate successful trace
        </Button>
        <Button type="button" variant="secondary" disabled={isGenerating} onClick={onGenerateError}>
          <AlertTriangle size={16} />
          Generate failing trace
        </Button>
      </div>
    </div>
  );
}

function TraceRailEmpty({ hasAnyTrace }: { hasAnyTrace: boolean }) {
  return (
    <div className="rounded-md border border-dashed border-[#334052] bg-[#0a1018] p-4 text-sm text-[var(--muted)]">
      {hasAnyTrace
        ? 'No traces match the current filter.'
        : 'No traces yet. Generate a successful or failing demo trace to start.'}
    </div>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-[var(--border)] bg-[var(--panel)] p-4">
      <div className="mb-3 flex items-center gap-2 text-xs uppercase text-[var(--muted)]">
        <Icon size={15} className="text-[var(--accent)]" />
        {label}
      </div>
      <p className="truncate text-2xl font-semibold">{value}</p>
    </div>
  );
}

function TraceFact({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Activity;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-[var(--border)] bg-[#080b10] p-3">
      <div className="mb-2 flex items-center gap-2 text-xs text-[var(--muted)]">
        <Icon size={14} />
        {label}
      </div>
      <p className="truncate text-sm font-medium">{value}</p>
    </div>
  );
}

function Pill({ label, tone, value }: { label: string; tone?: 'bad' | 'good'; value: string }) {
  return (
    <div
      className={`rounded-md border px-3 py-2 text-xs ${
        tone === 'bad'
          ? 'border-[#6b312c] bg-[#24110f] text-[#ff9b85]'
          : tone === 'good'
            ? 'border-[#255c42] bg-[#102019] text-[#70e1a1]'
            : 'border-[var(--border)] bg-[#080b10] text-[var(--muted)]'
      }`}
    >
      <span className="mr-2 text-[var(--muted)]">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function summarizeTrace(trace: Trace) {
  const slowestSpan = [...trace.spans].sort((a, b) => b.durationMs - a.durationMs)[0];

  if (trace.statusCode >= 500) {
    return `This request failed with ${trace.statusCode}. The likely cause is "${trace.errorMessage ?? 'an upstream error'}"; the slowest step was ${slowestSpan?.name ?? 'unknown'} at ${slowestSpan?.durationMs ?? 0}ms. Start by checking correlated warn/error logs and the longest external dependency span.`;
  }

  return `This request completed successfully in ${trace.durationMs}ms. The slowest step was ${slowestSpan?.name ?? 'unknown'} at ${slowestSpan?.durationMs ?? 0}ms, making it the first optimization target if latency trends upward.`;
}

function logTone(level: string) {
  if (level === 'error') {
    return 'text-[#ff9b85]';
  }

  if (level === 'warn') {
    return 'text-[#ffd166]';
  }

  return 'text-[#70e1a1]';
}

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
  };
}
