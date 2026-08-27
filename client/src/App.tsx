import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { BarChart3, ClipboardCheck, FileSearch, LayoutDashboard, Settings2, ShieldCheck } from "lucide-react";
import { Link, Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Overview from "./pages/Overview";
import Scan from "./pages/Scan";
import Dashboard from "./pages/Dashboard";

// Swiss Industrial Editorial: this shell keeps a navy structural rail, warm paper canvas,
// and saffron calibration cues visible across every officer workflow.
const navItems = [
  { label: "Overview", href: "/", icon: LayoutDashboard },
  { label: "New inspection", href: "/scan", icon: FileSearch },
  { label: "Repository", href: "/dashboard", icon: ClipboardCheck },
];

function AppShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const current = navItems.find((item) => item.href === location)?.label ?? "Overview";

  return (
    <div className="app-shell min-h-screen bg-background text-foreground">
      <aside className="sidebar fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col bg-ink px-5 py-6 text-white lg:flex">
        <div className="flex items-center gap-3 px-2">
          <div className="brand-mark-wrap">
            <div className="flex h-9 w-9 items-center justify-center bg-saffron text-ink"><ShieldCheck size={21} strokeWidth={2.4} /></div>
          </div>
          <div>
            <div className="font-ui text-[15px] font-bold tracking-[0.08em] text-white">LABELGUARD</div>
            <div className="font-ui mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">Inspector desk</div>
          </div>
        </div>

        <div className="mt-16 px-2 font-ui text-[10px] font-bold uppercase tracking-[0.18em] text-white/35">Workspace</div>
        <nav className="mt-3 flex flex-col gap-1.5" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location === item.href;
            return (
              <Link key={item.href} href={item.href} className={`nav-item ${active ? "nav-item-active" : ""}`}>
                <Icon size={17} strokeWidth={active ? 2.2 : 1.7} />
                <span>{item.label}</span>
                {active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-saffron" />}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-4">
          <div className="rounded-sm border border-white/10 bg-white/[0.04] p-4">
            <div className="flex items-center gap-2 font-ui text-[11px] font-bold uppercase tracking-[0.13em] text-white/55">
              <span className="status-dot status-dot-live" />
              System ready
            </div>
            <p className="mt-3 font-ui text-xs leading-relaxed text-white/55">Vision checks are configured for Legal Metrology declaration rules.</p>
            <div className="mt-4 flex items-center gap-2 font-ui text-[11px] text-white/35">
              <span className="h-px flex-1 bg-white/10" />
              v0.9.4 / demo
            </div>
          </div>
          <button className="flex w-full items-center gap-3 px-2 py-2 font-ui text-xs font-semibold text-white/45 transition hover:text-white">
            <Settings2 size={16} /> Workspace settings
          </button>
        </div>
      </aside>

      <main className="min-h-screen lg:pl-[248px]">
        <header className="topbar flex h-[78px] items-center justify-between border-b border-ink/10 bg-paper/90 px-5 backdrop-blur-md sm:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <div className="lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center bg-saffron text-ink"><ShieldCheck size={18} strokeWidth={2.4} /></div>
            </div>
            <span className="calibration-tick" />
            <span className="font-ui text-xs font-bold uppercase tracking-[0.18em] text-ink/45">{current}</span>
          </div>
          <div className="flex items-center gap-4 font-ui text-xs text-ink/50">
            <span className="hidden md:inline">27 Aug 2026 · New Delhi field office</span>
            <div className="flex items-center gap-2 border-l border-ink/10 pl-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-paper">RK</div>
              <span className="hidden font-semibold text-ink/70 sm:inline">R. Kumar</span>
            </div>
          </div>
        </header>
        <div className="min-h-[calc(100vh-78px)] px-5 py-8 sm:px-8 lg:px-12 lg:py-10">{children}</div>
      </main>
    </div>
  );
}
function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path="/" component={Overview} />
      <Route path="/scan" component={Scan} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <AppShell>
            <Router />
          </AppShell>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
