import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Database, FileSearch, Mail, MessageSquare, Plug, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { SAMPLE_BANNER } from "@shared/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingBlock, ErrorState, SampleBanner } from "@/components/product/common";
import type { EkhataResult, IntegrationKind, IntegrationsResponse } from "./types";
import { DefinitionList, InfoNote, SettingsCard } from "./ui";

const KIND_META: Record<IntegrationKind, { label: string; description: string; icon: typeof Plug }> = {
  authority_portal: {
    label: "Authority portal",
    description: "Would push submission envelopes to BBMP/BDA. In this demo nothing leaves Anumati.",
    icon: ShieldCheck,
  },
  ekhata: {
    label: "e-Khata lookup",
    description: "Fetches owner, property and tax details from a khata number. Returns simulated records.",
    icon: FileSearch,
  },
  email: {
    label: "Email",
    description: "Sends invitations, reports and reminders. Demo mode writes them to a local outbox.",
    icon: Mail,
  },
  whatsapp: {
    label: "WhatsApp",
    description: "Optional client updates. Not connected to a real number in the demo.",
    icon: MessageSquare,
  },
};

export function IntegrationsSection() {
  const { can } = useAuth();
  const query = useQuery({ queryKey: ["settings", "integrations"], queryFn: () => api<IntegrationsResponse>("/integrations") });
  const [khata, setKhata] = useState("");
  const [khataError, setKhataError] = useState<string | null>(null);
  const [result, setResult] = useState<EkhataResult | null>(null);
  const canLookup = can("projects.write");

  const lookup = useMutation({
    mutationFn: () => api<EkhataResult>("/integrations/ekhata-lookup", { method: "POST", body: { khataNumber: khata.trim() } }),
    onSuccess: (data) => {
      setResult(data);
      toast.success("Khata record returned (simulated)");
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "The lookup failed."),
  });

  if (query.isLoading) return <LoadingBlock rows={4} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const items = query.data!.items;
  const outbox = query.data!.outbox;

  return (
    <div className="space-y-5">
      <SettingsCard
        title="Connections"
        description="All connections in this demo are simulated. Connecting or disconnecting services is not available in this build."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          {(["authority_portal", "ekhata", "email", "whatsapp"] as IntegrationKind[]).map((kind) => {
            const integration = items.find((i) => i.kind === kind);
            const meta = KIND_META[kind];
            const Icon = meta.icon;
            const connected = integration?.status === "connected";
            return (
              <div key={kind} className="flex flex-col rounded-lg border border-line bg-surface p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex size-8 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-2">
                      <Icon className="size-4" />
                    </span>
                    <div>
                      <div className="text-sm font-semibold text-ink">{meta.label}</div>
                      <div className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">
                        {integration?.settings?.label ?? kind}
                      </div>
                    </div>
                  </div>
                  <span className={connected ? "pill pill-pass" : "pill pill-neutral"}>
                    {connected ? "Connected" : "Not connected"}
                  </span>
                </div>
                <p className="mt-3 flex-1 text-xs leading-relaxed text-ink-2">{meta.description}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {integration?.simulated && <span className="pill pill-warn">Demo values</span>}
                  <Button
                    size="sm"
                    variant="outline"
                    className="ml-auto"
                    disabled
                    title="Connection changes are not supported by this API build"
                  >
                    {connected ? "Disconnect" : "Connect"}
                  </Button>
                </div>
              </div>
            );
          })}
          <div className="flex flex-col rounded-lg border border-dashed border-line bg-surface/60 p-4 sm:col-span-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex size-8 items-center justify-center rounded-md border border-line bg-surface-2 text-ink-2">
                  <Database className="size-4" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-ink">Object storage</div>
                  <div className="label-mono text-[10px] uppercase tracking-[0.12em] text-ink-2">Manus object storage</div>
                </div>
              </div>
              <span className="pill pill-neutral">Managed</span>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-2">
              Drawing files and report PDFs are stored in managed object storage. Per-workspace storage settings are not
              configurable from this build.
            </p>
          </div>
        </div>
      </SettingsCard>

      <SettingsCard
        title="e-Khata lookup"
        description="Enter a khata number to fetch the property record used to pre-fill plan data. Records are simulated."
      >
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-start"
          onSubmit={(event) => {
            event.preventDefault();
            if (khata.trim().length < 4) {
              setKhataError("Enter a khata number with at least 4 characters.");
              return;
            }
            setKhataError(null);
            lookup.mutate();
          }}
        >
          <div className="min-w-0 flex-1 sm:max-w-sm">
            <label htmlFor="khata-number" className="text-sm font-medium text-ink">
              Khata number
            </label>
            <Input
              id="khata-number"
              className="mt-1 font-mono"
              placeholder="e.g. KH-1234-5678"
              value={khata}
              onChange={(event) => setKhata(event.target.value)}
              aria-invalid={Boolean(khataError)}
              disabled={!canLookup || lookup.isPending}
            />
            {khataError && (
              <p role="alert" className="mt-1 text-xs text-fail">
                {khataError}
              </p>
            )}
          </div>
          <Button
            type="submit"
            className="sm:mt-6"
            disabled={!canLookup || lookup.isPending}
            title={canLookup ? undefined : "Your role cannot run lookups (projects.write required)"}
          >
            {lookup.isPending ? "Looking up…" : "Look up"}
          </Button>
        </form>

        {result ? (
          <div className="mt-5 rounded-lg border border-line bg-surface-2/40 p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-ink">Record for {result.khataNumber}</h3>
              <span className="pill pill-warn">Simulated record</span>
            </div>
            <DefinitionList
              items={[
                { label: "Owner", value: result.owner },
                { label: "Property ID", value: <span className="font-mono text-[12px]">{result.property}</span> },
                { label: "Plot area", value: `${result.areaSqm.toLocaleString("en-IN")} m²` },
                { label: "Zone", value: result.zone },
                { label: "Property tax", value: <span className="pill pill-pass">{result.taxStatus}</span> },
                { label: "Source", value: "Simulated e-Khata service" },
              ]}
            />
            <p className="mt-3 text-xs text-ink-2">
              Khata records do not include khata dues or dimensions in this build; enter setbacks and plot dimensions in the
              project's plan data. Always attach the latest e-Khata PDF to the project documents.
            </p>
          </div>
        ) : (
          <p className="mt-4 text-sm text-ink-2">No lookup yet. Results appear here and are not saved to a project.</p>
        )}
        <div className="mt-4">
          <SampleBanner>{SAMPLE_BANNER} The e-Khata lookup is simulated and is not an official khata extract.</SampleBanner>
        </div>
      </SettingsCard>

      <SettingsCard title="Message outbox" description="Emails and messages the app would have sent. Everything is simulated.">
        {outbox.length === 0 ? (
          <p className="text-sm text-ink-2">The outbox is empty. Invitations and reminders will appear here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Channel</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">To</th>
                  <th className="py-2 pr-3 text-xs font-medium uppercase tracking-wider text-ink-2">Subject</th>
                  <th className="py-2 text-xs font-medium uppercase tracking-wider text-ink-2">Queued</th>
                </tr>
              </thead>
              <tbody>
                {outbox.slice(0, 8).map((message) => (
                  <tr key={message.id} className="border-b border-line/70 last:border-b-0">
                    <td className="py-2 pr-3">
                      <span className="pill pill-neutral capitalize">{message.channel}</span>
                    </td>
                    <td className="max-w-[180px] truncate py-2 pr-3 text-ink-2">{message.recipient}</td>
                    <td className="max-w-[260px] truncate py-2 pr-3 text-ink">{message.subject ?? "—"}</td>
                    <td className="whitespace-nowrap py-2 text-xs text-ink-2">{formatDateTime(message.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4">
          <InfoNote>No email is sent outside Anumati. Demo invitations show a copyable link instead.</InfoNote>
        </div>
      </SettingsCard>
    </div>
  );
}
