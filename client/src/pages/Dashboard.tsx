import { useMemo, useState } from "react";
import { ArrowDownUp, CalendarDays, ChevronDown, Download, Filter, Loader2, Search, ShieldAlert, SlidersHorizontal } from "lucide-react";
import { Link } from "wouter";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { trpc } from "@/lib/trpc";

type StoredFinding = { label: string; value: string; state: "pass" | "fail" | "review"; rule: string };

function readFindings(value: unknown): StoredFinding[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is StoredFinding => {
    if (!entry || typeof entry !== "object") return false;
    const finding = entry as Partial<StoredFinding>;
    return typeof finding.label === "string" && typeof finding.value === "string" && (finding.state === "pass" || finding.state === "fail" || finding.state === "review");
  });
}

function declaration(value: unknown, label: string) {
  if (!value || typeof value !== "object") return "Not detected";
  const entry = (value as Record<string, unknown>)[label];
  return typeof entry === "string" && entry ? entry : "Not detected";
}

function displayDate(value: Date | string) {
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export default function Dashboard() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("ALL");
  const listInput = useMemo(() => ({ limit: 100 }), []);
  const inspectionQuery = trpc.inspections.list.useQuery(listInput);
  const records = inspectionQuery.data ?? [];

  const metrics = useMemo(() => {
    const compliant = records.filter(({ inspection }) => inspection.status === "COMPLIANT").length;
    const review = records.length - compliant;
    const violationCounts = new Map<string, number>();
    records.forEach(({ inspection }) => readFindings(inspection.violations).filter((finding) => finding.state !== "pass").forEach((finding) => {
      violationCounts.set(finding.label, (violationCounts.get(finding.label) ?? 0) + 1);
    }));
    const top = Array.from(violationCounts.entries()).sort((a, b) => b[1] - a[1])[0];
    const trend = [...records].reverse().map(({ inspection }) => ({
      week: new Date(inspection.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      pass: inspection.status === "COMPLIANT" ? 1 : 0,
      review: inspection.status === "COMPLIANT" ? 0 : 1,
    }));
    return { compliant, review, top, trend };
  }, [records]);

  const filtered = useMemo(() => records.filter(({ inspection, product }) => {
    const matchesQuery = `${product.brandName} ${product.productName} ${inspection.inspectionCode}`.toLowerCase().includes(query.toLowerCase());
    const matchesStatus = status === "ALL" || inspection.status === status;
    return matchesQuery && matchesStatus;
  }), [query, records, status]);

  const passRate = records.length ? Math.round((metrics.compliant / records.length) * 100) : 0;
  const metricCards = [
    { label: "Total inspections", value: String(records.length), note: records.length ? "Saved in your workspace" : "Awaiting first saved record", tone: "text-ink" },
    { label: "Compliant", value: String(metrics.compliant), note: `${passRate}% pass rate`, tone: "text-sage-ink" },
    { label: "Needs review", value: String(metrics.review), note: records.length ? `${Math.round((metrics.review / records.length) * 100)}% flagged` : "No records to review", tone: "text-brick" },
    { label: "Top violation", value: metrics.top ? metrics.top[0] : "—", note: metrics.top ? `${metrics.top[1]} occurrence${metrics.top[1] === 1 ? "" : "s"}` : "No findings yet", tone: "text-[#a27533]" },
  ];

  return (
    <div className="max-w-[1320px]">
      <div className="flex flex-wrap items-end justify-between gap-5 fade-up"><div><div className="eyebrow">Enforcement repository · 03</div><h1 className="font-display mt-4 text-5xl tracking-[-.04em] text-ink">Inspection intelligence.</h1><p className="font-ui mt-4 max-w-2xl text-sm leading-6 text-ink-soft">A searchable record of saved declaration checks, with evidence and outcomes retained per officer workspace.</p></div><Link href="/scan" className="button-saffron"><ShieldAlert size={15} /> New inspection</Link></div>

      {inspectionQuery.isLoading ? <div className="mt-9 flex min-h-72 items-center justify-center panel"><div className="flex items-center gap-3 font-ui text-sm font-bold text-ink/55"><Loader2 size={18} className="animate-spin text-saffron" /> Loading saved inspections</div></div> : inspectionQuery.error ? <div className="panel mt-9 p-8"><div className="font-display text-3xl text-ink">Repository unavailable.</div><p className="font-ui mt-3 max-w-xl text-sm leading-6 text-ink/55">{inspectionQuery.error.message} Please sign in again or retry the connection.</p></div> : <>
        <section className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metricCards.map((metric, index) => <div key={metric.label} className={`panel p-5 fade-up fade-up-delay-${Math.min(index + 1, 3)}`}><div className="label-caps">{metric.label}</div><div className={`metric-number mt-6 ${metric.tone} ${metric.value.length > 10 ? "text-4xl" : ""}`}>{metric.value}</div><div className="font-ui mt-3 text-xs font-semibold text-ink/45">{metric.note}</div></div>)}
        </section>

        <section className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_.7fr]">
          <div className="panel p-6 sm:p-8"><div className="flex flex-wrap items-start justify-between gap-4"><div><div className="eyebrow">Saved trend · latest records</div><h2 className="font-display mt-3 text-3xl tracking-[-.025em]">Compliance movement</h2></div><div className="flex gap-4 font-ui text-[10px] font-bold uppercase tracking-[.13em] text-ink/45"><span className="flex items-center gap-2"><span className="h-2 w-2 bg-ink" /> Passed</span><span className="flex items-center gap-2"><span className="h-2 w-2 bg-saffron" /> Review</span></div></div>{metrics.trend.length ? <div className="mt-7 h-[240px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={metrics.trend} barGap={5} margin={{ top: 10, right: 5, left: -22, bottom: 0 }}><CartesianGrid vertical={false} stroke="rgba(23,45,59,.09)" /><XAxis dataKey="week" tickLine={false} axisLine={false} tick={{ fill: "#6f7b79", fontFamily: "Manrope", fontSize: 10 }} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#6f7b79", fontFamily: "Manrope", fontSize: 10 }} /><Tooltip cursor={{ fill: "rgba(23,45,59,.04)" }} contentStyle={{ border: "1px solid rgba(23,45,59,.12)", borderRadius: "0", background: "#f7f5ef", fontFamily: "Manrope", fontSize: 11 }} /><Bar dataKey="pass" fill="#172d3b" radius={[2, 2, 0, 0]} /><Bar dataKey="review" fill="#e5a33d" radius={[2, 2, 0, 0]} /></BarChart></ResponsiveContainer></div> : <div className="mt-7 flex h-[240px] items-center justify-center border-t border-ink/10 font-ui text-sm text-ink/45">Save an inspection to begin the trend record.</div>}</div>
          <div className="relative overflow-hidden bg-ink p-7 text-paper sm:p-8"><div className="relative z-10"><div className="label-caps text-white/45">Most repeated issue</div><div className="font-display mt-8 max-w-xs text-5xl leading-none tracking-[-.06em] text-saffron">{metrics.top?.[0] ?? "No findings"}</div><p className="font-ui mt-5 max-w-xs text-sm leading-6 text-white/60">{metrics.top ? "This declaration item appears most often among your saved review outcomes." : "The first saved inspection will establish your evidence-based issue trend."}</p><div className="mt-10 border-t border-white/10 pt-4 font-ui text-[10px] font-extrabold uppercase tracking-[.15em] text-white/40">{metrics.top ? `${metrics.top[1]} saved finding${metrics.top[1] === 1 ? "" : "s"}` : "No saved findings"}</div></div><div className="absolute -bottom-10 -right-5 font-display text-[170px] leading-none text-white/[0.035]">!</div></div>
        </section>

        <section className="panel mt-6 overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 px-6 py-5 sm:px-8"><div><div className="eyebrow">Searchable record</div><h2 className="font-display mt-3 text-3xl tracking-[-.025em]">Past inspections</h2></div><button onClick={() => window.print()} className="button-ghost"><Download size={15} /> Export view</button></div><div className="flex flex-wrap gap-3 border-b border-ink/10 bg-[#efebe2] px-6 py-4 sm:px-8"><div className="relative min-w-[240px] flex-1"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search brand, product, or inspection ID" className="h-10 w-full border border-ink/15 bg-paper pl-9 pr-3 font-ui text-xs text-ink outline-none placeholder:text-ink/35 focus:border-saffron" /></div><div className="relative"><Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" /><select value={status} onChange={(event) => setStatus(event.target.value)} className="h-10 appearance-none border border-ink/15 bg-paper pl-9 pr-10 font-ui text-xs font-bold text-ink outline-none focus:border-saffron"><option value="ALL">All statuses</option><option value="COMPLIANT">Compliant</option><option value="NON_COMPLIANT">Needs review</option><option value="REVIEW">Officer review</option></select><ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink/45" /></div><button onClick={() => { setQuery(""); setStatus("ALL"); }} className="button-ghost h-10"><SlidersHorizontal size={14} /> Reset</button></div><div className="overflow-x-auto"><table className="w-full min-w-[820px] border-collapse text-left"><thead><tr className="border-b border-ink/10"><th className="px-6 py-4 sm:px-8"><span className="label-caps">Record</span></th><th className="px-4 py-4"><span className="label-caps">Brand / product</span></th><th className="px-4 py-4"><span className="label-caps">Quantity</span></th><th className="px-4 py-4"><span className="label-caps">Outcome</span></th><th className="px-4 py-4"><span className="label-caps">Finding</span></th><th className="px-4 py-4 sm:px-8"><ArrowDownUp size={14} className="text-ink/35" /></th></tr></thead><tbody>{filtered.map(({ inspection, product }) => { const finding = readFindings(inspection.violations).find((item) => item.state !== "pass"); const passes = inspection.status === "COMPLIANT"; return <tr key={inspection.id} className="group border-b border-ink/10 transition hover:bg-[#f2eee5]"><td className="px-6 py-5 sm:px-8"><div className="font-ui text-xs font-extrabold text-ink">{inspection.inspectionCode}</div><div className="mt-1 font-ui text-[11px] text-ink/40">{displayDate(inspection.createdAt)}</div></td><td className="px-4 py-5"><div className="font-ui text-xs font-extrabold text-ink">{product.brandName}</div><div className="mt-1 font-ui text-[11px] text-ink/45">{product.productName}</div></td><td className="px-4 py-5 font-ui text-xs font-bold text-ink/70">{declaration(inspection.detectedDeclarations, "Net quantity")}</td><td className="px-4 py-5"><span className={`inline-flex items-center gap-2 px-2 py-1 font-ui text-[10px] font-extrabold uppercase tracking-[.12em] ${passes ? "bg-sage text-sage-ink" : "bg-brick-soft text-brick"}`}><span className={`h-1.5 w-1.5 rounded-full ${passes ? "bg-[#689a73]" : "bg-brick"}`} />{passes ? "Pass" : "Review"}</span></td><td className={`px-4 py-5 font-ui text-xs font-semibold ${finding ? "text-brick" : "text-ink/35"}`}>{finding?.label ?? "—"}</td><td className="px-4 py-5 text-right sm:px-8"><a href={product.imageUrl} target="_blank" rel="noreferrer" className="font-ui text-xs font-extrabold text-ink/45 underline decoration-ink/20 underline-offset-4 transition group-hover:text-ink">Evidence</a></td></tr>; })}</tbody></table>{filtered.length === 0 && <div className="px-8 py-14 text-center font-ui text-sm text-ink/45">{records.length ? "No inspection records match this filter." : "No saved inspections yet. Start by creating an evidence record."}</div>}</div></section>
        <div className="mt-8 flex items-center gap-3 font-ui text-xs text-ink/40"><CalendarDays size={14} /> Results are loaded from your persistent LabelGuard workspace.</div>
      </>}
    </div>
  );
}
