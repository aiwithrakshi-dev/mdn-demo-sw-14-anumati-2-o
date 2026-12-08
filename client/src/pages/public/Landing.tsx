import { lazy, Suspense, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Lenis from "lenis";
import {
  ArrowRight,
  Check,
  FileCheck2,
  GitCompare,
  History,
  Link2,
  Lock,
  Ruler,
  ScanLine,
  ShieldCheck,
  Upload,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { WhatsAppButton } from "@/components/landing/WhatsAppButton";
import { Axonometric } from "@/components/landing/Axonometric";
import { WalkthroughVideo } from "@/components/landing/WalkthroughVideo";
import { api, qk } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { PACK_STATUS_LABEL, PRECHECK_DISCLAIMER, SAMPLE_BANNER } from "@shared/constants";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const Scene = lazy(() => import("@/components/landing/Scene"));

/* ------------------------------------------------------------------ data */

type PublicPack = {
  id: string;
  name: string;
  version: number;
  status: string;
  effectiveFrom: string;
  applicationType?: string;
  jurisdiction: string;
  authority?: string;
  projectCount?: number;
  ruleCount?: number;
};

const FALLBACK_PACKS: PublicPack[] = [
  {
    id: "demo-bbmp",
    name: "BBMP Residential — Bengaluru",
    version: 2,
    status: "sample",
    effectiveFrom: "2026-04-01",
    jurisdiction: "Bengaluru (BBMP)",
    authority: "Bruhat Bengaluru Mahanagara Palike",
  },
  {
    id: "demo-mcc",
    name: "MCC Residential — Mysuru",
    version: 1,
    status: "sample",
    effectiveFrom: "2026-04-01",
    jurisdiction: "Mysuru (MCC)",
    authority: "Mysuru City Corporation",
  },
  {
    id: "demo-hsn",
    name: "CMC Residential — Hassan",
    version: 1,
    status: "sample",
    effectiveFrom: "2026-04-01",
    jurisdiction: "Hassan (CMC)",
    authority: "Hassan City Municipal Council",
  },
];

const STEPS = [
  {
    title: "Upload the drawing",
    text: "Drop in a DXF, or a PDF plan for tracing. Layers, units and the title block come along with it.",
    icon: Upload,
  },
  {
    title: "Calibrate and measure",
    text: "Set the scale once, then measure setbacks, footprint, floor area, height and parking from the geometry.",
    icon: Ruler,
  },
  {
    title: "Check against a rule pack",
    text: "Every clause is evaluated against the pack version pinned to the project, with tolerances shown.",
    icon: ScanLine,
  },
  {
    title: "Fix every finding",
    text: "Each fail carries the clause, the measured value, the allowed value and a suggested fix.",
    icon: FileCheck2,
  },
  {
    title: "Export and track",
    text: "Download the report PDF, share a read-only link, and record queries and outcomes until approval.",
    icon: History,
  },
];

const ENVELOPE_ROWS = [
  { label: "Front setback", value: "3.00 m", note: "Measured from the plot line to the building face." },
  { label: "Side setbacks", value: "2.00 m", note: "Each side, above the plinth." },
  { label: "Maximum height", value: "10.00 m", note: "From ground level to the top of the parapet." },
  { label: "FAR", value: "1.75", note: "Total counted floor area divided by plot area." },
  { label: "Parking", value: "1 / 100 m²", note: "Of counted floor area, rounded up." },
];

const TEAM_FEATURES = [
  {
    title: "Roles that fit a studio",
    text: "Owner, architect, drafter and reviewer. Drafters measure, reviewers resolve, owners approve and share.",
    icon: Users,
  },
  {
    title: "Revisions and diffs",
    text: "Each re-check is kept as a revision. Compare two checks to see what was fixed and what is new.",
    icon: GitCompare,
  },
  {
    title: "Audit trail",
    text: "Uploads, measurement edits, accepted findings and report approvals are recorded against a person and a time.",
    icon: History,
  },
  {
    title: "Share links",
    text: "Send the client or consultant a read-only report with an expiry date and a revoke button.",
    icon: Link2,
  },
];

const TRUST_POINTS = [
  "Every firm's projects, drawings and reports live in a separate tenant; one firm never sees another's work.",
  "Role permissions are enforced on the server for every request, not hidden in the interface.",
  "Session cookies are HTTP-only and expire; signing out clears the session on the server too.",
  "Sample rule packs are labelled. Values are illustrative until a notified version is published.",
  "No payment is collected, and nothing is submitted to a government portal by this app.",
];

const QUOTES = [
  {
    quote:
      "The rear setback on a 30 × 40 corner plot is where our plans used to come back. Now we see the shortfall before the sheet leaves the studio.",
    name: "Meera Krishnan",
    firm: "Rangoli Architects",
    city: "Bengaluru",
  },
  {
    quote:
      "I check a plan in about the time it used to take to photocopy the bylaws and mark clauses with a pencil. The clause reference next to each finding is the part I trust.",
    name: "Suhas Gowda",
    firm: "Kalasa Consultants",
    city: "Mysuru",
  },
  {
    quote:
      "Our drafters measure, I review, and the owner approves the report. The audit trail means nobody has to ask who changed the floor area.",
    name: "Farah Siddiqui",
    firm: "Nirmaan Builders",
    city: "Hassan",
  },
];

const PACK_TONE: Record<string, string> = {
  notified: "pill-pass",
  draft: "pill-warn",
  sample: "pill-neutral",
};

/* ------------------------------------------------------------------ helpers */

function SectionHeading({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <div className="label-mono flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-ink-2">
        <span className="inline-block size-1.5 bg-primary" aria-hidden="true" />
        {eyebrow}
      </div>
      <h2 className="mt-3 max-w-2xl text-[clamp(26px,3.4vw,34px)] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
        {title}
      </h2>
      {description && <p className="mt-3 max-w-2xl text-[15px] leading-6 text-ink-2">{description}</p>}
    </div>
  );
}

function PackCard({ pack, ruleCount }: { pack: PublicPack; ruleCount?: number }) {
  const status = PACK_STATUS_LABEL[pack.status as keyof typeof PACK_STATUS_LABEL] ?? pack.status;
  return (
    <article className="flex flex-col rounded-lg border border-line bg-surface p-5 transition-colors hover:border-ink-2/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="label-mono text-[11px] uppercase tracking-[0.12em] text-ink-2">
            {pack.jurisdiction}
          </div>
          <h3 className="mt-1 text-[17px] font-semibold leading-6 text-ink">{pack.name}</h3>
        </div>
        <span className={`pill ${PACK_TONE[pack.status] ?? "pill-neutral"} shrink-0`}>{status}</span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4">
        <div>
          <dt className="label-mono text-[10px] uppercase tracking-[0.1em] text-ink-2">Version</dt>
          <dd className="tnum font-mono text-sm text-ink">v{pack.version}</dd>
        </div>
        <div>
          <dt className="label-mono text-[10px] uppercase tracking-[0.1em] text-ink-2">Rules</dt>
          <dd className="tnum font-mono text-sm text-ink">
            {ruleCount === undefined ? "—" : ruleCount}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="label-mono text-[10px] uppercase tracking-[0.1em] text-ink-2">Effective from</dt>
          <dd className="tnum font-mono text-sm text-ink">{formatDate(pack.effectiveFrom)}</dd>
        </div>
      </dl>

      <Link
        to={`/rule-packs/${pack.id}`}
        className="mt-4 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline"
      >
        Open pack <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </article>
  );
}

function PackSkeleton() {
  return (
    <div className="rounded-lg border border-line bg-surface p-5">
      <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-3 h-5 w-3/4" />
      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="col-span-2 h-8 w-2/3" />
      </div>
    </div>
  );
}

/** Plan diagram for the envelope section: plot, allowed building line, setbacks. */
function EnvelopePlan() {
  return (
    <svg
      viewBox="0 0 360 280"
      role="img"
      aria-labelledby="plan-title plan-desc"
      className="h-auto w-full"
    >
      <title id="plan-title">Plot plan with the allowed building envelope</title>
      <desc id="plan-desc">
        A rectangular plot with a dashed inner rectangle marking the building line: 3 metres at the
        front and rear, 2 metres on each side.
      </desc>
      <defs>
        <pattern id="plan-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="var(--line)" strokeWidth="1" />
        </pattern>
      </defs>

      <rect x="30" y="30" width="300" height="200" fill="var(--surface)" stroke="var(--ink-2)" strokeWidth="1.4" />
      <rect x="66" y="70" width="228" height="140" fill="var(--primary-wash)" stroke="var(--primary)" strokeWidth="1.3" strokeDasharray="6 4" />
      <rect x="78" y="82" width="204" height="116" fill="url(#plan-hatch)" stroke="var(--ink-2)" strokeWidth="1" />

      <g stroke="var(--ink-2)" strokeWidth="1">
        <line x1="30" y1="16" x2="30" y2="44" />
        <line x1="66" y1="16" x2="66" y2="44" />
        <line x1="30" y1="24" x2="66" y2="24" />
        <line x1="330" y1="70" x2="352" y2="70" />
        <line x1="330" y1="210" x2="352" y2="210" />
        <line x1="342" y1="70" x2="342" y2="210" />
      </g>

      <g className="label-mono" fontSize="10" fill="var(--ink-2)">
        <text x="38" y="12">3.0 m</text>
        <text x="168" y="52" textAnchor="middle" fill="var(--primary)">ALLOWED BUILDING LINE</text>
        <text x="356" y="144" transform="rotate(-90 356 144)" textAnchor="middle">2.0 m</text>
        <text x="180" y="252" textAnchor="middle">ROAD · 9.0 m RIGHT OF WAY</text>
      </g>
    </svg>
  );
}

/* ------------------------------------------------------------------ page */

export default function Landing() {
  const rootRef = useRef<HTMLDivElement>(null);

  /* Smooth scrolling, this page only. */
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      duration: 1.05,
      smoothWheel: true,
      // Sections carry scroll-mt-24; an extra Lenis offset would double the gap.
      anchors: { offset: 0 },
      respectReducedMotion: true,
    });
    const onScroll = () => ScrollTrigger.update();
    lenis.on("scroll", onScroll);
    // Lenis ships with autoRaf off, so it must be stepped by the GSAP ticker;
    // without this it cancels wheel events but never moves the page.
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    ScrollTrigger.refresh();
    return () => {
      gsap.ticker.remove(tick);
      lenis.off("scroll", onScroll);
      lenis.destroy();
    };
  }, []);

  /* Entrance and reveal animations. Content stays visible without JS or motion. */
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
          gsap.from(el, {
            y: 14,
            opacity: 0,
            duration: 0.6,
            ease: "power2.out",
            scrollTrigger: { trigger: el, start: "top 90%", once: true },
          });
        });
        gsap.utils.toArray<HTMLElement>("[data-rule]").forEach((el) => {
          gsap.from(el, {
            scaleX: 0,
            transformOrigin: "left center",
            duration: 0.8,
            ease: "power2.out",
            scrollTrigger: { trigger: el, start: "top 92%", once: true },
          });
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  const packsQuery = useQuery({
    queryKey: qk.packs,
    queryFn: () => api<{ items: PublicPack[] }>("/rule-packs"),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const livePacks = packsQuery.data?.items ?? [];
  const featured = livePacks.slice(0, 3);
  const usingFallback = packsQuery.isError || (!packsQuery.isLoading && featured.length === 0);
  const cards = usingFallback ? FALLBACK_PACKS : featured;

  const detailQueries = useQueries({
    queries: cards.map((pack) => ({
      queryKey: qk.pack(pack.id),
      queryFn: () => api<{ rules: unknown[] }>(`/rule-packs/${pack.id}`),
      staleTime: 5 * 60_000,
      retry: false,
      enabled: !usingFallback,
    })),
  });

  return (
    <div ref={rootRef} className="min-h-screen bg-paper text-ink">
      <SiteHeader anchors />
      <main id="main">
        {/* ------------------------------------------------------------ hero */}
        <section className="relative overflow-hidden border-b border-line">
          <div className="grid-paper pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="container relative grid items-center gap-10 py-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:py-16">
            <div>
              <div data-reveal className="label-mono flex items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-ink-2">
                <span className="inline-block size-1.5 bg-primary" aria-hidden="true" />
                Karnataka building plan pre-check
              </div>
              <h1
                data-reveal
                className="mt-4 text-[clamp(40px,6.2vw,56px)] font-bold leading-[1.02] tracking-[-0.035em] text-ink"
              >
                Get it right before you submit.
              </h1>
              <p data-reveal className="mt-5 max-w-xl text-[17px] leading-7 text-ink-2">
                Anumati measures your DXF or PDF plans against versioned jurisdiction rule packs —
                setbacks, FAR, height, parking, open space — and shows every finding against the clause
                it comes from. Before the plan reaches the authority.
              </p>

              <div data-reveal className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button asChild className="h-12 px-6 text-[15px]">
                  <Link to="/signup">
                    Start a pre-check <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-12 border-line px-6 text-[15px]">
                  <Link to="/login">Sign in</Link>
                </Button>
              </div>

              <p data-reveal className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-2">
                <span className="label-mono uppercase tracking-[0.1em]">Pre-check, not approval.</span>
                <span aria-hidden="true" className="hidden h-3 w-px bg-line sm:block" />
                <span>Demo workspace included. No card needed.</span>
              </p>

              <dl
                data-reveal
                className="mt-8 grid max-w-lg grid-cols-2 gap-x-6 gap-y-3 border-t border-line pt-5 sm:grid-cols-4"
              >
                {[
                  { term: "Input", detail: "DXF · PDF" },
                  { term: "Rule packs", detail: "Versioned" },
                  { term: "Findings", detail: "Clause-linked" },
                  { term: "Access", detail: "Role-based" },
                ].map((item) => (
                  <div key={item.term}>
                    <dt className="label-mono text-[10px] uppercase tracking-[0.1em] text-ink-2">
                      {item.term}
                    </dt>
                    <dd className="mt-0.5 text-sm font-medium text-ink">{item.detail}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <figure data-reveal className="relative">
              <div className="relative overflow-hidden rounded-lg border border-line bg-surface">
                <span className="pointer-events-none absolute left-2 top-2 z-10 size-4 border-l border-t border-ink-2/50" aria-hidden="true" />
                <span className="pointer-events-none absolute right-2 top-2 z-10 size-4 border-r border-t border-ink-2/50" aria-hidden="true" />
                <span className="pointer-events-none absolute bottom-2 left-2 z-10 size-4 border-b border-l border-ink-2/50" aria-hidden="true" />
                <span className="pointer-events-none absolute bottom-2 right-2 z-10 size-4 border-b border-r border-ink-2/50" aria-hidden="true" />
                <div className="h-[330px] w-full sm:h-[420px] lg:h-[500px]">
                  <Suspense fallback={<Axonometric className="h-full w-full p-2" />}>
                    <Scene className="h-full w-full" />
                  </Suspense>
                </div>
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden sm:block">
                  <div className="absolute left-4 top-4 border-l-2 border-ink-2/60 pl-2">
                    <div className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Plot</div>
                    <div className="tnum font-mono text-xs text-ink">30.0 × 18.0 m</div>
                  </div>
                  <div className="absolute right-4 top-4 border-r-2 border-primary/70 pr-2 text-right">
                    <div className="label-mono text-[10px] uppercase tracking-[0.12em] text-primary">Envelope</div>
                    <div className="tnum font-mono text-xs text-ink">10.0 m · FAR 1.75</div>
                  </div>
                  <div className="absolute bottom-4 left-4 border-l-2 border-fail/70 pl-2">
                    <div className="label-mono text-[10px] uppercase tracking-[0.12em] text-fail">Fail</div>
                    <div className="tnum font-mono text-xs text-ink">Floor 2 · +0.6 m into setback</div>
                  </div>
                </div>
              </div>
              <figcaption className="label-mono mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] uppercase tracking-[0.1em] text-ink-2">
                <span>Fig. 01 — plot, allowed envelope, massing</span>
                <span>Sample values</span>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* ------------------------------------------------------ walkthrough */}
        <section aria-label="Narrated product walkthrough" className="border-b border-line">
          <div className="container py-14 lg:py-20">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div data-reveal>
                <SectionHeading
                  eyebrow="Narrated walkthrough"
                  title="Watch a drawing become a checked, shareable report."
                  description="The same flow a studio runs on every revision: open the project, run the pre-check, read each finding against its clause, then share the approved report with the client."
                />
              </div>
              <dl
                data-reveal
                className="grid shrink-0 grid-cols-3 gap-x-8 gap-y-2 border-t border-line pt-4 lg:border-t-0 lg:pt-0"
              >
                {[
                  { term: "Runtime", detail: "1:25" },
                  { term: "Captions", detail: "On" },
                  { term: "Audio", detail: "Narration" },
                ].map((item) => (
                  <div key={item.term}>
                    <dt className="label-mono text-[10px] uppercase tracking-[0.1em] text-ink-2">
                      {item.term}
                    </dt>
                    <dd className="tnum mt-0.5 text-sm font-medium text-ink">{item.detail}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div data-reveal className="mt-8">
              <WalkthroughVideo />
            </div>

            <ol className="mt-8 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  time: "0:00",
                  title: "Introduction",
                  text: "What Anumati measures, and why it happens before the plan reaches the authority.",
                },
                {
                  time: "0:11",
                  title: "Dashboard",
                  text: "Active projects, open failures and the checks that need attention, in one view.",
                },
                {
                  time: "0:20",
                  title: "Run the pre-check",
                  text: "The latest revision is measured against the rule pack version pinned to the project.",
                },
                {
                  time: "0:29",
                  title: "Read every finding",
                  text: "Each fail shows its clause, the measured value, the allowed value and a computed fix.",
                },
                {
                  time: "0:41",
                  title: "Revisions and diff",
                  text: "Re-check after edits, then compare revisions to see what was fixed and what is new.",
                },
                {
                  time: "0:48",
                  title: "Document checklist",
                  text: "Missing, expiring and expired items block submission until the file is complete.",
                },
                {
                  time: "0:56",
                  title: "Submission and queries",
                  text: "Record the submission, follow the decision and answer queries on the audit trail.",
                },
                {
                  time: "1:05",
                  title: "Report and share link",
                  text: "Approve, export the PDF and create a read-only link with an expiry date and view count.",
                },
                {
                  time: "1:14",
                  title: "Team and rule packs",
                  text: "Roles, versioned rule packs and workspace activity keep the whole studio aligned.",
                },
              ].map((step) => (
                <li key={step.time} className="bg-paper p-5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="label-mono text-[10px] uppercase tracking-[0.12em] text-primary">
                      {step.title}
                    </span>
                    <span className="tnum font-mono text-[11px] text-ink-2">{step.time}</span>
                  </div>
                  <p className="mt-2 text-[13px] leading-5 text-ink-2">{step.text}</p>
                </li>
              ))}
            </ol>

            <p data-reveal className="mt-4 text-xs leading-5 text-ink-2">
              {PRECHECK_DISCLAIMER}
            </p>
          </div>
        </section>

        {/* --------------------------------------------------------- problem */}
        <section className="border-b border-line">
          <div className="container py-14 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
              <div data-reveal>
                <SectionHeading
                  eyebrow="The problem"
                  title="Approvals fail on details you can measure."
                  description="A plan can be beautifully drawn and still be returned, because the reasons for return are numbers: a setback, a floor area ratio, a stair width. Anumati checks those numbers while the drawing is still yours to change."
                />
              </div>

              <ol className="space-y-0">
                {[
                  {
                    title: "Setbacks are measured, not discussed",
                    text: "A 200 mm shortfall at the rear is a fail, however the drawing reads. The check has to measure the geometry, not the intent.",
                  },
                  {
                    title: "The clause changed last quarter",
                    text: "Rule packs are revised. A plan checked against a superseded version looks correct and is still returned, so every check records the version it used.",
                  },
                  {
                    title: "Fixes arrive as a list, not a drawing",
                    text: "A finding is useful only when the flagged edge, the measured value, the allowed value and the clause are on one screen.",
                  },
                ].map((item, index) => (
                  <li
                    key={item.title}
                    data-reveal
                    className="grid grid-cols-[44px_1fr] gap-4 border-t border-line py-6 last:border-b sm:grid-cols-[56px_1fr]"
                  >
                    <span className="label-mono text-xs text-ink-2 tnum" aria-hidden="true">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <h3 className="text-[17px] font-semibold leading-6 text-ink">{item.title}</h3>
                      <p className="mt-1.5 text-sm leading-6 text-ink-2">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* --------------------------------------------------- how it works */}
        <section id="how-it-works" className="scroll-mt-24 border-b border-line">
          <div className="container py-14 lg:py-20">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between" data-reveal>
              <SectionHeading
                eyebrow="How it works"
                title="Five steps, one sheet at a time."
                description="Upload, calibrate, check, fix, export. The order never changes, and every step leaves a record."
              />
              <p className="label-mono shrink-0 text-[11px] uppercase tracking-[0.1em] text-ink-2">
                Upload → Calibrate → Check → Fix → Export
              </p>
            </div>

            <ol className="mt-10 grid gap-0 lg:grid-cols-5">
              {STEPS.map((step, index) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.title}
                    data-reveal
                    className="relative border-l border-line pb-8 pl-5 last:pb-0 lg:border-l-0 lg:pb-0 lg:pl-0 lg:pr-6"
                  >
                    <span
                      className="absolute -left-[5px] top-1 size-2.5 rotate-45 border border-line bg-paper lg:hidden"
                      aria-hidden="true"
                    />
                    <div className="hidden pb-4 lg:block">
                      <div className="dim-line" data-rule aria-hidden="true" />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="label-mono text-xs text-primary tnum">0{index + 1}</span>
                      <Icon className="size-4 text-ink-2" aria-hidden="true" />
                    </div>
                    <h3 className="mt-2 text-[17px] font-semibold leading-6 text-ink">{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-ink-2">{step.text}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        {/* ----------------------------------------------------- rule packs */}
        <section id="rule-packs" className="scroll-mt-24 border-b border-line bg-surface/40">
          <div className="container py-14 lg:py-20">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between" data-reveal>
              <SectionHeading
                eyebrow="Rule packs"
                title="Versioned, cited, and labelled."
                description="Each pack carries its jurisdiction, the version, the effective date and the clauses it was built from. Checks record the version they ran against, so a re-check after an amendment is a deliberate act."
              />
              <Button asChild variant="outline" className="h-11 shrink-0 border-line">
                <Link to="/rule-packs">
                  Browse all rule packs <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>

            <div className="mt-8">
              <div className="flex items-start gap-2 rounded-md border border-warn/30 bg-warn-wash px-3 py-2 text-xs text-ink">
                <span className="label-mono shrink-0 pt-px text-[10px] uppercase tracking-[0.1em] text-warn">
                  Sample
                </span>
                <span>{SAMPLE_BANNER}</span>
              </div>

              {packsQuery.isLoading ? (
                <div className="mt-4 grid gap-4 md:grid-cols-3" aria-busy="true" aria-label="Loading rule packs">
                  <PackSkeleton />
                  <PackSkeleton />
                  <PackSkeleton />
                </div>
              ) : (
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  {cards.map((pack, index) => {
                    const detail = detailQueries[index]?.data;
                    const ruleCount = usingFallback
                      ? undefined
                      : (pack.ruleCount ?? (Array.isArray(detail?.rules) ? detail.rules.length : undefined));
                    return <PackCard key={pack.id} pack={pack} ruleCount={ruleCount} />;
                  })}
                </div>
              )}

              {usingFallback && (
                <p className="mt-3 text-xs text-ink-2" role="status">
                  Live pack data could not be loaded, so the three demo packs are listed without rule
                  counts. Open a pack to see its current status.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------- envelope */}
        <section id="envelope" className="scroll-mt-24 border-b border-line">
          <div className="container py-14 lg:py-20">
            <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
              <div data-reveal>
                <SectionHeading
                  eyebrow="The envelope"
                  title="The limits are geometric. So is the check."
                  description="Anumati builds the allowed envelope from the plot, the setbacks and the height limit, then tests the massing against it. What is inside passes; what crosses the line is flagged on the drawing."
                />
                <dl className="mt-8 border-t border-line">
                  {ENVELOPE_ROWS.map((row) => (
                    <div
                      key={row.label}
                      className="grid grid-cols-[1fr_auto] items-baseline gap-4 border-b border-line py-3.5"
                    >
                      <dt className="text-sm font-medium text-ink">
                        {row.label}
                        <span className="mt-0.5 block text-xs font-normal text-ink-2">{row.note}</span>
                      </dt>
                      <dd className="tnum font-mono text-sm text-ink">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="label-mono mt-4 text-[11px] uppercase tracking-[0.1em] text-ink-2">
                  Values shown for the sample pack
                </p>
              </div>

              <figure data-reveal className="flex flex-col justify-center rounded-lg border border-line bg-surface p-4 sm:p-6">
                <EnvelopePlan />
                <figcaption className="label-mono mt-4 flex flex-wrap justify-between gap-2 border-t border-line pt-3 text-[11px] uppercase tracking-[0.1em] text-ink-2">
                  <span>Fig. 02 — building line from setbacks</span>
                  <span>Plan view</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- teams */}
        <section className="border-b border-line bg-surface/40">
          <div className="container py-14 lg:py-20">
            <SectionHeading
              eyebrow="Built for teams"
              title="A studio works in drafts. The record should too."
              description="Projects move between the person who draws, the person who checks and the person who signs. Anumati keeps each step attributable."
            />

            <div className="mt-10 grid gap-4 sm:grid-cols-2">
              {TEAM_FEATURES.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    data-reveal
                    className="rounded-lg border border-line bg-surface p-5"
                  >
                    <Icon className="size-5 text-primary" aria-hidden="true" />
                    <h3 className="mt-3 text-[17px] font-semibold text-ink">{feature.title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-ink-2">{feature.text}</p>
                  </div>
                );
              })}
            </div>

            <div data-reveal className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line pt-5 text-xs text-ink-2">
              <span className="label-mono uppercase tracking-[0.1em]">Roles</span>
              {["Owner", "Architect", "Drafter", "Reviewer"].map((role) => (
                <span key={role} className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-pass" aria-hidden="true" /> {role}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- trust */}
        <section className="border-b border-line">
          <div className="container grid gap-10 py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-20">
            <div data-reveal>
              <SectionHeading
                eyebrow="Trust and security"
                title="Your drawings stay your drawings."
                description="Plans, plot data and client documents are the most sensitive files a practice holds. Anumati keeps them inside your firm's workspace and records who touched them."
              />
              <ul className="mt-7 space-y-3">
                {TRUST_POINTS.map((point) => (
                  <li key={point} className="flex gap-3 text-sm leading-6 text-ink-2">
                    <Check className="mt-1 size-4 shrink-0 text-pass" aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div data-reveal className="flex flex-col gap-4">
              <div className="rounded-lg border border-line bg-surface p-6">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
                  <h3 className="text-[17px] font-semibold text-ink">Tenant isolation</h3>
                </div>
                <p className="mt-2 text-sm leading-6 text-ink-2">
                  Every query is scoped to your organisation on the server. Share links are the only
                  exception, and they are token-based, expiring and revocable.
                </p>
                <div className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-xs text-ink-2">
                  <Lock className="size-4" aria-hidden="true" />
                  Session cookie · HTTP-only · cleared on sign-out
                </div>
              </div>

              <div className="rounded-lg border border-fail/30 bg-fail-wash p-5">
                <h3 className="label-mono text-[11px] uppercase tracking-[0.12em] text-fail">
                  Pre-check, not approval
                </h3>
                <p className="mt-2 text-sm leading-6 text-ink">{PRECHECK_DISCLAIMER}</p>
              </div>

              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
                <Link to="/privacy" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
                  Privacy policy
                </Link>
                <Link to="/terms" className="inline-flex min-h-11 items-center font-medium text-primary hover:underline">
                  Terms of use
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* --------------------------------------------------- testimonials */}
        <section className="border-b border-line bg-surface/40">
          <div className="container py-14 lg:py-20">
            <SectionHeading
              eyebrow="From the demo workspace"
              title="What teams say about the pre-check loop."
              description="Illustrative quotes from the three firms seeded in the demo — one each in Bengaluru, Mysuru and Hassan."
            />
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {QUOTES.map((quote) => (
                <figure
                  key={quote.name}
                  data-reveal
                  className="flex h-full flex-col justify-between rounded-lg border border-line bg-surface p-5"
                >
                  <blockquote className="text-[15px] leading-6 text-ink">
                    <span className="label-mono mr-1 text-primary" aria-hidden="true">
                      &ldquo;
                    </span>
                    {quote.quote}
                  </blockquote>
                  <figcaption className="mt-6 border-t border-line pt-4">
                    <div className="text-sm font-medium text-ink">{quote.name}</div>
                    <div className="text-xs text-ink-2">{quote.firm}</div>
                    <div className="label-mono mt-1 text-[10px] uppercase tracking-[0.12em] text-ink-2">
                      {quote.city}
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------- final CTA */}
        <section className="border-b border-line bg-primary-wash">
          <div className="container flex flex-col gap-6 py-12 md:flex-row md:items-center md:justify-between lg:py-16">
            <div data-reveal>
              <h2 className="max-w-xl text-[clamp(26px,3.4vw,34px)] font-semibold leading-[1.15] tracking-[-0.02em] text-ink">
                Measure once. Fix before you submit.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-ink-2">
                Open the demo workspace and check a sample plan against a sample pack in a few minutes.
              </p>
            </div>
            <div data-reveal className="flex flex-col gap-3 sm:flex-row">
              <Button asChild className="h-12 px-6 text-[15px]">
                <Link to="/signup">
                  Start a pre-check <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="h-12 border-primary/30 bg-paper px-6 text-[15px]">
                <Link to="/rule-packs">See the rule packs</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <WhatsAppButton />
      <SiteFooter />
    </div>
  );
}
