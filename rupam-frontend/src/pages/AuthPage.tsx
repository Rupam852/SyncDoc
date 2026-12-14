import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Loader2, Moon, Sun } from 'lucide-react';
import { CollaboratorIdentity } from '@/types/ast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

const API_BASE = import.meta.env.VITE_API_URL || '';

const COLOR_SWATCHES = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
];

interface AuthPageProps {
  initialMode: 'login' | 'signup';
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onBackHome: () => void;
  onAuthSuccess: (user: CollaboratorIdentity, token: string) => void;
}

export function AuthPage({
  initialMode,
  darkMode,
  onToggleDarkMode,
  onBackHome,
  onAuthSuccess,
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [color, setColor] = useState(COLOR_SWATCHES[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = mode === 'signup' ? '/api/auth/register' : '/api/auth/login';
      const body =
        mode === 'signup' ? { name, email, password, color } : { email, password };

      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = (await res.json()) as {
        token?: string;
        user?: CollaboratorIdentity;
        message?: string;
      };

      if (!res.ok || !data.token || !data.user) {
        setError(data.message || 'Authentication failed. Please check your details.');
        return;
      }

      onAuthSuccess(data.user, data.token);
    } catch {
      setError('Unable to reach SyncDoc server. Make sure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Top Bar */}
      <header className="flex h-16 items-center justify-between px-4 sm:px-8">
        <Button variant="ghost" size="sm" onClick={onBackHome}>
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleDarkMode}
          aria-label="Toggle theme"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </header>

      {/* Auth Card */}
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold text-base shadow-xs">
              SD
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              {mode === 'login' ? 'Welcome back to SyncDoc' : 'Create your SyncDoc account'}
            </h1>
            <p className="text-xs text-muted-foreground">
              {mode === 'login'
                ? 'Sign in to access your collaborative AST documents.'
                : 'Join your team and collaborate in real time with Yjs CRDTs.'}
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="grid grid-cols-2 rounded-xl bg-muted p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={cn(
                'rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                mode === 'login'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={cn(
                'rounded-lg py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                mode === 'signup'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="text-xs font-medium text-foreground">
                  Full Name
                </label>
                <Input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rupam Bairagya"
                  autoComplete="name"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="text-xs font-medium text-foreground">
                Email Address
              </label>
              <Input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="text-xs font-medium text-foreground">
                Password
              </label>
              <Input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              />
            </div>

            {mode === 'signup' && (
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-foreground">
                  Collaborator Presence Color
                </span>
                <div className="flex items-center gap-2 pt-1">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setColor(swatch)}
                      aria-label={`Select color ${swatch}`}
                      className={cn(
                        'h-7 w-7 rounded-full transition-transform cursor-pointer',
                        color === swatch
                          ? 'ring-2 ring-ring ring-offset-2 ring-offset-card scale-110'
                          : 'opacity-80 hover:opacity-100'
                      )}
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </div>
              </div>
            )}

            <Button type="submit" className="w-full h-10" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'login' ? 'Sign In to SyncDoc' : 'Create Account'}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
