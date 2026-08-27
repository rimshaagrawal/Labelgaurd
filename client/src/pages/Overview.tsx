import { useMemo } from "react";
import { ArrowUpRight, Check, ChevronRight, Clock3, FileSearch, Loader2, ShieldAlert, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";

type StoredFinding = { label: string; value: string; state: "pass" | "fail" | "review"; rule: string };

function readFindings(value: unknown): StoredFinding[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is StoredFinding => {
    if (!entry || typeof entry !== "object") return false;
    const finding = entry as Partial<StoredFinding>;
    return typeof finding.label === "string" && (finding.state === "pass" || finding.state === "fail" || finding.state === "review");
  });
}

function displayDate(value: Date | string) {
  return new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function OutcomePill({ status }: { status: string }) {
  const compliant = status === "COMPLIANT";
  return <span className={`inline-flex items-center gap-1.5 px-2 py-1 font-ui text-[10px] font-extrabold tracking-[0.12em] ${compliant ? "bg-sage text-sage-ink" : "bg-brick-soft text-brick"}`}><span className={`h-1.5 w-1.5 rounded-full ${compliant ? "bg-[#689a73]" : "bg-brick"}`} />{compliant ? "PASS" : "REVIEW"}</span>;
}

export default function Overview() {
  const listInput = useMemo(() => ({ limit: 100 }), []);
  const inspectionQuery = trpc.inspections.list.useQuery(listInput);
  const records = inspectionQuery.data ?? [];
  const recentRecords = records.slice(0, 3);
  const total = records.length;
  const compliant = records.filter(({ inspection }) => inspection.status === "COMPLIANT").length;
  const flagged = total - compliant;
  const passRate = total ? Math.round((compliant / total) * 100) : 0;

  return (
    <div className="max-w-[1320px]">
      <section className="relative overflow-hidden border-b border-ink/10 pb-10">
        <div className="relative z-10 max-w-3xl fade-up"><div className="eyebrow">Officer workspace · 01</div><h1 className="font-display mt-5 text-5xl leading-[.98] tracking-[-.04em] text-ink sm:text-6xl">See what the label declares—and what it leaves out.</h1><p className="font-ui mt-6 max-w-xl text-[15px] leading-7 text-ink-soft">LabelGuard turns a package photograph into a structured declaration check and saves its evidence record to your officer workspace.</p><div className="mt-8 flex flex-wrap items-center gap-3"><Link href="/scan" className="button-saffron"><FileSearch size={16} /> Run a new inspection <ArrowUpRight size={15} /></Link><Link href="/dashboard" className="button-ghost">Open repository <ChevronRight size={15} /></Link></div></div>
        <div className="pointer-events-none absolute -right-16 -top-14 hidden h-72 w-[490px] overflow-hidden opacity-75 lg:block"><div className="calibration-field h-full w-full" /><div className="absolute right-20 top-16 h-36 w-36 rounded-full border border-saffron/55" /><div className="absolute right-[148px] top-[102px] h-24 w-px bg-saffron/55" /><div className="absolute right-[102px] top-[148px] h-px w-24 bg-saffron/55" /></div>
      </section>

      <section className="grid gap-4 py-8 sm:grid-cols-3"><div className="panel panel-hover p-5 fade-up fade-up-delay-1"><div className="flex items-center justify-between"><span className="label-caps">Saved inspections</span><Clock3 size={16} className="text-ink/35" /></div><div className="mt-6 flex items-end justify-between"><span className="metric-number text-ink">{total}</span><span className="mb-1 font-ui text-xs font-bold text-ink/45">Latest records</span></div></div><div className="panel panel-hover p-5 fade-up fade-up-delay-2"><div className="flex items-center justify-between"><span className="label-caps">Pass rate</span><Check size={17} className="text-sage-ink" /></div><div className="mt-6 flex items-end justify-between"><span className="metric-number text-ink">{passRate}<span className="text-2xl">%</span></span><span className="mb-1 font-ui text-xs font-bold text-ink/45">{compliant} cleared</span></div></div><div className="panel panel-hover p-5 fade-up fade-up-delay-3"><div className="flex items-center justify-between"><span className="label-caps">Needs review</span><ShieldAlert size={17} className="text-brick" /></div><div className="mt-6 flex items-end justify-between"><span className="metric-number text-brick">{String(flagged).padStart(2, "0")}</span><span className="mb-1 font-ui text-xs font-bold text-brick">Saved findings</span></div></div></section>

      <section className="grid gap-6 xl:grid-cols-[1.45fr_.85fr]"><div className="panel fade-up p-6 sm:p-8"><div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink/10 pb-5"><div><div className="eyebrow">Live repository</div><h2 className="font-display mt-3 text-3xl tracking-[-.025em]">Recent inspections</h2></div><Link href="/dashboard" className="font-ui text-xs font-extrabold text-ink/55 underline decoration-saffron decoration-2 underline-offset-4 hover:text-ink">View all records</Link></div>{inspectionQuery.isLoading ? <div className="flex h-60 items-center justify-center font-ui text-sm font-bold text-ink/45"><Loader2 size={18} className="mr-3 animate-spin text-saffron" /> Loading records</div> : inspectionQuery.error ? <div className="py-12 font-ui text-sm leading-6 text-ink/50">Your repository could not be loaded. {inspectionQuery.error.message}</div> : recentRecords.length ? <div className="divide-y divide-ink/10">{recentRecords.map(({ inspection, product }) => { const issue = readFindings(inspection.violations).find((finding) => finding.state !== "pass"); return <div key={inspection.id} className="group flex flex-wrap items-center justify-between gap-4 py-5"><div className="flex min-w-0 items-center gap-4"><div className={`flex h-10 w-10 shrink-0 items-center justify-center ${inspection.status === "COMPLIANT" ? "bg-sage" : "bg-brick-soft"}`}>{inspection.status === "COMPLIANT" ? <Check size={18} className="text-sage-ink" /> : <ShieldAlert size={18} className="text-brick" />}</div><div className="min-w-0"><div className="font-ui text-sm font-extrabold text-ink">{product.brandName}</div><div className="mt-1 truncate font-ui text-xs text-ink/50">{product.productName} · {inspection.inspectionCode}</div></div></div><div className="flex items-center gap-5"><div className="hidden text-right sm:block"><div className="font-ui text-xs font-semibold text-ink/60">{issue?.label ?? "All declarations found"}</div><div className="mt-1 font-ui text-[11px] text-ink/35">{displayDate(inspection.createdAt)}</div></div><OutcomePill status={inspection.status} /><ChevronRight size={15} className="text-ink/25 transition group-hover:translate-x-1 group-hover:text-ink/60" /></div></div>; })}</div> : <div className="py-14 text-center"><div className="font-display text-3xl text-ink">No records yet.</div><p className="font-ui mt-3 text-sm text-ink/50">Save your first package inspection to start the evidence ledger.</p></div>}</div><div className="relative overflow-hidden bg-ink p-7 text-paper fade-up fade-up-delay-2 sm:p-8"><div className="relative z-10"><div className="flex items-center gap-2 font-ui text-[10px] font-extrabold uppercase tracking-[.18em] text-saffron"><Sparkles size={14} /> Persistent evidence</div><h2 className="font-display mt-12 text-4xl leading-[1.02] tracking-[-.03em]">A record for every declaration that matters.</h2><p className="font-ui mt-5 text-sm leading-6 text-white/55">Evidence image references, extracted declarations, findings, outcome, and review timestamps remain accessible in your workspace.</p><div className="mt-10 space-y-3 font-ui text-xs font-semibold text-white/70"><div className="flex items-center gap-3"><span className="h-1.5 w-1.5 rounded-full bg-saffron" /> Evidence image metadata</div><div className="flex items-center gap-3"><span className="h-1.5 w-1.5 rounded-full bg-saffron" /> Structured declarations</div><div className="flex items-center gap-3"><span className="h-1.5 w-1.5 rounded-full bg-saffron" /> Reviewable findings</div></div></div><div className="absolute bottom-0 right-0 h-56 w-64 opacity-45"><div className="evidence-grid h-full w-full" /><div className="absolute bottom-10 right-10 h-24 w-16 border-2 border-saffron/60" /><div className="absolute bottom-16 right-20 h-8 w-8 rounded-full border border-white/40" /></div><div className="absolute right-7 top-7 h-2 w-2 rounded-full bg-saffron" /></div></section>
    </div>
  );
}
