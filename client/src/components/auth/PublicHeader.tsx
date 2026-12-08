import { Link, NavLink } from "react-router-dom";
import { Logo } from "./Brand";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/85">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-5">
          <Logo />
          <nav aria-label="Public" className="hidden items-center gap-4 text-sm sm:flex">
            <NavLink
              to="/rule-packs"
              end
              className={({ isActive }) =>
                cn(
                  "rounded-sm underline-offset-4 hover:text-ink hover:underline",
                  isActive ? "font-medium text-ink" : "text-ink-2",
                )
              }
            >
              Rule packs
            </NavLink>
          </nav>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm">
            <Link to="/signup">Start free</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
