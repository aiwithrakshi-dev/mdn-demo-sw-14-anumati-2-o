import { CheckCircle2, FileCheck2, Ruler, Share2 } from "lucide-react";
import { APP_TAGLINE } from "@shared/constants";

const PROOF = [
  { icon: Ruler, text: "Setbacks, FAR, coverage and parking checked against the notified bye-laws, clause by clause." },
  { icon: FileCheck2, text: "A document checklist that flags missing, expired and mismatched papers before you file." },
  { icon: Share2, text: "A shareable pre-check report your client can read on a phone, no login needed." },
];

/** Simple axonometric plot + building envelope, drawn as a drafting sheet. */
function EnvelopeDrawing() {
  return (
    <svg
      viewBox="95 25 470 430"
      role="img"
      aria-label="Axonometric drawing of a plot with a building envelope, front setback, building height and plot dimensions marked."
      className="h-auto w-full"
    >
      <defs>
        <pattern id="sheet-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="rgba(180,196,235,0.10)" strokeWidth="0.6" />
        </pattern>
        <marker id="tick" markerWidth="1" markerHeight="7" refX="0.5" refY="3.5" orient="auto">
          <path d="M0 0V7" stroke="rgba(159,176,214,0.8)" strokeWidth="1" />
        </marker>
        <marker id="arrow" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto">
          <path d="M0 0L6 3L0 6Z" fill="rgba(159,176,214,0.85)" />
        </marker>
      </defs>

      <rect x="95" y="25" width="470" height="430" fill="url(#sheet-grid)" />

      {/* north arrow */}
      <g transform="translate(140,64)" stroke="rgba(207,217,240,0.7)" fill="none">
        <circle r="15" strokeWidth="0.8" />
        <path d="M0 -11L4 6L0 2L-4 6Z" fill="rgba(207,217,240,0.8)" stroke="none" />
        <text x="0" y="-20" textAnchor="middle" fontSize="9" fontFamily="var(--font-mono)" fill="rgba(207,217,240,0.7)">
          N
        </text>
      </g>

      {/* plot */}
      <polygon points="150,300 295.5,384 513.7,258 368.2,174" fill="rgba(143,166,245,0.06)" stroke="#8fa6f5" strokeWidth="1.4" />

      {/* setback guides */}
      <g stroke="rgba(143,166,245,0.45)" strokeWidth="0.9" strokeDasharray="3 3" fill="none">
        <path d="M150 300L222.7 300" />
        <path d="M295.5 384L301.6 345.5" />
        <path d="M513.7 258L447 261.5" />
        <path d="M368.2 174L368.2 216" />
        <path d="M222.7 300L301.6 345.5L447 261.5L368.2 216Z" />
      </g>

      {/* building faces */}
      <polygon points="222.7,300 301.6,345.5 301.6,290.9 222.7,245.4" fill="rgba(36,66,168,0.55)" stroke="#b9c7f7" strokeWidth="1.2" strokeLinejoin="round" />
      <polygon points="301.6,345.5 447,261.5 447,206.9 301.6,290.9" fill="rgba(36,66,168,0.32)" stroke="#b9c7f7" strokeWidth="1.2" strokeLinejoin="round" />
      <polygon points="222.7,245.4 301.6,290.9 447,206.9 368.2,161.4" fill="rgba(143,166,245,0.26)" stroke="#d5defb" strokeWidth="1.3" strokeLinejoin="round" />

      {/* front face openings */}
      <g stroke="rgba(213,222,251,0.55)" strokeWidth="0.9" fill="none">
        <path d="M241 268.5V283.5L262 295.5V280.5Z" />
        <path d="M272 285V300L293 312V297Z" />
        <path d="M332 290V305L355 292V277Z" />
        <path d="M372 268V283L395 270V255Z" />
      </g>

      {/* plot dimension: front 12.00 m */}
      <g stroke="rgba(159,176,214,0.8)" strokeWidth="0.9">
        <path d="M134.2 309.1L279.7 393.1" markerStart="url(#tick)" markerEnd="url(#tick)" />
        <path d="M150 300L134.2 309.1" strokeDasharray="2 3" />
        <path d="M295.5 384L279.7 393.1" strokeDasharray="2 3" />
      </g>
      <text x="207" y="371" textAnchor="middle" fontSize="9.5" letterSpacing="1" fontFamily="var(--font-mono)" fill="#9fb0d6" transform="rotate(30 207 371)">
        12.00 m
      </text>

      {/* plot dimension: depth 18.00 m */}
      <g stroke="rgba(159,176,214,0.8)" strokeWidth="0.9">
        <path d="M135.5 291.6L353.7 165.6" markerStart="url(#tick)" markerEnd="url(#tick)" />
        <path d="M150 300L135.5 291.6" strokeDasharray="2 3" />
        <path d="M368.2 174L353.7 165.6" strokeDasharray="2 3" />
      </g>
      <text x="244" y="216" textAnchor="middle" fontSize="9.5" letterSpacing="1" fontFamily="var(--font-mono)" fill="#9fb0d6" transform="rotate(-30 244 216)">
        18.00 m
      </text>

      {/* front setback 3.00 m */}
      <g stroke="rgba(234,179,90,0.9)" strokeWidth="1">
        <path d="M174.2 314L210.6 293" markerStart="url(#arrow)" markerEnd="url(#arrow)" />
      </g>
      <text x="150" y="338" fontSize="9.5" letterSpacing="1" fontFamily="var(--font-mono)" fill="#e9b35a">
        SETBACK 3.00 m
      </text>

      {/* height dimension 8.40 m */}
      <g stroke="rgba(159,176,214,0.8)" strokeWidth="0.9">
        <path d="M210 300L210 245.4" markerStart="url(#tick)" markerEnd="url(#tick)" />
        <path d="M222.7 300L210 300" strokeDasharray="2 3" />
        <path d="M222.7 245.4L210 245.4" strokeDasharray="2 3" />
      </g>
      <text x="204" y="278" textAnchor="end" fontSize="9.5" letterSpacing="1" fontFamily="var(--font-mono)" fill="#9fb0d6">
        8.40 m
      </text>

      {/* status tag */}
      <g transform="translate(452,196)">
        <rect x="0" y="0" width="112" height="22" rx="3" fill="rgba(47,122,62,0.18)" stroke="rgba(108,203,130,0.55)" />
        <circle cx="12" cy="11" r="3" fill="#6ccb82" />
        <text x="22" y="14.5" fontSize="9" letterSpacing="1" fontFamily="var(--font-mono)" fill="#a7e3b4">
          PASS · FAR 1.75
        </text>
      </g>

      {/* title block */}
      <g transform="translate(310,398)" stroke="rgba(207,217,240,0.35)" strokeWidth="0.8" fill="none">
        <rect width="176" height="46" />
        <path d="M0 23H176M116 0V46" />
      </g>
      <g fontSize="7.5" letterSpacing="1" fontFamily="var(--font-mono)" fill="rgba(207,217,240,0.55)">
        <text x="322" y="414">ANUMATI / SHEET A-01</text>
        <text x="322" y="437">PLOT 12 × 18 m · G+2</text>
        <text x="430" y="414">SCALE</text>
        <text x="430" y="437">1:100</text>
      </g>
    </svg>
  );
}

export function DrawingSheet() {
  return (
    <div className="flex h-full flex-col justify-between gap-10 px-10 py-12 xl:px-16">
      <div className="flex items-center justify-between gap-4 text-white/55">
        <span className="label-mono text-[10px] uppercase tracking-[0.2em]">Drawing sheet · Envelope check</span>
        <span className="label-mono flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em]">
          <CheckCircle2 className="size-3.5 text-[#6ccb82]" /> Pre-check
        </span>
      </div>

      <div className="flex flex-1 items-center justify-center">
        <EnvelopeDrawing />
      </div>

      <div className="max-w-lg">
        <h2 className="text-[26px] font-semibold leading-tight tracking-tight text-white xl:text-[32px]">{APP_TAGLINE}</h2>
        <p className="mt-3 text-sm leading-6 text-white/65">
          Every plan is measured against the rule pack, clause by clause, before it reaches the authority desk.
        </p>
        <ul className="mt-7 space-y-3.5 border-t border-white/10 pt-6">
          {PROOF.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-3 text-[13px] leading-5 text-white/75">
              <Icon className="mt-0.5 size-4 shrink-0 text-[#8fa6f5]" aria-hidden="true" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
