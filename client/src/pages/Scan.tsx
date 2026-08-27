import { useMemo, useRef, useState } from "react";
import { ArrowLeft, Camera, Check, ChevronRight, FileImage, FileSearch, FileText, ImagePlus, Loader2, RotateCcw, ShieldAlert, Upload, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

type ScanState = "idle" | "scanning" | "complete";
type Finding = { label: string; value: string; state: "pass" | "fail" | "review"; rule: string };
type DeclarationForm = { brandName: string; productName: string; mrp: string; netQuantity: string; manufacturingDate: string; manufacturerAddress: string; countryOfOrigin: string; consumerCare: string };

const emptyForm: DeclarationForm = { brandName: "", productName: "", mrp: "", netQuantity: "", manufacturingDate: "", manufacturerAddress: "", countryOfOrigin: "", consumerCare: "" };

function FindingIcon({ state }: { state: Finding["state"] }) {
  if (state === "pass") return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-sage"><Check size={14} className="text-sage-ink" /></span>;
  if (state === "fail") return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brick-soft"><X size={14} className="text-brick" /></span>;
  return <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#f4ead8]"><ShieldAlert size={14} className="text-[#a27533]" /></span>;
}

function readFileAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The evidence image could not be read."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

function createFindings(form: DeclarationForm): Finding[] {
  return [
    { label: "Maximum Retail Price", value: form.mrp || "Not detected", state: form.mrp ? "pass" : "review", rule: form.mrp ? "MRP declaration recorded" : "Confirm MRP and tax statement" },
    { label: "Net quantity", value: form.netQuantity || "Not detected", state: !form.netQuantity ? "review" : /\bgms\b/i.test(form.netQuantity) ? "fail" : "pass", rule: /\bgms\b/i.test(form.netQuantity) ? "Use standard SI unit: g" : form.netQuantity ? "Quantity declaration recorded" : "Confirm net quantity and SI unit" },
    { label: "Manufacturing date", value: form.manufacturingDate || "Not detected", state: form.manufacturingDate ? "pass" : "review", rule: form.manufacturingDate ? "Manufacturing declaration recorded" : "Confirm manufacturing date" },
    { label: "Manufacturer address", value: form.manufacturerAddress || "Not detected", state: form.manufacturerAddress ? "pass" : "review", rule: form.manufacturerAddress ? "Manufacturer details recorded" : "Confirm manufacturer name and address" },
    { label: "Country of origin", value: form.countryOfOrigin || "Not detected", state: form.countryOfOrigin ? "pass" : "review", rule: form.countryOfOrigin ? "Origin declaration recorded" : "Confirm country of origin" },
    { label: "Consumer care", value: form.consumerCare || "Not detected", state: form.consumerCare ? "pass" : "review", rule: form.consumerCare ? "Consumer care details recorded" : "Confirm consumer care contact" },
  ];
}

export default function Scan() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [, setLocation] = useLocation();
  const [fileName, setFileName] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [form, setForm] = useState<DeclarationForm>(emptyForm);
  const [detectedFindings, setDetectedFindings] = useState<Finding[] | null>(null);
  const [detectedStatus, setDetectedStatus] = useState<"COMPLIANT" | "NON_COMPLIANT" | "REVIEW" | null>(null);
  const [scanState, setScanState] = useState<ScanState>("idle");
  const [dragging, setDragging] = useState(false);
  const [savedCode, setSavedCode] = useState("");
  const utils = trpc.useUtils();
  const fallbackFindings = useMemo(() => createFindings(form), [form]);
  const findings = detectedFindings ?? fallbackFindings;
  const compliantCount = findings.filter((finding) => finding.state === "pass").length;
  const issueCount = findings.length - compliantCount;
  const assessmentStatus = detectedStatus ?? (findings.some((finding) => finding.state === "fail") ? "NON_COMPLIANT" : findings.some((finding) => finding.state === "review") ? "REVIEW" : "COMPLIANT");

  const saveMutation = trpc.inspections.create.useMutation({
    onSuccess: async (saved) => {
      setSavedCode(saved.inspectionCode);
      setPreviewUrl(saved.evidenceUrl);
      setScanState("complete");
      await utils.inspections.list.invalidate();
      toast.success(`Inspection ${saved.inspectionCode} saved to the repository.`);
    },
    onError: (error) => {
      setScanState("idle");
      toast.error(error.message || "The inspection could not be saved.");
    },
  });

  const analyzeMutation = trpc.inspections.analyzeLabel.useMutation({
    onSuccess: (analysis) => {
      setForm({ brandName: analysis.brandName, productName: analysis.productName, mrp: analysis.mrp, netQuantity: analysis.netQuantity, manufacturingDate: analysis.manufacturingDate, manufacturerAddress: analysis.manufacturerAddress, countryOfOrigin: analysis.countryOfOrigin, consumerCare: analysis.consumerCare });
      setDetectedFindings(analysis.findings);
      setDetectedStatus(analysis.status);
      toast.success("Gemini Vision prefilled the visible declaration ledger. Please review before saving.");
    },
    onError: (error) => toast.error(error.message || "Gemini could not read this label. You can still enter declarations manually."),
  });

  const updateField = (field: keyof DeclarationForm, value: string) => {
    setDetectedFindings(null);
    setDetectedStatus(null);
    setForm((current) => ({ ...current, [field]: value }));
  };

  const analyzeFile = async (file: File) => {
    try {
      const imageDataUrl = await readFileAsDataUrl(file);
      analyzeMutation.mutate({ imageDataUrl });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The evidence image could not be prepared for analysis.");
    }
  };

  const handleFile = (file?: File) => {
    if (!file) return;
    if (!(["image/jpeg", "image/png", "image/webp"] as string[]).includes(file.type)) return toast.error("Please upload a JPG, PNG, or WEBP image.");
    if (file.size > 4 * 1024 * 1024) return toast.error("Evidence images must be 4 MB or smaller.");
    setFileName(file.name);
    setPreviewUrl(URL.createObjectURL(file));
    setSelectedFile(file);
    setDetectedFindings(null);
    setDetectedStatus(null);
    setSavedCode("");
    setScanState("idle");
    toast.success("Evidence image ready for inspection.");
    void analyzeFile(file);
  };

  const startScan = async () => {
    if (!selectedFile) return toast.error("Choose a package image before saving the declaration check.");
    if (!form.brandName.trim() || !form.productName.trim()) return toast.error("Enter the brand and product name before saving the inspection.");
    setScanState("scanning");
    try {
      const imageDataUrl = await readFileAsDataUrl(selectedFile);
      saveMutation.mutate({ brandName: form.brandName.trim(), productName: form.productName.trim(), fileName: selectedFile.name, mimeType: selectedFile.type as "image/jpeg" | "image/png" | "image/webp", imageDataUrl, countryOfOrigin: form.countryOfOrigin.trim() || undefined, status: assessmentStatus, detectedDeclarations: { "Maximum Retail Price": form.mrp, "Net quantity": form.netQuantity, "Manufacturing date": form.manufacturingDate, "Manufacturer address": form.manufacturerAddress, "Country of origin": form.countryOfOrigin, "Consumer care": form.consumerCare }, violations: findings, analysisVersion: detectedFindings ? "gemini-3-flash-preview" : "manual-declaration-v1" });
    } catch (error) {
      setScanState("idle");
      toast.error(error instanceof Error ? error.message : "The evidence image could not be prepared.");
    }
  };

  const reset = () => { setFileName(""); setPreviewUrl(""); setSelectedFile(null); setForm(emptyForm); setDetectedFindings(null); setDetectedStatus(null); setSavedCode(""); setScanState("idle"); if (inputRef.current) inputRef.current.value = ""; };
  const statusLabel = assessmentStatus === "COMPLIANT" ? "Compliant" : assessmentStatus === "NON_COMPLIANT" ? "Non-compliant" : "Needs review";
  const statusClass = assessmentStatus === "COMPLIANT" ? "bg-sage text-sage-ink" : "bg-brick-soft text-brick";

  return (
    <div className="max-w-[1320px]">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div className="fade-up"><div className="eyebrow">Inspection intake · 02</div><h1 className="font-display mt-4 text-5xl tracking-[-.04em] text-ink">Run a declaration check.</h1><p className="font-ui mt-4 max-w-xl text-sm leading-6 text-ink-soft">Upload evidence, enter the visible declarations, and retain the image and review outcome in your officer workspace.</p></div><Link href="/" className="button-ghost font-ui"><ArrowLeft size={15} /> Back to overview</Link></div>

      <div className="grid gap-6 xl:grid-cols-[.9fr_1.1fr]">
        <section className="panel overflow-hidden fade-up fade-up-delay-1"><div className="flex items-center justify-between border-b border-ink/10 px-6 py-5"><div><div className="label-caps">Evidence image</div><div className="font-ui mt-1 text-xs text-ink/45">Front or back label · one item per scan</div></div><div className="flex items-center gap-2 font-ui text-[10px] font-bold uppercase tracking-[.14em] text-ink/40"><Camera size={14} /> Camera ready</div></div><div className={`relative m-6 flex min-h-[300px] flex-col items-center justify-center overflow-hidden border border-dashed transition ${dragging ? "border-saffron bg-[#f5ead7]" : "border-ink/20 bg-[#ebe7dc]"}`} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); handleFile(event.dataTransfer.files?.[0]); }}>
          {previewUrl ? <><img src={previewUrl} alt="Uploaded package evidence" className="absolute inset-0 h-full w-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-ink/60 via-transparent to-ink/10" /><div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3"><div className="min-w-0"><div className="font-ui text-xs font-bold text-white">{fileName}</div><div className="mt-1 font-ui text-[10px] uppercase tracking-[.14em] text-white/60">Evidence frame · stored with inspection</div></div><button onClick={reset} className="flex h-8 w-8 shrink-0 items-center justify-center bg-white/90 text-ink transition hover:bg-white" aria-label="Remove image"><X size={15} /></button></div></> : <div className="relative z-10 px-8 text-center"><div className="mx-auto flex h-16 w-16 items-center justify-center border border-ink/15 bg-paper text-ink"><ImagePlus size={24} strokeWidth={1.5} /></div><div className="font-display mt-6 text-3xl tracking-[-.025em] text-ink">Drop evidence here</div><p className="font-ui mx-auto mt-3 max-w-xs text-xs leading-5 text-ink/50">Use a well-lit JPG, PNG, or WEBP. Keep the mandatory declarations in focus.</p><div className="mt-6 flex flex-wrap justify-center gap-2"><button onClick={() => inputRef.current?.click()} className="button-saffron"><Upload size={15} /> Choose image</button><button onClick={() => toast.info("Camera capture is ready in the mobile inspector app.")} className="button-ghost"><Camera size={15} /> Capture</button></div><div className="mt-5 flex items-center justify-center gap-2 font-ui text-[10px] font-bold uppercase tracking-[.14em] text-ink/35"><FileImage size={13} /> Max 4 MB</div></div>}
          {(scanState === "scanning" || analyzeMutation.isPending) && <div className="absolute inset-0 z-20 overflow-hidden bg-ink/25"><div className="scan-line absolute left-0 top-1/2 h-0.5 w-full bg-saffron shadow-[0_0_18px_rgba(229,163,61,.8)]" /><div className="absolute inset-x-5 top-5 flex items-center justify-between font-ui text-[10px] font-extrabold uppercase tracking-[.16em] text-white"><span className="flex items-center gap-2"><Loader2 size={13} className="animate-spin" /> {analyzeMutation.isPending ? "Gemini Vision reading declarations" : "Saving evidence record"}</span><span>{analyzeMutation.isPending ? "01 / 02" : "02 / 02"}</span></div></div>}
        </div><input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => handleFile(event.target.files?.[0])} />
        <div className="border-t border-ink/10 px-6 py-5"><div className="label-caps">Visible declaration ledger</div><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="font-ui text-[11px] font-bold text-ink/60">Brand name<input value={form.brandName} onChange={(event) => updateField("brandName", event.target.value)} placeholder="e.g. Kaveri Foods" className="mt-1.5 h-9 w-full border border-ink/15 bg-paper px-3 text-xs text-ink outline-none placeholder:text-ink/30 focus:border-saffron" /></label><label className="font-ui text-[11px] font-bold text-ink/60">Product name<input value={form.productName} onChange={(event) => updateField("productName", event.target.value)} placeholder="e.g. Roasted Chana" className="mt-1.5 h-9 w-full border border-ink/15 bg-paper px-3 text-xs text-ink outline-none placeholder:text-ink/30 focus:border-saffron" /></label><label className="font-ui text-[11px] font-bold text-ink/60">MRP / tax statement<input value={form.mrp} onChange={(event) => updateField("mrp", event.target.value)} placeholder="₹ 84 incl. taxes" className="mt-1.5 h-9 w-full border border-ink/15 bg-paper px-3 text-xs text-ink outline-none placeholder:text-ink/30 focus:border-saffron" /></label><label className="font-ui text-[11px] font-bold text-ink/60">Net quantity<input value={form.netQuantity} onChange={(event) => updateField("netQuantity", event.target.value)} placeholder="e.g. 200 g" className="mt-1.5 h-9 w-full border border-ink/15 bg-paper px-3 text-xs text-ink outline-none placeholder:text-ink/30 focus:border-saffron" /></label><label className="font-ui text-[11px] font-bold text-ink/60">Manufacturing date<input value={form.manufacturingDate} onChange={(event) => updateField("manufacturingDate", event.target.value)} placeholder="e.g. 06/2026" className="mt-1.5 h-9 w-full border border-ink/15 bg-paper px-3 text-xs text-ink outline-none placeholder:text-ink/30 focus:border-saffron" /></label><label className="font-ui text-[11px] font-bold text-ink/60">Country of origin<input value={form.countryOfOrigin} onChange={(event) => updateField("countryOfOrigin", event.target.value)} placeholder="e.g. India" className="mt-1.5 h-9 w-full border border-ink/15 bg-paper px-3 text-xs text-ink outline-none placeholder:text-ink/30 focus:border-saffron" /></label><label className="font-ui text-[11px] font-bold text-ink/60 sm:col-span-2">Manufacturer address<input value={form.manufacturerAddress} onChange={(event) => updateField("manufacturerAddress", event.target.value)} placeholder="Name and full address" className="mt-1.5 h-9 w-full border border-ink/15 bg-paper px-3 text-xs text-ink outline-none placeholder:text-ink/30 focus:border-saffron" /></label><label className="font-ui text-[11px] font-bold text-ink/60 sm:col-span-2">Consumer care<input value={form.consumerCare} onChange={(event) => updateField("consumerCare", event.target.value)} placeholder="Phone, email, or care address" className="mt-1.5 h-9 w-full border border-ink/15 bg-paper px-3 text-xs text-ink outline-none placeholder:text-ink/30 focus:border-saffron" /></label></div></div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 px-6 py-5"><div className="flex items-center gap-2 font-ui text-xs text-ink/45"><span className="status-dot status-dot-live" /> {analyzeMutation.isPending ? "Gemini Vision is extracting visible declarations" : detectedFindings ? "Gemini prefill ready — verify fields, then save" : "Evidence and declarations save to your workspace"}</div><button onClick={startScan} disabled={scanState === "scanning" || saveMutation.isPending || analyzeMutation.isPending} className="button-saffron disabled:cursor-not-allowed disabled:opacity-50">{scanState === "scanning" ? <><Loader2 size={15} className="animate-spin" /> Saving inspection…</> : <><FileSearch size={15} /> {scanState === "complete" ? "Save another inspection" : detectedFindings ? "Save verified declaration record" : "Assess & save declaration check"}</>}</button></div></section>

        <section className="panel fade-up fade-up-delay-2"><div className="flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 px-6 py-5 sm:px-8"><div><div className="label-caps">Structured output</div><div className="font-ui mt-1 text-xs text-ink/45">{scanState === "complete" ? "Saved outcome and declarations." : detectedFindings ? "Gemini Vision has prefilled the declaration ledger." : "Your AI-assisted assessment will appear here."}</div></div>{(scanState === "complete" || detectedFindings) && <div className={`${statusClass} px-3 py-2 font-ui text-[10px] font-extrabold uppercase tracking-[.14em]`}>{statusLabel} · {issueCount} item{issueCount === 1 ? "" : "s"}</div>}</div>{scanState === "complete" || detectedFindings ? <div className="px-6 py-6 sm:px-8"><div className="flex items-start justify-between gap-5 border-b border-ink/10 pb-6"><div><div className="eyebrow">{scanState === "complete" ? "Saved inspection outcome" : "Gemini Vision prefill"}</div><h2 className="font-display mt-3 text-4xl tracking-[-.03em] text-ink">{statusLabel}</h2><p className="font-ui mt-2 text-xs leading-5 text-ink/50">{compliantCount} of {findings.length} declarations assessed. {scanState === "complete" ? <span className="font-bold text-sage-ink">{savedCode} saved.</span> : <span className="font-bold text-[#a27533]">Review the ledger before saving.</span>}</p></div><div className={`flex h-14 w-14 items-center justify-center rounded-full border-[5px] ${assessmentStatus === "COMPLIANT" ? "border-sage bg-sage text-sage-ink" : "border-brick-soft bg-brick-soft text-brick"}`}><ShieldAlert size={25} /></div></div><div className="divide-y divide-ink/10">{findings.map((finding) => <div key={finding.label} className="flex items-start gap-4 py-4"><FindingIcon state={finding.state} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline justify-between gap-2"><div className="font-ui text-sm font-extrabold text-ink">{finding.label}</div><div className={`font-ui text-xs font-bold ${finding.state === "fail" ? "text-brick" : finding.state === "review" ? "text-[#a27533]" : "text-sage-ink"}`}>{finding.value || "Not detected"}</div></div><div className="mt-1 font-ui text-[11px] text-ink/45">{finding.rule}</div></div></div>)}</div><div className="mt-6 flex flex-wrap gap-3">{scanState === "complete" ? <><button onClick={() => window.print()} className="button-saffron"><FileText size={15} /> Print / save report</button><button onClick={() => setLocation("/dashboard")} className="button-ghost"><FileSearch size={15} /> Open saved record</button></> : <button onClick={startScan} className="button-saffron"><FileSearch size={15} /> Verify & save record</button>}<button onClick={reset} className="button-ghost"><RotateCcw size={15} /> New image</button></div></div> : <div className="flex min-h-[540px] flex-col items-center justify-center px-8 text-center"><div className="relative flex h-20 w-20 items-center justify-center border border-ink/15 bg-[#ebe7dc] text-ink/40"><span className="absolute -right-2 -top-2 h-3 w-3 bg-saffron" /><FileSearch size={30} strokeWidth={1.25} /></div><h2 className="font-display mt-7 text-3xl tracking-[-.025em] text-ink">Awaiting evidence.</h2><p className="font-ui mt-3 max-w-sm text-sm leading-6 text-ink/50">Upload a label image and Gemini Vision will prefill the declaration ledger for officer review before anything is saved.</p><div className="mt-8 grid grid-cols-3 gap-2 text-left"><div className="border-l-2 border-saffron px-3"><div className="font-ui text-[10px] font-extrabold uppercase tracking-[.1em] text-ink/45">01</div><div className="mt-2 font-ui text-xs font-bold text-ink">Read</div></div><div className="border-l-2 border-ink/15 px-3"><div className="font-ui text-[10px] font-extrabold uppercase tracking-[.1em] text-ink/45">02</div><div className="mt-2 font-ui text-xs font-bold text-ink">Prefill</div></div><div className="border-l-2 border-ink/15 px-3"><div className="font-ui text-[10px] font-extrabold uppercase tracking-[.1em] text-ink/45">03</div><div className="mt-2 font-ui text-xs font-bold text-ink">Persist</div></div></div></div>}</section>
      </div>
      <div className="mt-8 flex items-center gap-3 font-ui text-xs text-ink/40"><span className="calibration-tick h-3" /> Assessments are advisory; officers retain final review authority. <ChevronRight size={13} /></div>
    </div>
  );
}
