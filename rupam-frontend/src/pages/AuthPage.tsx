import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, Moon, Sun } from 'lucide-react';
import { CollaboratorIdentity } from '@/types/ast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SyncDocLogo } from '@/components/SyncDocLogo';
import { cn } from '@/lib/utils';

const API_BASE = import.meta.env.VITE_API_URL || '';
const ENV_GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

const COLOR_SWATCHES = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
];

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: {
            client_id: string;
            callback: (res: { credential?: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            options: Record<string, unknown>
          ) => void;
          prompt: () => void;
        };
      };
    };
  }
}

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
  const [showPassword, setShowPassword] = useState(false);
  const [color, setColor] = useState(COLOR_SWATCHES[0]);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleClientId, setGoogleClientId] = useState(ENV_GOOGLE_CLIENT_ID);
  const [error, setError] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  // Fetch Google OAuth config from backend if not set in Vite env
  useEffect(() => {
    if (ENV_GOOGLE_CLIENT_ID) return;
    fetch(`${API_BASE}/api/auth/google/config`)
      .then((r) => r.json())
      .then((data: { enabled?: boolean; clientId?: string }) => {
        if (data.enabled && data.clientId) {
          setGoogleClientId(data.clientId);
        }
      })
      .catch(() => {});
  }, []);

  // Initialize Google Identity Services button when clientId is available
  useEffect(() => {
    if (!googleClientId || !window.google?.accounts?.id || !googleBtnRef.current) return;

    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: async (response: { credential?: string }) => {
        if (!response.credential) return;
        setError(null);
        setGoogleLoading(true);
        try {
          const res = await fetch(`${API_BASE}/api/auth/google`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential: response.credential }),
          });
          const data = (await res.json()) as {
            token?: string;
            user?: CollaboratorIdentity;
            message?: string;
          };
          if (!res.ok || !data.token || !data.user) {
            setError(data.message || 'Google authentication failed.');
            return;
          }
          onAuthSuccess(data.user, data.token);
        } catch {
          setError('Unable to reach SyncDoc server for Google sign-in.');
        } finally {
          setGoogleLoading(false);
        }
      },
    });

    googleBtnRef.current.innerHTML = '';
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: darkMode ? 'filled_black' : 'outline',
      size: 'large',
      width: '360',
      text: mode === 'signup' ? 'signup_with' : 'signin_with',
      shape: 'rectangular',
    });
  }, [googleClientId, darkMode, mode, onAuthSuccess]);

  const handleFallbackGoogleClick = () => {
    if (!googleClientId) {
      setError(
        'Google Sign-In is ready in code, but GOOGLE_CLIENT_ID is not set yet in anish-backend/.env. Add your Google OAuth Client ID to enable live Google login.'
      );
      return;
    }
    window.google?.accounts?.id?.prompt();
  };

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
    <div className="min-h-screen text-foreground flex flex-col">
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
        <div className="w-full max-w-md rounded-2xl border border-border glass-surface p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-2">
            <SyncDocLogo className="mx-auto h-11 w-11" />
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

          {/* Google Sign-In / Sign-Up */}
          <div className="space-y-2">
            {googleClientId ? (
              <div className="flex justify-center">
                <div ref={googleBtnRef} className="w-full flex justify-center" />
              </div>
            ) : (
              <Button
                type="button"
                variant="outline"
                className="w-full h-10 bg-card hover:bg-muted font-medium"
                disabled={googleLoading}
                onClick={handleFallbackGoogleClick}
              >
                {googleLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                {mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}
              </Button>
            )}

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-border" />
              <span className="mx-3 shrink text-[11px] uppercase tracking-wider text-muted-foreground">
                or with email
              </span>
              <div className="flex-grow border-t border-border" />
            </div>
          </div>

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
              <div className="relative">
                <Input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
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
