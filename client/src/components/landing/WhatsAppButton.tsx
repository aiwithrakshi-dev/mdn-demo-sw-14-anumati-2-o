import { MessageCircle } from "lucide-react";
import { DEVELOPER_PHONE_DISPLAY, DEVELOPER_WHATSAPP } from "@/components/DeveloperCredit";

/**
 * Floating WhatsApp contact for the landing page. It sits above the cookie-less
 * footer content and is keyboard reachable; the label carries the full number
 * for screen readers.
 */
export function WhatsAppButton() {
  return (
    <a
      href={DEVELOPER_WHATSAPP}
      target="_blank"
      rel="noreferrer"
      aria-label={`Chat with mydesignnexus on WhatsApp at ${DEVELOPER_PHONE_DISPLAY}`}
      className="fixed bottom-5 right-5 z-40 flex h-12 items-center gap-2 rounded-full bg-[#25D366] px-4 text-sm font-semibold text-[#0b3d22] shadow-lg shadow-black/20 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#25D366] focus-visible:ring-offset-2"
    >
      <MessageCircle className="size-5" aria-hidden="true" />
      <span className="hidden sm:inline">WhatsApp</span>
    </a>
  );
}
