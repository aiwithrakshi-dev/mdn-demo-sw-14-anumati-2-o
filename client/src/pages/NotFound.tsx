import { Link } from "react-router-dom";
import { ArrowLeft, FolderOpen, LayoutGrid } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/landing/SiteHeader";
import { SiteFooter } from "@/components/landing/SiteFooter";
import { useAuth } from "@/lib/auth";

export default function NotFound() {
  const { me, loading } = useAuth();
  const signedIn = !loading && Boolean(me?.user);

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <SiteHeader anchors={false} />

      <main id="main" className="flex flex-1 items-center">
        <div className="container py-14 lg:py-20">
          <div className="relative mx-auto max-w-3xl overflow-hidden rounded-lg border border-line bg-surface">
            <div className="grid-paper pointer-events-none absolute inset-0" aria-hidden="true" />
            <span className="pointer-events-none absolute left-3 top-3 size-4 border-l border-t border-ink-2/50" aria-hidden="true" />
            <span className="pointer-events-none absolute right-3 top-3 size-4 border-r border-t border-ink-2/50" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-3 left-3 size-4 border-b border-l border-ink-2/50" aria-hidden="true" />
            <span className="pointer-events-none absolute bottom-3 right-3 size-4 border-b border-r border-ink-2/50" aria-hidden="true" />

            <div className="relative px-6 py-12 sm:px-12 sm:py-16">
              <div className="label-mono flex items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-ink-2">
                <span className="inline-block size-1.5 bg-fail" aria-hidden="true" />
                Error 404 · Sheet not found
              </div>

              <div className="mt-6 flex items-end gap-5">
                <p className="font-mono text-[clamp(64px,14vw,104px)] font-medium leading-[0.85] tracking-[-0.04em] text-ink tnum">
                  404
                </p>
                <div className="mb-2 min-w-0 flex-1">
                  <div className="dim-line" aria-hidden="true" />
                  <p className="label-mono mt-2 text-[10px] uppercase tracking-[0.12em] text-ink-2">
                    Reference not in the drawing set
                  </p>
                </div>
              </div>

              <h1 className="mt-8 text-[clamp(26px,3.6vw,32px)] font-semibold leading-[1.2] tracking-[-0.02em] text-ink">
                This page isn&rsquo;t in the set.
              </h1>
              <p className="mt-3 max-w-xl text-[15px] leading-7 text-ink-2">
                The address may be mistyped, the project may have been deleted, or the link may have
                expired. Check the address, or start again from one of these sheets.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <Button asChild className="h-12 px-5">
                  <Link to="/">
                    <ArrowLeft className="size-4" aria-hidden="true" /> Back to home
                  </Link>
                </Button>
                <Button asChild variant="outline" className="h-12 border-line px-5">
                  <Link to="/rule-packs">
                    <LayoutGrid className="size-4" aria-hidden="true" /> Rule packs
                  </Link>
                </Button>
                {signedIn ? (
                  <Button asChild variant="outline" className="h-12 border-line px-5">
                    <Link to="/app/projects">
                      <FolderOpen className="size-4" aria-hidden="true" /> Your projects
                    </Link>
                  </Button>
                ) : (
                  <Button asChild variant="outline" className="h-12 border-line px-5">
                    <Link to="/login">Sign in</Link>
                  </Button>
                )}
              </div>

              <p className="label-mono mt-8 border-t border-line pt-4 text-[10px] uppercase tracking-[0.12em] text-ink-2">
                Anumati is a pre-check tool, not a government approval
              </p>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
