'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Activity, KeyRound, LogIn } from 'lucide-react';

import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { apiRequest } from '../../lib/api-client';
import { TraceDashboard } from '../observability/trace-dashboard';
import type { AuthSession, User } from '../workspace/types';

const storageKey = 'tracelab.session';

export function AuthGate() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isBooting, setIsBooting] = useState(true);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ email: '', password: '', name: '' });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const saved = readSession();

    if (!saved) {
      setIsBooting(false);
      return;
    }

    apiRequest<User>('/auth/me', 'GET', { token: saved.accessToken })
      .then((user) => setSession({ accessToken: saved.accessToken, user }))
      .catch(() => localStorage.removeItem(storageKey))
      .finally(() => setIsBooting(false));
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const nextSession = await apiRequest<AuthSession>(
        mode === 'register' ? '/auth/register' : '/auth/login',
        'POST',
        {
          body:
            mode === 'register'
              ? form
              : {
                  email: form.email,
                  password: form.password,
                },
        },
      );
      localStorage.setItem(storageKey, JSON.stringify(nextSession));
      setSession(nextSession);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function signOut() {
    localStorage.removeItem(storageKey);
    setSession(null);
  }

  if (isBooting) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#07090d] text-[var(--foreground)]">
        <p className="text-sm text-[var(--muted)]">Preparing TraceLab...</p>
      </main>
    );
  }

  if (session) {
    return <TraceDashboard session={session} onSignOut={signOut} />;
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[linear-gradient(180deg,#07090d_0%,#0a0f16_100%)] px-5 text-[var(--foreground)]">
      <section className="w-full max-w-md rounded-md border border-[var(--border)] bg-[var(--panel)] p-6 shadow-[0_24px_100px_rgba(0,0,0,0.35)]">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md border border-[#334052] bg-[#101722] text-[var(--accent)]">
            <Activity size={21} />
          </div>
          <div>
            <h1 className="text-base font-semibold">TraceLab</h1>
            <p className="text-xs text-[var(--muted)]">Local observability workspace</p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 rounded-md border border-[var(--border)] bg-[#080b10] p-1">
          <button
            type="button"
            className={`rounded px-3 py-2 text-sm ${
              mode === 'login' ? 'bg-[var(--panel-strong)] text-white' : 'text-[var(--muted)]'
            }`}
            onClick={() => setMode('login')}
          >
            Login
          </button>
          <button
            type="button"
            className={`rounded px-3 py-2 text-sm ${
              mode === 'register' ? 'bg-[var(--panel-strong)] text-white' : 'text-[var(--muted)]'
            }`}
            onClick={() => setMode('register')}
          >
            Register
          </button>
        </div>

        <form
          onSubmit={(event) => {
            void submit(event);
          }}
          className="space-y-3"
        >
          {mode === 'register' ? (
            <Input
              autoComplete="name"
              placeholder="Name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          ) : null}
          <Input
            autoComplete="email"
            placeholder="Email"
            type="email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
          />
          <Input
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            placeholder="Password"
            type="password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
          />
          <Button className="w-full" disabled={isSubmitting}>
            {mode === 'register' ? <KeyRound size={16} /> : <LogIn size={16} />}
            {mode === 'register' ? 'Create account' : 'Open dashboard'}
          </Button>
          {error ? <p className="text-sm text-[#ff9b85]">{error}</p> : null}
        </form>
      </section>
    </main>
  );
}

function readSession() {
  if (typeof window === 'undefined') {
    return null;
  }

  const raw = localStorage.getItem(storageKey);
  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw) as AuthSession;
  } catch {
    localStorage.removeItem(storageKey);
    return null;
  }
}
