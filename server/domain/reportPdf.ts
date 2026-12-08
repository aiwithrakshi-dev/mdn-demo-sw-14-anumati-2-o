import PDFDocument from "pdfkit";
import { PRECHECK_DISCLAIMER, SAMPLE_BANNER, documentTypeLabel } from "../../shared/constants";

export type ReportFinding = {
  ruleCode: string;
  title: string;
  status: string;
  category: string;
  clauseRef: string;
  clauseText: string;
  measured: number | null;
  allowed: number | null;
  unit: string | null;
  explanation: string | null;
  fix: string | null;
};

export type ReportData = {
  firm: string;
  project: string;
  client: string;
  surveyNo: string;
  address: string;
  packName: string;
  packVersion: number;
  packStatus: string;
  generatedAt: Date;
  summary: Record<string, number>;
  findings: ReportFinding[];
  checklist: { title: string; status: string; type: string; expiresOn: string | null }[];
  far: number;
  plotAreaM2: number;
  coveragePct: number;
  setbacks: { front: number; rear: number; left: number; right: number };
};

function fmt(value: number | null, unit: string | null): string {
  if (value === null) return "—";
  if (unit === "mm") return `${(value / 1000).toFixed(2)} m`;
  if (unit === "m2") return `${(value / 1_000_000).toFixed(1)} m²`;
  if (unit === "litre") return `${Math.round(value).toLocaleString("en-IN")} L`;
  if (unit === "ratio") return value.toFixed(2);
  return String(Math.round(value));
}

export function buildReportPdf(data: ReportData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: `${data.project} — pre-submission report` } });
      const chunks: Buffer[] = [];
      doc.on("data", (c: Buffer) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      doc.font("Helvetica-Bold").fontSize(20).fillColor("#1A1A17").text("Pre-submission check report");
      doc.moveDown(0.3);
      doc.font("Helvetica").fontSize(10).fillColor("#5C5A53").text(`${data.firm}  •  Generated ${data.generatedAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`);
      doc.moveDown(1);
      doc.font("Helvetica-Bold").fontSize(15).fillColor("#1A1A17").text(data.project);
      doc.font("Helvetica").fontSize(10).fillColor("#5C5A53").text(`${data.client}  •  Survey no. ${data.surveyNo}`);
      doc.text(data.address || "");
      doc.moveDown(0.6);
      doc.font("Helvetica-Bold").fontSize(10).fillColor("#2442A8").text(`Rule pack: ${data.packName} — version ${data.packVersion} (${data.packStatus})`);
      if (data.packStatus === "sample") {
        doc.font("Helvetica-Oblique").fontSize(9).fillColor("#9A6200").text(SAMPLE_BANNER);
      }
      doc.moveDown(1);

      const counts = ["pass", "fail", "warning", "needs_info", "not_applicable"];
      const boxW = (doc.page.width - 96 - 4 * 8) / 5;
      let x = 48;
      const y = doc.y;
      for (const c of counts) {
        doc.rect(x, y, boxW, 46).strokeColor("#DEDAD0").lineWidth(0.7).stroke();
        doc.font("Helvetica-Bold").fontSize(16).fillColor(c === "fail" ? "#B4321F" : c === "warning" ? "#9A6200" : c === "pass" ? "#2F7A3E" : "#1A1A17").text(String(data.summary[c] ?? 0), x + 8, y + 6);
        doc.font("Helvetica").fontSize(8).fillColor("#5C5A53").text(c.replace("_", " "), x + 8, y + 28);
        x += boxW + 8;
      }
      doc.y = y + 60;

      doc.font("Helvetica-Bold").fontSize(11).fillColor("#1A1A17").text("Measured plan");
      doc.font("Helvetica").fontSize(9.5).fillColor("#5C5A53");
      doc.text(`Plot area ${data.plotAreaM2.toFixed(1)} m²  •  FAR ${data.far.toFixed(2)}  •  Coverage ${data.coveragePct.toFixed(1)} %`);
      doc.text(`Setbacks — front ${fmt(data.setbacks.front, "mm")}, rear ${fmt(data.setbacks.rear, "mm")}, left ${fmt(data.setbacks.left, "mm")}, right ${fmt(data.setbacks.right, "mm")}`);
      doc.moveDown(1);

      doc.font("Helvetica-Bold").fontSize(11).fillColor("#1A1A17").text("Findings that need attention");
      doc.moveDown(0.4);
      const attention = data.findings.filter((f) => f.status === "fail" || f.status === "warning" || f.status === "needs_info");
      if (!attention.length) {
        doc.font("Helvetica").fontSize(9.5).fillColor("#2F7A3E").text("No open failures. Warnings are listed with the condition to be accepted.");
      }
      for (const f of attention.slice(0, 40)) {
        if (doc.y > doc.page.height - 140) doc.addPage();
        doc.font("Helvetica-Bold").fontSize(9.5).fillColor(f.status === "fail" ? "#B4321F" : f.status === "warning" ? "#9A6200" : "#4F5B73")
          .text(`${f.status.replace("_", " ").toUpperCase()}  ${f.ruleCode}  ${f.title}`, { continued: false });
        doc.font("Helvetica").fontSize(9).fillColor("#1A1A17").text(`${f.category}  •  Clause ${f.clauseRef}  •  measured ${fmt(f.measured, f.unit)}  •  allowed ${fmt(f.allowed, f.unit)}`);
        if (f.explanation) doc.font("Helvetica").fontSize(9).fillColor("#5C5A53").text(f.explanation);
        if (f.fix) doc.font("Helvetica-Bold").fontSize(9).fillColor("#2442A8").text(`Fix: ${f.fix}`);
        doc.moveDown(0.5);
      }

      if (doc.y > doc.page.height - 220) doc.addPage();
      doc.moveDown(0.6);
      doc.font("Helvetica-Bold").fontSize(11).fillColor("#1A1A17").text("Document checklist");
      doc.moveDown(0.3);
      for (const c of data.checklist) {
        if (doc.y > doc.page.height - 100) doc.addPage();
        doc.font("Helvetica").fontSize(9).fillColor(c.status === "present" ? "#2F7A3E" : c.status === "missing" ? "#B4321F" : "#9A6200")
          .text(`${c.status.toUpperCase()}  ${c.title} (${documentTypeLabel(c.type)})${c.expiresOn ? ` — expires ${new Date(c.expiresOn).toLocaleDateString("en-IN")}` : ""}`);
      }

      if (doc.y > doc.page.height - 150) doc.addPage();
      doc.moveDown(1);
      doc.font("Helvetica-Bold").fontSize(9).fillColor("#B4321F").text("Pre-check, not an approval");
      doc.font("Helvetica").fontSize(8.5).fillColor("#5C5A53").text(PRECHECK_DISCLAIMER, { width: doc.page.width - 96 });
      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
