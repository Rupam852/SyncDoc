import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  User as UserIcon,
} from 'lucide-react';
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

function getPasswordStrength(pw: string): {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  barClass: string;
  textClass: string;
} {
  if (!pw) {
    return { score: 0, label: 'Use 6+ characters', barClass: 'bg-muted', textClass: 'text-muted-foreground' };
  }
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw)) score += 1;
  else if (/\d/.test(pw) && /[a-zA-Z]/.test(pw)) score += 0.5;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  const level = Math.min(4, Math.max(1, Math.round(score))) as 1 | 2 | 3 | 4;
  if (level === 1) {
    return { score: 1, label: 'Weak', barClass: 'bg-destructive', textClass: 'text-destructive' };
  }
  if (level === 2) {
    return { score: 2, label: 'Fair', barClass: 'bg-amber-500', textClass: 'text-amber-500' };
  }
  if (level === 3) {
    return { score: 3, label: 'Good', barClass: 'bg-sky-500', textClass: 'text-sky-500' };
  }
  return { score: 4, label: 'Strong', barClass: 'bg-emerald-500', textClass: 'text-emerald-500' };
}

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
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);
  const [forgotMethod, setForgotMethod] = useState<'otp' | 'current'>('otp');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [color, setColor] = useState(COLOR_SWATCHES[0]);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleClientId, setGoogleClientId] = useState(() => {
    if (ENV_GOOGLE_CLIENT_ID) return ENV_GOOGLE_CLIENT_ID;
    try {
      return sessionStorage.getItem('syncdoc_google_client_id') || '';
    } catch {
      return '';
    }
  });
  const [googleConfigReady, setGoogleConfigReady] = useState(Boolean(googleClientId));
  const [googleIframeReady, setGoogleIframeReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const onAuthSuccessRef = useRef(onAuthSuccess);
  onAuthSuccessRef.current = onAuthSuccess;

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Fetch Google OAuth config from backend if not set in Vite env
  useEffect(() => {
    if (ENV_GOOGLE_CLIENT_ID) {
      setGoogleConfigReady(true);
      return;
    }
    fetch(`${API_BASE}/api/auth/google/config`)
      .then((r) => r.json())
      .then((data: { enabled?: boolean; clientId?: string }) => {
        if (data.enabled && data.clientId) {
          setGoogleClientId(data.clientId);
          try {
            sessionStorage.setItem('syncdoc_google_client_id', data.clientId);
          } catch {}
        }
      })
      .catch(() => {})
      .finally(() => setGoogleConfigReady(true));
  }, []);

  // Initialize Google Identity Services button once per mount (no flicker on open or mode switch)
  const showGoogleBtn = mode !== 'forgot' && !otpSent;
  useEffect(() => {
    if (!showGoogleBtn || !googleClientId) return;

    let cancelled = false;
    let retryTimer: number | null = null;

    const initAndRender = () => {
      if (cancelled) return;
      const el = googleBtnRef.current;
      if (!el || !window.google?.accounts?.id) {
        retryTimer = window.setTimeout(initAndRender, 80);
        return;
      }

      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: { credential?: string }) => {
          if (!response.credential) return;
          setError(null);
          setSuccessMsg(null);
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
            onAuthSuccessRef.current(data.user, data.token);
          } catch {
            setError('Unable to reach SyncDoc server for Google sign-in.');
          } finally {
            setGoogleLoading(false);
          }
        },
      });

      const containerWidth = el.parentElement?.clientWidth || 360;
      const btnWidth = Math.min(400, Math.max(240, Math.floor(containerWidth)));
      el.innerHTML = '';
      window.google.accounts.id.renderButton(el, {
        theme: 'outline',
        size: 'large',
        width: String(btnWidth),
        text: 'continue_with',
      });
      setGoogleIframeReady(true);
    };

    initAndRender();
    const onResize = () => {
      const el = googleBtnRef.current;
      if (!el || !window.google?.accounts?.id) return;
      const containerWidth = el.parentElement?.clientWidth || 360;
      const btnWidth = Math.min(400, Math.max(240, Math.floor(containerWidth)));
      el.innerHTML = '';
      window.google.accounts.id.renderButton(el, {
        theme: 'outline',
        size: 'large',
        width: String(btnWidth),
        text: 'continue_with',
      });
    };
    window.addEventListener('resize', onResize);
    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      window.removeEventListener('resize', onResize);
    };
  }, [googleClientId, showGoogleBtn]);

  const handleFallbackGoogleClick = () => {
    if (!googleClientId) {
      setError(
        'Google Sign-In is ready in code, but GOOGLE_CLIENT_ID is not set yet in anish-backend/.env.'
      );
      return;
    }
    window.google?.accounts?.id?.prompt();
  };

  const switchMode = (nextMode: 'login' | 'signup' | 'forgot') => {
    setMode(nextMode);
    setOtpSent(false);
    setOtp('');
    setResendCooldown(0);
    setError(null);
    if (nextMode !== 'login') setSuccessMsg(null);
  };

  const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs = 20000) => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || loading) return;
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const endpoint =
        mode === 'signup' ? '/api/auth/register/send-otp' : '/api/auth/forgot-password/send-otp';
      const body = mode === 'signup' ? { name, email, password } : { email };
      const res = await fetchWithTimeout(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { message?: string };
      if (!res.ok) {
        setError(data.message || 'Failed to resend verification code.');
        return;
      }
      setSuccessMsg(data.message || 'A new 6-digit verification code was sent to your email.');
      setResendCooldown(30);
    } catch {
      setError('Unable to reach SyncDoc server.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    // Sign Up (Step 1: Send OTP, Step 2: Verify OTP & Create Account)
    if (mode === 'signup') {
      if (!otpSent) {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          return;
        }
        setLoading(true);
        try {
          const res = await fetchWithTimeout(`${API_BASE}/api/auth/register/send-otp`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password }),
          });
          const data = (await res.json()) as { message?: string };
          if (!res.ok) {
            setError(data.message || 'Unable to send verification code.');
            return;
          }
          setOtpSent(true);
          setResendCooldown(30);
          setSuccessMsg(data.message || `6-digit verification code sent to ${email}`);
        } catch {
          setError('Unable to reach SyncDoc server. Make sure the backend is running.');
        } finally {
          setLoading(false);
        }
        return;
      }

      if (otp.trim().length !== 6) {
        setError('Please enter the 6-digit verification code sent to your email.');
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/api/auth/register/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, password, color, otp: otp.trim() }),
        });
        const data = (await res.json()) as {
          token?: string;
          user?: CollaboratorIdentity;
          message?: string;
        };
        if (!res.ok || !data.token || !data.user) {
          setError(data.message || 'OTP verification failed.');
          return;
        }
        onAuthSuccess(data.user, data.token);
      } catch {
        setError('Unable to reach SyncDoc server.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Forgot / Reset Password
    if (mode === 'forgot') {
      if (forgotMethod === 'otp') {
        if (!otpSent) {
          setLoading(true);
          try {
            const res = await fetchWithTimeout(`${API_BASE}/api/auth/forgot-password/send-otp`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email }),
            });
            const data = (await res.json()) as { message?: string };
            if (!res.ok) {
              setError(data.message || 'Unable to send reset code.');
              return;
            }
            setOtpSent(true);
            setResendCooldown(30);
            setSuccessMsg(data.message || `Password reset code sent to ${email}`);
          } catch {
            setError('Unable to reach SyncDoc server.');
          } finally {
            setLoading(false);
          }
          return;
        }

        if (otp.trim().length !== 6) {
          setError('Please enter the 6-digit verification code.');
          return;
        }
        if (newPassword.length < 6) {
          setError('New password must be at least 6 characters.');
          return;
        }
        if (newPassword !== confirmPassword) {
          setError('New password and confirm password do not match.');
          return;
        }
        setLoading(true);
        try {
          const res = await fetch(`${API_BASE}/api/auth/forgot-password/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, otp: otp.trim(), newPassword }),
          });
          const data = (await res.json()) as { message?: string };
          if (!res.ok) {
            setError(data.message || 'Unable to reset password.');
            return;
          }
          setOtpSent(false);
          setOtp('');
          setPassword('');
          setNewPassword('');
          setConfirmPassword('');
          setSuccessMsg(data.message || 'Password reset! Sign in with your new password.');
          setMode('login');
        } catch {
          setError('Unable to reach SyncDoc server.');
        } finally {
          setLoading(false);
        }
        return;
      }

      // Current password method
      if (newPassword.length < 6) {
        setError('New password must be at least 6 characters.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setError('New password and confirm password do not match.');
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/api/auth/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            currentPassword: password,
            newPassword,
          }),
        });
        const data = (await res.json()) as { message?: string };
        if (!res.ok) {
          setError(data.message || 'Unable to update password.');
          return;
        }
        setPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setSuccessMsg(data.message || 'Password updated! Sign in with your new password.');
        setMode('login');
      } catch {
        setError('Unable to reach SyncDoc server.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Standard Login
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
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
    <div className="relative min-h-screen overflow-hidden text-foreground flex flex-col">
      {/* Subtle Ambient Material 3 Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/3 -z-10 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/15 blur-3xl"
      />

      {/* Top Bar */}
      <header className="flex h-16 items-center justify-between px-4 sm:px-8">
        <Button variant="ghost" size="sm" onClick={onBackHome} className="rounded-xl">
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onToggleDarkMode}
          aria-label="Toggle theme"
          className="rounded-xl"
        >
          {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
      </header>

      {/* Auth Card */}
      <main className="flex flex-1 items-start justify-center px-4 pt-3 pb-10 sm:pt-10">
        <div className="w-full max-w-md rounded-3xl border border-border/80 bg-card/95 p-5 sm:p-8 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="group inline-flex items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 p-2.5 shadow-xs">
              <SyncDocLogo animated className="h-9 w-9" />
            </div>
            <h1 className="text-xl font-bold tracking-tight">
              {mode === 'login'
                ? 'Welcome back to SyncDoc'
                : mode === 'signup'
                ? otpSent
                  ? 'Verify your email'
                  : 'Create your SyncDoc account'
                : 'Reset your password'}
            </h1>
            <p className="text-xs text-muted-foreground">
              {mode === 'login'
                ? 'Sign in to access your collaborative AST documents.'
                : mode === 'signup'
                ? otpSent
                  ? `Enter the 6-digit code sent to ${email}`
                  : 'Verify your email via OTP to prevent fake accounts.'
                : forgotMethod === 'otp'
                ? otpSent
                  ? `Enter the 6-digit reset code sent to ${email}`
                  : 'Receive a 6-digit OTP on your registered email.'
                : 'Verify your current password to set a new password.'}
            </p>
          </div>

          {/* Mode Switcher */}
          {mode !== 'forgot' ? (
            <div className="grid grid-cols-2 rounded-2xl border border-border/70 bg-muted/70 p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={cn(
                  'rounded-xl py-2 text-xs font-semibold transition-all cursor-pointer',
                  mode === 'login'
                    ? 'bg-card text-foreground shadow-sm border border-border/60'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={cn(
                  'rounded-xl py-2 text-xs font-semibold transition-all cursor-pointer',
                  mode === 'signup'
                    ? 'bg-card text-foreground shadow-sm border border-border/60'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Sign Up
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-2xl border border-primary/25 bg-primary/10 px-3.5 py-2 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-primary">
                  <ShieldCheck className="h-4 w-4" />
                  Password Recovery
                </span>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-medium text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
              <div className="grid grid-cols-2 rounded-xl border border-border/70 bg-muted/60 p-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setForgotMethod('otp');
                    setOtpSent(false);
                    setError(null);
                  }}
                  className={cn(
                    'rounded-lg py-1.5 font-semibold transition-all cursor-pointer',
                    forgotMethod === 'otp'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Via Email OTP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForgotMethod('current');
                    setOtpSent(false);
                    setError(null);
                  }}
                  className={cn(
                    'rounded-lg py-1.5 font-semibold transition-all cursor-pointer',
                    forgotMethod === 'current'
                      ? 'bg-card text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  Via Current Password
                </button>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-600 dark:text-emerald-400"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Google Sign-In / Sign-Up (hidden in Forgot Password or OTP verification step) */}
          {mode !== 'forgot' && !otpSent && (
            <div className="space-y-2.5">
              {/* Native zero-flicker Google button with invisible official GSI iframe overlay */}
              <div className="relative h-10 w-full">
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    'w-full h-10 rounded-xl bg-card/80 hover:bg-muted font-medium',
                    googleClientId && 'pointer-events-none'
                  )}
                  disabled={googleLoading}
                  onClick={handleFallbackGoogleClick}
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                  <span>{mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'}</span>
                </Button>
                {googleClientId && (
                  <div
                    ref={googleBtnRef}
                    aria-label="Continue with Google"
                    className="absolute inset-0 z-10 flex items-center justify-center overflow-hidden rounded-xl opacity-[0.001]"
                  />
                )}
              </div>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-border/70" />
                <span className="mx-3 shrink text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  or with email
                </span>
                <div className="flex-grow border-t border-border/70" />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Step 1 fields for Sign Up (locked when OTP sent) */}
            {mode === 'signup' && !otpSent && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="text-xs font-medium text-foreground">
                  Full Name
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    autoComplete="name"
                    className="pl-9 rounded-xl"
                  />
                </div>
              </div>
            )}

            {!otpSent && (
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="text-xs font-medium text-foreground">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className="pl-9 rounded-xl"
                  />
                </div>
              </div>
            )}

            {(mode === 'login' ||
              (mode === 'signup' && !otpSent) ||
              (mode === 'forgot' && forgotMethod === 'current')) && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-password" className="text-xs font-medium text-foreground">
                    {mode === 'forgot' ? 'Current Password' : 'Password'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'forgot' ? 'Enter your current password' : 'Minimum 6 characters'
                    }
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className="pl-9 pr-10 rounded-xl"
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

                {/* Segmented Password Strength Indicator (Sign Up) */}
                {mode === 'signup' && !otpSent && (() => {
                  const strength = getPasswordStrength(password);
                  return (
                    <div className="space-y-1.5 pt-1">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((step) => (
                          <span
                            key={step}
                            className={cn(
                              'h-1.5 rounded-full transition-colors duration-200',
                              strength.score >= step ? strength.barClass : 'bg-muted/80'
                            )}
                          />
                        ))}
                      </div>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-muted-foreground">
                          Mix letters, numbers &amp; symbols
                        </span>
                        <span className={cn('font-semibold', strength.textClass)}>
                          {strength.label}
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}

            {/* OTP Verification Input (used in Sign Up Step 2 & Forgot Password Step 2) */}
            {otpSent && (mode === 'signup' || (mode === 'forgot' && forgotMethod === 'otp')) && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="auth-otp" className="text-xs font-medium text-foreground">
                    6-Digit Verification Code
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtp('');
                      setError(null);
                      setSuccessMsg(null);
                    }}
                    className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                  >
                    Change email
                  </button>
                </div>
                <Input
                  id="auth-otp"
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="h-12 rounded-xl text-center font-mono text-xl font-bold tracking-[0.5em]"
                />
                <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                  Please also check your <strong>Spam / Junk</strong> folder if you don&apos;t see the code in your Inbox.
                </p>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Expires in 10 minutes</span>
                  <button
                    type="button"
                    disabled={resendCooldown > 0 || loading}
                    onClick={handleResendOtp}
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                  </button>
                </div>
              </div>
            )}

            {/* New Password Fields (for Forgot Password OTP Step 2 or Current Password mode) */}
            {mode === 'forgot' && (forgotMethod === 'current' || otpSent) && (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="auth-new-password" className="text-xs font-medium text-foreground">
                    New Password
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="auth-new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      autoComplete="new-password"
                      className="pl-9 pr-10 rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((prev) => !prev)}
                      aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="auth-confirm-password"
                    className="text-xs font-medium text-foreground"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      autoComplete="new-password"
                      className="pl-9 pr-10 rounded-xl"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              </>
            )}

            {mode === 'signup' && !otpSent && (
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

            <Button
              type="submit"
              className="w-full h-10 rounded-xl font-semibold shadow-sm"
              disabled={loading}
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === 'login'
                ? 'Sign In to SyncDoc'
                : mode === 'signup'
                ? otpSent
                  ? 'Verify & Create Account'
                  : 'Send Verification OTP'
                : forgotMethod === 'otp'
                ? otpSent
                  ? 'Verify OTP & Reset Password'
                  : 'Send Reset OTP'
                : 'Update Password'}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
}
