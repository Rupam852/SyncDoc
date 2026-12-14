import {
  ArrowRight,
  Code2,
  FileDown,
  GitBranch,
  Lock,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Users,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { SyncDocLogo } from '@/components/SyncDocLogo';

interface LandingPageProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onNavigateAuth: (mode: 'login' | 'signup') => void;
}

const FEATURES = [
  {
    icon: <GitBranch className="h-5 w-5 text-primary" />,
    title: 'Structural AST Engine',
    description:
      'Every document is modeled as a validated Abstract Syntax Tree (headings, paragraphs, code, checklists, nested children) with Mongoose pre-save integrity hooks.',
  },
  {
    icon: <Zap className="h-5 w-5 text-primary" />,
    title: 'Yjs CRDT Synchronization',
    description:
      'Concurrent edits across multiple collaborators merge mathematically via Y.Array & Y.Text binary deltas over Socket.io—zero overwrites, zero data loss.',
  },
  {
    icon: <Lock className="h-5 w-5 text-primary" />,
    title: 'Live Presence & Block Locks',
    description:
      'See who is actively editing each block with real-time cursor offsets, color-coded collaborator pills, and soft operational block locks.',
  },
  {
    icon: <ShieldCheck className="h-5 w-5 text-primary" />,
    title: 'DOMPurify & PDF Export',
    description:
      'Strict server-side DOMPurify sanitization strips XSS payloads before persistence, delivering clean standalone HTML and PDF exports.',
  },
];

export function LandingPage({
  darkMode,
  onToggleDarkMode,
  onNavigateAuth,
}: LandingPageProps) {
  return (
    <div className="min-h-screen text-foreground flex flex-col scroll-smooth">
      {/* Floating Glass Material 3 Navbar */}
      <div className="sticky top-0 z-30 px-3 pt-3 sm:px-6">
        <header className="mx-auto flex h-14 max-w-6xl items-center justify-between rounded-2xl border border-border/80 glass-surface px-4 sm:px-5">
          <a href="#" className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl">
            <SyncDocLogo className="h-9 w-9" />
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight">SyncDoc</span>
              <span className="hidden sm:inline-block rounded-full border border-primary/20 bg-accent/80 px-2.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
                AST + CRDT
              </span>
            </div>
          </a>

          {/* Center Navigation Links */}
          <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
            <a
              href="#features"
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
            >
              Features
            </a>
            <a
              href="#preview"
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
            >
              Live CRDT
            </a>
            <a
              href="#team"
              className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
            >
              Team
            </a>
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={onToggleDarkMode}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-xl border border-transparent hover:border-border/70"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigateAuth('login')}
              className="h-9 rounded-xl bg-card/60 px-3.5 text-xs font-semibold"
            >
              Sign In
            </Button>
            <Button
              size="sm"
              onClick={() => onNavigateAuth('signup')}
              className="h-9 rounded-xl px-4 text-xs font-semibold shadow-xs"
            >
              Get Started
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </header>
      </div>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pt-16 pb-14 sm:px-6 lg:pt-24">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
            <div className="space-y-6 animate-fade-up">
              <Badge variant="default" className="px-3 py-1 text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Real-Time Collaborative Document Engine
              </Badge>

              <h1 className="text-4xl font-bold tracking-tight sm:text-5xl leading-[1.12]">
                Edit structured documents together{' '}
                <span className="text-primary">without sync conflicts.</span>
              </h1>

              <p className="text-base sm:text-lg text-muted-foreground leading-relaxed max-w-xl">
                SyncDoc replaces fragile plain-text merging with a hierarchical{' '}
                <strong className="font-semibold text-foreground">Abstract Syntax Tree</strong>{' '}
                and <strong className="font-semibold text-foreground">Yjs CRDTs</strong>. Type in a
                paragraph while teammates write code blocks below—with live presence, block locks,
                and XSS-safe HTML/PDF export.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Button
                  size="md"
                  className="h-11 px-6 text-sm"
                  onClick={() => onNavigateAuth('signup')}
                >
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="md"
                  className="h-11 px-6 text-sm"
                  onClick={() => onNavigateAuth('login')}
                >
                  Sign In to Workspace
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-primary" />
                  10-Client Verified CRDT
                </span>
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  DOMPurify Protected
                </span>
                <span className="flex items-center gap-1.5">
                  <FileDown className="h-3.5 w-3.5 text-primary" />
                  HTML & PDF Export
                </span>
              </div>
            </div>

            {/* Interactive-looking Preview Card */}
            <div
              id="preview"
              className="rounded-2xl border border-border glass-surface p-5 space-y-4 animate-fade-up"
              style={{ animationDelay: '100ms' }}
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">⚡</span>
                  <span className="text-sm font-semibold">SyncDoc Architecture Spec</span>
                </div>
                <div className="flex items-center -space-x-1.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-indigo-600 text-[10px] font-bold text-white">
                    RB
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-sky-500 text-[10px] font-bold text-white">
                    AD
                  </span>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-emerald-500 text-[10px] font-bold text-white">
                    SM
                  </span>
                </div>
              </div>

              {/* Block 1 Preview */}
              <div className="rounded-xl border border-primary/40 bg-primary/5 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-medium text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                    Rupam Bairagya · Paragraph
                  </span>
                  <Badge variant="success" className="text-[10px]">
                    CRDT synced
                  </Badge>
                </div>
                <p className="text-xs sm:text-sm text-foreground leading-relaxed">
                  Concurrent edits inside individual AST nodes merge deterministically via Yjs
                  vector clocks without disrupting sibling blocks.
                </p>
              </div>

              {/* Block 2 Preview */}
              <div className="rounded-xl border border-amber-500/50 bg-amber-500/5 p-3.5 space-y-2">
                <div className="flex items-center justify-between">
                  <Badge variant="warning" className="text-[10px]">
                    <Lock className="h-3 w-3" />
                    Anish Das is editing
                  </Badge>
                  <span className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                    <Code2 className="h-3 w-3" />
                    typescript
                  </span>
                </div>
                <pre className="rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200 overflow-x-auto">
                  {`Y.applyUpdate(room.ydoc, binaryDelta, socket.id);`}
                </pre>
              </div>
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="border-t border-border bg-muted/30 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Built for Real-Time Engineering Teams
              </h2>
              <p className="text-sm sm:text-base text-muted-foreground">
                Designed with modular AST schemas, WebSocket CRDT synchronization, and strict
                sanitization pipelines.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURES.map((f, idx) => (
                <div
                  key={f.title}
                  className="rounded-2xl border border-border glass-surface p-5 space-y-3 transition-all hover:border-primary/40 hover:-translate-y-0.5 animate-fade-up"
                  style={{ animationDelay: `${140 + idx * 60}ms` }}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent">
                    {f.icon}
                  </div>
                  <h3 className="text-sm font-semibold">{f.title}</h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">{f.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="team" className="border-t border-border bg-card py-6">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 text-xs text-muted-foreground">
          <span>
            SyncDoc · Infotact Solutions Internship Project
          </span>
          <span>
            Built by Rupam Bairagya, Anish Das, Subhankari Mondal & Mistu Naskar
          </span>
        </div>
      </footer>
    </div>
  );
}
