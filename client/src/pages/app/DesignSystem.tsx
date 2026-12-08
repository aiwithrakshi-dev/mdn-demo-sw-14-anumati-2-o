import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, Check, Info, Loader2, Plus, Ruler, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PageHeader, EmptyState, ErrorState, KPI, LoadingBlock, StatusPill } from "@/components/product/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PackStatusPill } from "@/components/checks/PackStatus";

const SECTIONS = [
  { id: "brand", label: "Brand & logo" },
  { id: "color", label: "Colour tokens" },
  { id: "type", label: "Typography" },
  { id: "space", label: "Spacing & radius" },
  { id: "dimension", label: "Dimension motif" },
  { id: "buttons", label: "Buttons" },
  { id: "forms", label: "Form controls" },
  { id: "pills", label: "Status pills" },
  { id: "kpis", label: "KPIs" },
  { id: "tables", label: "Tables" },
  { id: "tabs", label: "Tabs" },
  { id: "overlays", label: "Dialogs & sheets" },
  { id: "toasts", label: "Toasts" },
  { id: "states", label: "States" },
  { id: "charts", label: "Charts" },
  { id: "three", label: "3D note" },
];

const COLORS = [
  { token: "paper", name: "Paper", light: "#F6F4EE", dark: "#101113", usage: "Page background. The drafting-table surface." },
  { token: "surface", name: "Surface", light: "#FFFFFF", dark: "#18191C", usage: "Cards, sheets and tables that sit above the paper." },
  { token: "surface-2", name: "Surface 2", light: "#EEEBE3", dark: "#202226", usage: "Group headers, hover fills, inset blocks." },
  { token: "line", name: "Hairline", light: "#DEDAD0", dark: "#2E3035", usage: "Every border, rule and dimension line." },
  { token: "ink", name: "Ink", light: "#1A1A17", dark: "#ECEBE7", usage: "Primary text and numerals." },
  { token: "ink-2", name: "Ink 2", light: "#5C5A53", dark: "#A9A7A0", usage: "Secondary text, captions, metadata." },
  { token: "primary", name: "Primary blue", light: "#2442A8", dark: "#8FA6F5", usage: "Actions, links, selection, active tabs." },
  { token: "primary-wash", name: "Primary wash", light: "#E6EBF8", dark: "#1B2440", usage: "Selected rows, info banners, avatar fills." },
  { token: "pass", name: "Pass", light: "#2F7A3E", dark: "#6CCB82", usage: "Compliant findings, approved reports." },
  { token: "warn", name: "Warn", light: "#9A6200", dark: "#E9B35A", usage: "Tolerance warnings, sample packs, expiring documents." },
  { token: "fail", name: "Fail", light: "#B4321F", dark: "#F2826E", usage: "Failing findings, destructive actions, open failures." },
  { token: "needs", name: "Needs info", light: "#4F5B73", dark: "#A3AEC6", usage: "Missing plan values and blocked rules." },
  { token: "pass-wash", name: "Pass wash", light: "#E8F2EA", dark: "#15271A", usage: "Background behind pass pills and success banners." },
  { token: "warn-wash", name: "Warn wash", light: "#F8EFDF", dark: "#2B2213", usage: "Sample banners and disclaimer blocks." },
  { token: "fail-wash", name: "Fail wash", light: "#F9E7E3", dark: "#2C1815", usage: "Fail rows and error panels." },
  { token: "needs-wash", name: "Needs wash", light: "#EDF0F5", dark: "#1E222B", usage: "Needs-info explanations." },
];

const TYPE_SCALE = [
  { name: "Display", spec: "36 / 42 · 600 · -0.02em", className: "text-[36px] leading-[42px] font-semibold tracking-tight", sample: "Get it right before you submit." },
  { name: "H1", spec: "28 / 34 · 600 · -0.01em", className: "text-[28px] leading-[34px] font-semibold tracking-tight", sample: "Rajajinagar Duplex house" },
  { name: "H2", spec: "20 / 28 · 600", className: "text-xl leading-7 font-semibold", sample: "Category breakdown" },
  { name: "H3", spec: "16 / 24 · 600", className: "text-base leading-6 font-semibold", sample: "Front setback" },
  { name: "Body", spec: "15 / 24 · 400", className: "text-[15px] leading-6", sample: "No building shall be erected within the front setback measured from the road boundary." },
  { name: "Small", spec: "13 / 20 · 400", className: "text-[13px] leading-5", sample: "Measured 4.50 m against a 4.00 m minimum for this plot area." },
  { name: "Mono label", spec: "11 / 16 · 500 · 0.14em · uppercase", className: "font-mono text-[11px] leading-4 font-medium uppercase tracking-[0.14em]", sample: "Check · 19 Nov 2026 · v2" },
];

const SPACING = [4, 8, 12, 16, 24, 32, 48, 64];
const RADII = [
  { name: "sm", value: "4 px", className: "rounded-sm" },
  { name: "md", value: "8 px", className: "rounded-md" },
  { name: "lg", value: "12 px", className: "rounded-lg" },
  { name: "full", value: "999 px", className: "rounded-full" },
];

const CHART_DATA = [
  { category: "Setbacks", pass: 6, fail: 2, warning: 1 },
  { category: "Parking", pass: 4, fail: 1, warning: 0 },
  { category: "Height", pass: 3, fail: 0, warning: 2 },
  { category: "Fire", pass: 5, fail: 0, warning: 1 },
];

function Section({ id, title, description, children }: { id: string; title: string; description: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 border-b border-line py-8 first:pt-0 last:border-b-0">
      <h2 id={`${id}-heading`} className="text-lg font-semibold tracking-tight text-ink">
        {title}
      </h2>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-2">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Swatch({ token, name, light, dark, usage, preview }: { token: string; name: string; light: string; dark: string; usage: string; preview: "light" | "dark" }) {
  return (
    <div className="overflow-hidden rounded-md border border-line bg-surface">
      <div className="h-14 border-b border-line" style={{ background: `var(--${token})` }} aria-hidden="true" />
      <div className="p-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-ink">{name}</span>
          <span className="font-mono text-[10px] text-ink-2">{preview === "light" ? light : dark}</span>
        </div>
        <div className="mt-0.5 font-mono text-[10px] text-ink-2">--{token}</div>
        <p className="mt-1.5 text-[11px] leading-snug text-ink-2">{usage}</p>
      </div>
    </div>
  );
}

export default function DesignSystem() {
  const [darkPreview, setDarkPreview] = useState(false);
  const [name, setName] = useState("Rajajinagar Duplex house");
  const [note, setNote] = useState("Front wall moved back 0.50 m in revision 3.");
  const [jurisdiction, setJurisdiction] = useState("bengaluru");
  const [fireNoc, setFireNoc] = useState(true);
  const [solar, setSolar] = useState(false);
  const [floors, setFloors] = useState("2");

  return (
    <div>
      <PageHeader
        title="Design system"
        eyebrow="Anumati · drafting table"
        description="The living style guide for the product UI: paper surfaces, hairline rules, mono numerals and status washes. Every control on this page works — demo actions raise a toast, open a dialog or change state."
        actions={
          <Button variant="outline" asChild>
            <a href="#color">Jump to colour tokens</a>
          </Button>
        }
      />

      <div className="lg:grid lg:grid-cols-[200px_minmax(0,1fr)] lg:gap-10">
        <nav aria-label="Design system sections" className="mb-6 lg:mb-0">
          <div className="lg:sticky lg:top-20">
            <div className="label-mono mb-2 text-[10px] uppercase tracking-[0.14em] text-ink-2">Sections</div>
            <ul className="scroll-thin flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible">
              {SECTIONS.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="block whitespace-nowrap rounded-md px-2 py-1.5 text-xs text-ink-2 hover:bg-surface-2 hover:text-ink">
                    {section.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <div className="min-w-0">
          <div className="mb-6 grid gap-3 rounded-lg border border-line bg-surface p-4 sm:grid-cols-3">
            {[
              { title: "Drafting table", body: "Paper background, hairline rules and mono numerals make results feel like a measured drawing." },
              { title: "Colour has meaning", body: "Pass, warn, fail and needs info never decorate — they only report status." },
              { title: "Never a dead end", body: "Loading, empty and error states each offer the next useful action." },
            ].map((card) => (
              <div key={card.title} className="rounded-md border border-line bg-paper/60 p-3">
                <div className="text-xs font-semibold text-ink">{card.title}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-2">{card.body}</p>
              </div>
            ))}
          </div>

          <Section
            id="brand"
            title="Brand & logo"
            description="The mark is a square plot with a roof and a centre line — a plan seen from above. Use it in ink or primary on paper; never recolor it with status colours. Keep clear space equal to one roof height."
          >
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4">
                <svg width="40" height="40" viewBox="0 0 26 26" aria-label="Anumati logo" role="img" className="text-primary">
                  <rect x="1.5" y="1.5" width="23" height="23" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M6 19V9l7-4 7 4v10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                  <path d="M13 19v-5" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                <div>
                  <div className="text-lg font-semibold tracking-tight text-ink">Anumati</div>
                  <div className="text-[11px] text-ink-2">Get it right before you submit.</div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-line bg-ink p-4 text-paper">
                <svg width="32" height="32" viewBox="0 0 26 26" aria-hidden="true">
                  <rect x="1.5" y="1.5" width="23" height="23" rx="3" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <path d="M6 19V9l7-4 7 4v10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                  <path d="M13 19v-5" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                <div>
                  <div className="text-lg font-semibold tracking-tight">Anumati</div>
                  <div className="text-[11px] opacity-70">On ink</div>
                </div>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-ink-2">
                Wordmark is set in Archivo SemiBold, tracked −0.02em. Minimum size 24 px for the mark, 14 px for the wordmark. Pair the mark with the tagline only on public pages.
              </p>
            </div>
          </Section>

          <Section
            id="color"
            title="Colour tokens"
            description="All colour comes from CSS custom properties so light and dark stay in step. Status colours are reserved for findings and report states; use washes for backgrounds and the solid tone for text or icons. Never use purple or pure black."
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-ink-2">Preview: {darkPreview ? "dark" : "light"}</span>
              <Button variant="outline" size="sm" onClick={() => setDarkPreview((value) => !value)} aria-pressed={darkPreview}>
                {darkPreview ? "Show light tokens" : "Show dark tokens"}
              </Button>
            </div>
            <div className={cn("rounded-lg border border-line bg-paper p-3", darkPreview && "dark")}>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                {COLORS.map((color) => (
                  <Swatch key={color.token} {...color} preview={darkPreview ? "dark" : "light"} />
                ))}
              </div>
            </div>
          </Section>

          <Section
            id="type"
            title="Typography"
            description="Archivo for prose, IBM Plex Mono for anything measured: dimensions, codes, dates and counts. Keep body text at 15/24, never smaller than 11 px, and set numerals tabular in tables."
          >
            <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
              {TYPE_SCALE.map((type) => (
                <div key={type.name} className="grid gap-2 p-4 sm:grid-cols-[140px_minmax(0,1fr)] sm:items-baseline">
                  <div>
                    <div className="text-xs font-medium text-ink">{type.name}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-ink-2">{type.spec}</div>
                  </div>
                  <div className={cn("min-w-0 truncate text-ink", type.className)}>{type.sample}</div>
                </div>
              ))}
            </div>
          </Section>

          <Section
            id="space"
            title="Spacing & radius"
            description="Spacing follows a 4 px base: 4, 8, 12, 16, 24, 32, 48, 64. Cards use 16 px padding on mobile and 16–20 px on desktop. Radii are 4 px for chips and inputs, 8 px for cards, 12 px for dialogs; pills are fully rounded."
          >
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-lg border border-line bg-surface p-4">
                <div className="label-mono mb-3 text-[10px] uppercase tracking-wider text-ink-2">Spacing scale</div>
                <div className="space-y-1.5">
                  {SPACING.map((value) => (
                    <div key={value} className="flex items-center gap-3">
                      <span className="w-8 text-right font-mono text-[10px] text-ink-2">{value}</span>
                      <div className="h-2 rounded-sm bg-primary/70" style={{ width: `${value * 2.5}px` }} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-lg border border-line bg-surface p-4">
                <div className="label-mono mb-3 text-[10px] uppercase tracking-wider text-ink-2">Radius</div>
                <div className="flex flex-wrap items-end gap-4">
                  {RADII.map((radius) => (
                    <div key={radius.name} className="text-center">
                      <div className={cn("size-16 border border-primary/40 bg-primary-wash", radius.className)} />
                      <div className="mt-1.5 font-mono text-[10px] text-ink">{radius.name}</div>
                      <div className="font-mono text-[10px] text-ink-2">{radius.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          <Section
            id="dimension"
            title="Dimension-line motif"
            description="Measured spans use a hairline with end ticks (.dim-line) and a mono label. Use it to show setbacks, plot widths and tolerances; always show the unit and never rely on colour alone."
          >
            <div className="rounded-lg border border-line bg-surface p-5">
              <div className="mx-auto max-w-md">
                <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-ink-2">
                  <span>Plot 40.00 m</span>
                  <span>R2</span>
                </div>
                <div className="relative flex h-36 items-end border border-ink/40 bg-surface-2/40 p-3">
                  <div className="absolute inset-y-3 left-1/4 w-px bg-line" aria-hidden="true" />
                  <div className="absolute inset-y-3 left-[30%] w-24 border border-primary/50 bg-primary-wash/70" />
                  <div className="absolute bottom-3 left-[30%] flex items-center gap-1.5">
                    <span className="h-2 w-px bg-primary" />
                    <span className="dim-line w-16" />
                    <span className="h-2 w-px bg-primary" />
                  </div>
                  <span className="absolute bottom-6 left-[30%] font-mono text-[10px] text-primary">Front 4.50 m</span>
                  <div className="absolute right-3 top-3 flex flex-col items-center">
                    <span className="h-2 w-px bg-ink-2" />
                    <span className="dim-line h-14 w-px rotate-0" style={{ width: 1, height: 56 }} />
                    <span className="h-2 w-px bg-ink-2" />
                  </div>
                  <span className="absolute right-6 top-1/2 -translate-y-1/2 rotate-90 font-mono text-[10px] text-ink-2">Depth 60.00 m</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="dim-line flex-1" />
                  <span className="font-mono text-[11px] text-ink">4.50 m</span>
                  <span className="dim-line flex-1" />
                </div>
              </div>
              <p className="mt-4 text-xs text-ink-2">
                Rule: one dimension per measured edge, label at mid-span, tolerance shown as ±% next to the allowed value. Use primary for the measurement being discussed, ink-2 for context.
              </p>
            </div>
          </Section>

          <Section
            id="buttons"
            title="Buttons"
            description="One primary button per view. Outline is the default secondary, ghost for row actions, destructive only for irreversible actions. Disabled buttons always carry a title explaining why; loading buttons keep their label and show a spinner."
          >
            <div className="space-y-5 rounded-lg border border-line bg-surface p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => toast.success("Primary action pressed.")}>Run check</Button>
                <Button variant="secondary" onClick={() => toast.info("Secondary action pressed.")}>
                  Duplicate
                </Button>
                <Button variant="outline" onClick={() => toast.info("Outline action pressed.")}>
                  Download PDF
                </Button>
                <Button variant="ghost" onClick={() => toast.info("Ghost action pressed.")}>
                  Cancel
                </Button>
                <Button variant="link" onClick={() => toast.info("Link action pressed.")}>
                  View clause
                </Button>
                <Button variant="destructive" onClick={() => toast.error("Destructive action pressed — nothing was deleted.")}>
                  <Trash2 className="size-4" aria-hidden="true" /> Delete
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={() => toast.success("Small button pressed.")}>
                  Small
                </Button>
                <Button onClick={() => toast.success("Default button pressed.")}>Default</Button>
                <Button size="lg" onClick={() => toast.success("Large button pressed.")}>
                  Large
                </Button>
                <Button size="icon" aria-label="Add finding" title="Add" onClick={() => toast.success("Icon button pressed.")}>
                  <Plus className="size-4" />
                </Button>
                <Button size="icon-sm" aria-label="Search findings" title="Search" onClick={() => toast.info("Search pressed.")}>
                  <Search className="size-4" />
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button disabled title="Disabled: you need the reports.approve permission">
                  Approve report
                </Button>
                <Button variant="outline" disabled title="Disabled: no earlier version to compare">
                  Compare
                </Button>
                <Button disabled aria-busy="true" title="Saving in progress">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Saving
                </Button>
                <span className="text-[11px] text-ink-2">Disabled states carry a reason in the title attribute.</span>
              </div>
            </div>
          </Section>

          <Section
            id="forms"
            title="Form controls"
            description="Labels sit above the field and are always visible; placeholders only show examples. Errors are inline under the field with aria-invalid. Use switches for immediate settings, checkboxes for multi-select, radios for 2–4 mutually exclusive choices."
          >
            <div className="grid gap-5 rounded-lg border border-line bg-surface p-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ds-name">Project name</Label>
                <Input id="ds-name" value={name} onChange={(event) => setName(event.target.value)} />
                <p className="text-[11px] text-ink-2">Shown on reports and share pages.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ds-jurisdiction">Jurisdiction</Label>
                <Select value={jurisdiction} onValueChange={setJurisdiction}>
                  <SelectTrigger id="ds-jurisdiction" className="w-full" aria-label="Jurisdiction">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bengaluru">Bengaluru, Greater Bengaluru area</SelectItem>
                    <SelectItem value="mysuru">Mysuru</SelectItem>
                    <SelectItem value="hassan">Hassan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="ds-note">Resolution note</Label>
                <Textarea id="ds-note" value={note} onChange={(event) => setNote(event.target.value)} rows={3} />
                <p className="text-[11px] text-ink-2">Required when accepting a warning with a note.</p>
              </div>
              <div className="space-y-3">
                <div className="flex items-start gap-2">
                  <Checkbox id="ds-fire" checked={fireNoc} onCheckedChange={(value) => setFireNoc(value === true)} className="mt-0.5" />
                  <div>
                    <Label htmlFor="ds-fire" className="text-sm">
                      Fire NOC attached
                    </Label>
                    <p className="text-[11px] text-ink-2">Required above 15 m building height.</p>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3 rounded-md border border-line px-3 py-2">
                  <Label htmlFor="ds-solar" className="text-sm">
                    Solar water heating
                  </Label>
                  <Switch id="ds-solar" checked={solar} onCheckedChange={setSolar} aria-label="Solar water heating" />
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-xs font-medium text-ink">Floors above ground</div>
                <RadioGroup value={floors} onValueChange={setFloors} className="flex gap-4" aria-label="Floors above ground">
                  {["1", "2", "3", "4+"].map((value) => (
                    <div key={value} className="flex items-center gap-1.5">
                      <RadioGroupItem value={value} id={`ds-floors-${value}`} />
                      <Label htmlFor={`ds-floors-${value}`} className="text-sm font-normal">
                        {value}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>
              <div className="md:col-span-2">
                <div className="label-mono text-[10px] uppercase tracking-wider text-ink-2">Current values</div>
                <p className="mt-1 break-words font-mono text-[11px] text-ink">
                  name: “{name || "—"}” · jurisdiction: {jurisdiction} · fire NOC: {fireNoc ? "yes" : "no"} · solar: {solar ? "yes" : "no"} · floors: {floors}
                </p>
              </div>
            </div>
          </Section>

          <Section
            id="pills"
            title="Status pills"
            description="Pills carry status only. Use the wash background with the matching solid text; the label is always present so colour is never the only signal. Resolution labels stay neutral unless they are accepted with a note."
          >
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-surface p-4">
              {["pass", "fail", "warning", "needs_info", "not_applicable"].map((status) => (
                <StatusPill key={status} status={status} />
              ))}
              <span className="mx-2 h-6 w-px bg-line" aria-hidden="true" />
              {["draft", "checking", "needs_fixes", "ready", "submitted", "query", "approved", "rejected"].map((status) => (
                <StatusPill key={status} status={status} />
              ))}
              <span className="mx-2 h-6 w-px bg-line" aria-hidden="true" />
              <PackStatusPill status="sample" />
              <PackStatusPill status="draft" />
              <PackStatusPill status="notified" />
              <span className="mx-2 h-6 w-px bg-line" aria-hidden="true" />
              <span className="pill pill-neutral">Open</span>
              <span className="pill pill-pass">Fixed</span>
              <span className="pill pill-info">Accepted with note</span>
              <span className="pill pill-warn">Expiring</span>
            </div>
          </Section>

          <Section
            id="kpis"
            title="KPIs"
            description="KPIs show one number with a short label and an optional hint. Numbers are mono and tabular; tone is only set when the value itself has status (open failures, ready projects)."
          >
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <KPI label="Active projects" value="12" hint="4 need attention" />
              <KPI label="Open failures" value="9" tone="fail" hint="Across 5 projects" />
              <KPI label="Ready to submit" value="3" tone="pass" hint="Checklist complete" />
              <KPI label="First-time right" value="68%" tone="warn" hint="Last 12 submissions" />
            </div>
          </Section>

          <Section
            id="tables"
            title="Tables"
            description="Tables use hairline rules, no vertical borders and tabular numerals. Headers are 10–11 px uppercase in ink-2. Right-align measured values and keep units in the header or the cell, not both."
          >
            <div className="overflow-hidden rounded-lg border border-line bg-surface">
              <Table>
                <TableCaption className="px-3 pb-3 text-left text-[11px] text-ink-2">Minimum setbacks from the Bengaluru sample pack (illustrative values).</TableCaption>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-[10px] uppercase tracking-wider text-ink-2">Plot area</TableHead>
                    <TableHead className="text-right text-[10px] uppercase tracking-wider text-ink-2">Front</TableHead>
                    <TableHead className="text-right text-[10px] uppercase tracking-wider text-ink-2">Rear</TableHead>
                    <TableHead className="text-right text-[10px] uppercase tracking-wider text-ink-2">Left</TableHead>
                    <TableHead className="text-right text-[10px] uppercase tracking-wider text-ink-2">Right</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {[
                    ["Up to 120 m²", "1.20 m", "1.00 m", "—", "—"],
                    ["Up to 240 m²", "1.50 m", "1.20 m", "1.00 m", "1.00 m"],
                    ["Up to 600 m²", "2.00 m", "1.50 m", "1.50 m", "1.50 m"],
                    ["Above 600 m²", "3.00 m", "2.00 m", "2.00 m", "2.00 m"],
                  ].map((row) => (
                    <TableRow key={row[0]}>
                      <TableCell className="text-xs text-ink">{row[0]}</TableCell>
                      {row.slice(1).map((cell, index) => (
                        <TableCell key={index} className="text-right font-mono text-xs tabular-nums text-ink">
                          {cell}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Section>

          <Section
            id="tabs"
            title="Tabs"
            description="Tabs switch between views of the same record, not between pages. Keep labels short, put counts in mono after the label, and keep the selected tab underlined or filled with primary. On mobile, tabs scroll horizontally."
          >
            <Tabs defaultValue="summary" className="rounded-lg border border-line bg-surface p-4">
              <TabsList>
                <TabsTrigger value="summary">Summary</TabsTrigger>
                <TabsTrigger value="findings">Findings <span className="ml-1 font-mono text-[10px]">39</span></TabsTrigger>
                <TabsTrigger value="comments">Comments <span className="ml-1 font-mono text-[10px]">2</span></TabsTrigger>
              </TabsList>
              <TabsContent value="summary" className="mt-3 text-sm text-ink-2">
                32 of 39 rules pass. Three failures sit in Setbacks and Parking; one plan value is still missing.
              </TabsContent>
              <TabsContent value="findings" className="mt-3 text-sm text-ink-2">
                Findings are grouped by category, then sorted by severity. Click a row to read the clause, measurements and computed fix.
              </TabsContent>
              <TabsContent value="comments" className="mt-3 text-sm text-ink-2">
                Comments are chronological with author initials and relative dates. Newest first on the check page.
              </TabsContent>
            </Tabs>
          </Section>

          <Section
            id="overlays"
            title="Dialogs & sheets"
            description="Dialogs are for short, focused decisions (approve, compare, create a link). Sheets hold longer side work such as filters or a drawing inspector. Both trap focus, close on Escape and restore focus to the trigger."
          >
            <div className="flex flex-wrap gap-2 rounded-lg border border-line bg-surface p-4">
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline">Open dialog</Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Approve this report?</DialogTitle>
                    <DialogDescription>Approving signs off the report against rule pack v2. Share links can be created afterwards.</DialogDescription>
                  </DialogHeader>
                  <div className="rounded-md border border-line bg-surface-2/50 p-3 text-xs text-ink-2">32 pass · 3 fail · 3 warning · 1 needs info</div>
                  <DialogFooter>
                    <DialogClose asChild>
                      <Button variant="outline">Cancel</Button>
                    </DialogClose>
                    <DialogClose asChild>
                      <Button onClick={() => toast.success("Report approved (demo).")}>Approve report</Button>
                    </DialogClose>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="outline">Open sheet</Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-full sm:max-w-md">
                  <SheetHeader>
                    <SheetTitle>Filter findings</SheetTitle>
                    <SheetDescription>Sheets keep the underlying list in view on desktop and slide over it on mobile.</SheetDescription>
                  </SheetHeader>
                  <div className="space-y-4 px-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="sheet-category">Category</Label>
                      <Select defaultValue="setbacks">
                        <SelectTrigger id="sheet-category" className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="setbacks">Setbacks</SelectItem>
                          <SelectItem value="parking">Parking</SelectItem>
                          <SelectItem value="height">Height</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox id="sheet-fails" defaultChecked />
                      <Label htmlFor="sheet-fails" className="text-sm font-normal">
                        Only show failures
                      </Label>
                    </div>
                  </div>
                  <SheetFooter>
                    <SheetClose asChild>
                      <Button onClick={() => toast.success("Filters applied (demo).")}>Apply filters</Button>
                    </SheetClose>
                  </SheetFooter>
                </SheetContent>
              </Sheet>

              <p className="self-center text-[11px] text-ink-2">Both overlays are keyboard accessible and return focus on close.</p>
            </div>
          </Section>

          <Section
            id="toasts"
            title="Toasts"
            description="Toasts confirm an action after it completes; they never carry the only copy of important information. Keep messages short and specific, and offer an undo action when the change is reversible."
          >
            <div className="flex flex-wrap gap-2 rounded-lg border border-line bg-surface p-4">
              <Button variant="outline" onClick={() => toast.success("Resolution saved for SB-F.")}>
                <Check className="size-4" aria-hidden="true" /> Success
              </Button>
              <Button variant="outline" onClick={() => toast.info("Share link copied to clipboard.")}>
                <Info className="size-4" aria-hidden="true" /> Info
              </Button>
              <Button variant="outline" onClick={() => toast.warning("This pack is a sample. Verify against notified bye-laws.")}>
                <AlertTriangle className="size-4" aria-hidden="true" /> Warning
              </Button>
              <Button variant="outline" onClick={() => toast.error("This report has 3 open failures.")}>
                Error
              </Button>
              <Button
                variant="outline"
                onClick={() =>
                  toast("Comment posted", {
                    description: "You can undo for a few seconds.",
                    action: { label: "Undo", onClick: () => toast.success("Comment removed (demo).") },
                  })
                }
              >
                With action
              </Button>
            </div>
          </Section>

          <Section
            id="states"
            title="Loading, empty & error states"
            description="Every data surface has four states: loading, empty, filtered-empty and error. Loading uses skeletons sized like the content; empty states explain what will appear and offer the next action; errors name the failure and offer a retry."
          >
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-line bg-surface p-4">
                <div className="label-mono mb-2 text-[10px] uppercase tracking-wider text-ink-2">Loading</div>
                <LoadingBlock rows={3} />
              </div>
              <div className="rounded-lg border border-line bg-surface p-4">
                <div className="label-mono mb-2 text-[10px] uppercase tracking-wider text-ink-2">Error</div>
                <ErrorState error={new Error("The rule pack could not be loaded. Check your connection.")} onRetry={() => toast.info("Retry pressed (demo).")} />
              </div>
              <div className="lg:col-span-2">
                <EmptyState
                  icon={<Search className="size-6" />}
                  title="No findings match these filters"
                  description="Clear the status, category or search filters to see all findings in this check."
                  action={
                    <Button variant="outline" onClick={() => toast.success("Filters cleared (demo).")}>
                      Clear filters
                    </Button>
                  }
                />
              </div>
            </div>
          </Section>

          <Section
            id="charts"
            title="Charts"
            description="Charts use the status palette in a fixed order: pass, fail, warn, needs info, N/A. Keep bars thin, grid lines dashed hairlines, and always provide a text summary or table alternative. Never encode status by colour alone."
          >
            <div className="rounded-lg border border-line bg-surface p-4">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">Findings by category</h3>
                <span className="font-mono text-[10px] text-ink-2">sample data</span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={CHART_DATA} margin={{ top: 4, right: 8, bottom: 0, left: -16 }}>
                    <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="2 4" />
                    <XAxis dataKey="category" tick={{ fontSize: 11, fill: "var(--ink-2)" }} axisLine={{ stroke: "var(--line)" }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--ink-2)", fontFamily: "var(--font-mono)" }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ background: "var(--surface)", border: "1px solid var(--line)", borderRadius: 8, fontSize: 12, color: "var(--ink)" }}
                      cursor={{ fill: "var(--surface-2)", opacity: 0.6 }}
                    />
                    <Bar dataKey="pass" name="Pass" stackId="a" fill="var(--pass)" maxBarSize={28} />
                    <Bar dataKey="fail" name="Fail" stackId="a" fill="var(--fail)" maxBarSize={28} />
                    <Bar dataKey="warning" name="Warning" stackId="a" fill="var(--warn)" radius={[3, 3, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-ink-2" aria-label="Chart legend">
                <li className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-pass" aria-hidden="true" />Pass</li>
                <li className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-fail" aria-hidden="true" />Fail</li>
                <li className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-warn" aria-hidden="true" />Warning</li>
              </ul>
              <p className="mt-2 text-[11px] text-ink-2">Text alternative: Setbacks 6 pass / 2 fail / 1 warning; Parking 4 / 1 / 0; Height 3 / 0 / 2; Fire 5 / 0 / 1.</p>
            </div>
          </Section>

          <Section
            id="three"
            title="3D note"
            description="The drawing viewer renders plot, building and floor geometry with WebGL (three.js). 3D is for inspection only: status overlays reuse the same pass/warn/fail tokens with 70% opacity fills and solid outlines, and every 3D finding is also listed in text."
          >
            <div className="grid gap-4 rounded-lg border border-line bg-surface p-4 sm:grid-cols-[200px_minmax(0,1fr)]">
              <svg viewBox="0 0 200 150" role="img" aria-label="Isometric sketch of a plot with a building" className="w-full max-w-[220px] text-ink-2">
                <polygon points="20,110 120,70 180,95 80,135" fill="var(--surface-2)" stroke="var(--line)" strokeWidth="1.5" />
                <polygon points="55,95 95,80 140,98 100,113" fill="var(--primary-wash)" stroke="var(--primary)" strokeWidth="1.5" />
                <polygon points="55,95 95,80 95,55 55,70" fill="var(--surface)" stroke="var(--primary)" strokeWidth="1.5" />
                <polygon points="95,80 140,98 140,73 95,55" fill="var(--surface-2)" stroke="var(--primary)" strokeWidth="1.5" />
                <line x1="20" y1="120" x2="80" y2="145" stroke="var(--fail)" strokeWidth="2" strokeDasharray="4 3" />
                <text x="84" y="148" fontSize="9" fill="var(--fail)" fontFamily="var(--font-mono)">setback fail</text>
              </svg>
              <div className="space-y-2 text-xs leading-relaxed text-ink-2">
                <p className="font-medium text-ink">Rules for 3D surfaces</p>
                <ul className="list-disc space-y-1 pl-4">
                  <li>Overlay findings on the matching layer, with a text label and the rule code.</li>
                  <li>Keep the ground plane on paper with a 24 px grid at low opacity.</li>
                  <li>Do not use 3D for text or forms; keep numerals in the 2D panels.</li>
                  <li>Provide a 2D list of the same findings next to the viewer.</li>
                </ul>
                <p>Three.js is used only inside the drawing viewer; the rest of the product stays in 2D so it prints cleanly.</p>
              </div>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
