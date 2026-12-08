import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "./Logo";

type NavItem = { label: string; hash?: string; to?: string };

function navItems(anchors: boolean): NavItem[] {
  if (anchors) {
    return [
      { label: "How it works", hash: "how-it-works" },
      { label: "Rule packs", hash: "rule-packs" },
      { label: "Envelope", hash: "envelope" },
    ];
  }
  return [
    { label: "How it works", hash: "how-it-works" },
    { label: "Rule packs", to: "/rule-packs" },
    { label: "Envelope", hash: "envelope" },
  ];
}

function hrefFor(item: NavItem, anchors: boolean) {
  if (item.to) return item.to;
  return anchors ? `#${item.hash}` : `/#${item.hash}`;
}

export function SiteHeader({
  anchors = false,
  className,
}: {
  anchors?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const items = navItems(anchors);

  return (
    <header className={className}>
      <div className="sticky top-0 z-40 border-b border-line bg-paper">
        <div className="container flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Logo />
            <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
              {items.map((item) => {
                const href = hrefFor(item, anchors);
                const isExternalPath = Boolean(item.to) || !anchors;
                return isExternalPath && !href.startsWith("#") ? (
                  <Link
                    key={item.label}
                    to={href}
                    className="flex min-h-11 items-center rounded-md px-3 text-sm text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <a
                    key={item.label}
                    href={href}
                    className="flex min-h-11 items-center rounded-md px-3 text-sm text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>
          </div>

          <div className="hidden items-center gap-1 md:flex">
            <Link
              to="/login"
              className="flex min-h-11 items-center rounded-md px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
            >
              Sign in
            </Link>
            <Button asChild className="ml-1 h-11 rounded-md px-4">
              <Link to="/signup">Start a pre-check</Link>
            </Button>
          </div>

          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-md border border-line text-ink transition-colors hover:bg-surface-2 md:hidden"
            aria-expanded={open}
            aria-controls="public-mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
          </button>
        </div>

        {open && (
          <div id="public-mobile-menu" className="border-t border-line bg-paper md:hidden">
            <nav aria-label="Mobile" className="container flex flex-col py-2">
              {items.map((item) => {
                const href = hrefFor(item, anchors);
                const className =
                  "flex min-h-11 items-center rounded-md px-2 text-[15px] text-ink hover:bg-surface-2";
                return href.startsWith("#") ? (
                  <a key={item.label} href={href} className={className} onClick={() => setOpen(false)}>
                    {item.label}
                  </a>
                ) : (
                  <Link key={item.label} to={href} className={className} onClick={() => setOpen(false)}>
                    {item.label}
                  </Link>
                );
              })}
              <Link
                to="/login"
                className="flex min-h-11 items-center rounded-md px-2 text-[15px] text-ink hover:bg-surface-2"
                onClick={() => setOpen(false)}
              >
                Sign in
              </Link>
              <Button asChild className="mt-2 h-11">
                <Link to="/signup" onClick={() => setOpen(false)}>
                  Start a pre-check
                </Link>
              </Button>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
