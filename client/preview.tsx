import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, useLocation } from "react-router-dom";
import { AuthProvider } from "@/lib/auth";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import Landing from "@/pages/public/Landing";
import Legal from "@/pages/public/Legal";
import NotFound from "@/pages/NotFound";
import "./src/index.css";

const queryClient = new QueryClient();

function PreviewSwitch() {
  const location = useLocation();
  const page = new URLSearchParams(location.search).get("page");
  if (page === "privacy") return <Legal kind="privacy" />;
  if (page === "terms") return <Legal kind="terms" />;
  if (page === "404") return <NotFound />;
  return <Landing />;
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light" switchable>
        <AuthProvider>
          <TooltipProvider>
            <PreviewSwitch />
          </TooltipProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </BrowserRouter>,
);
