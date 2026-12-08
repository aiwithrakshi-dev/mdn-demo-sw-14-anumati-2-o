import { MessageCircle, Phone } from "lucide-react";
import { cn } from "@/lib/utils";

export const DEVELOPER_NAME = "mydesignnexus";
export const DEVELOPER_URL = "https://www.mydesignnexus.in/";
export const DEVELOPER_PHONE_DISPLAY = "+91 8861 241984";
export const DEVELOPER_PHONE_TEL = "tel:+918861241984";
export const DEVELOPER_WHATSAPP =
  "https://wa.me/918861241984?text=Hi%20mydesignnexus%2C%20I%27d%20like%20to%20know%20more%20about%20Anumati.";

/**
 * Credit line shown in every public, auth, app and admin layout.
 * The visible text and the link target are also used in the video watermark.
 */
export function DeveloperCredit({ className }: { className?: string }) {
  return (
    <div className={cn("space-y-1 text-[11px] leading-5 text-ink-2", className)}>
      <p>
        Design and developed by{" "}
        <a
          href={DEVELOPER_URL}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-ink underline-offset-4 transition-colors hover:text-primary hover:underline"
        >
          {DEVELOPER_NAME}
        </a>
        <span aria-hidden="true" className="mx-1.5 text-line">
          ·
        </span>
        <a
          href={DEVELOPER_URL}
          target="_blank"
          rel="noreferrer"
          className="underline-offset-4 transition-colors hover:text-primary hover:underline"
        >
          www.mydesignnexus.in
        </a>
      </p>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5">
          <MessageCircle className="size-3 text-[#25D366]" aria-hidden="true" />
          Contact us on WhatsApp
        </span>
        <a
          href={DEVELOPER_WHATSAPP}
          target="_blank"
          rel="noreferrer"
          className="tnum font-medium text-ink underline-offset-4 transition-colors hover:text-primary hover:underline"
          aria-label={`Contact mydesignnexus on WhatsApp at ${DEVELOPER_PHONE_DISPLAY}`}
        >
          {DEVELOPER_PHONE_DISPLAY}
        </a>
        <span aria-hidden="true" className="text-line">
          |
        </span>
        <a
          href={DEVELOPER_PHONE_TEL}
          className="tnum inline-flex items-center gap-1.5 underline-offset-4 transition-colors hover:text-primary hover:underline"
        >
          <Phone className="size-3" aria-hidden="true" />
          Call {DEVELOPER_PHONE_DISPLAY}
        </a>
      </p>
    </div>
  );
}
