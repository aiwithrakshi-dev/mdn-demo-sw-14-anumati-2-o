import Drawing from "dxf-writer";
import PDFDocument from "pdfkit";
import type { Point } from "../../shared/constants";

const COLORS: Record<string, number> = {
  PLOT: 7, BUILDING: 5, FLOOR_1: 3, FLOOR_2: 4, FLOOR_3: 6, FLOOR_4: 1, PARKING: 2, SECTION: 7,
};

export function buildDxf(layers: Record<string, Point[][]>): string {
  const d = new Drawing();
  d.setUnits("Millimeters");
  for (const [name, polys] of Object.entries(layers)) {
    const layerName = name.toUpperCase();
    d.addLayer(layerName, COLORS[layerName] ?? 7, "CONTINUOUS");
    d.setActiveLayer(layerName);
    for (const poly of polys) d.drawPolyline(poly.map((p) => ({ x: p.x, y: p.y })), true);
  }
  return d.toDxfString();
}

export type SheetSpec = {
  title: string;
  firm: string;
  surveyNo: string;
  plot: Point[];
  building: Point[];
  scaleDenominator?: number;
};

export function buildPdf(spec: SheetSpec): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A3", margin: 40, info: { Title: spec.title } });
      const chunks: Buffer[] = [];
      doc.on("data", (c: Buffer) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const W = doc.page.width;
      const H = doc.page.height;

      // Title block
      doc.rect(40, 40, W - 80, H - 80).strokeColor("#1A1A17").lineWidth(1.2).stroke();
      doc.rect(40, H - 150, W - 80, 110).strokeColor("#1A1A17").lineWidth(0.8).stroke();
      doc.font("Helvetica-Bold").fontSize(18).fillColor("#1A1A17").text(spec.firm, 56, H - 138);
      doc.font("Helvetica").fontSize(12).fillColor("#5C5A53").text(spec.title, 56, H - 114);
      doc.font("Helvetica").fontSize(10).text(`Survey no. ${spec.surveyNo}`, 56, H - 96);
      doc.text("Scale 1:100  •  All dimensions in metres  •  Sample sheet generated for the Anumati demo", 56, H - 80);

      // Plot and building geometry
      const all = [...spec.plot, ...spec.building];
      const minX = Math.min(...all.map((p) => p.x));
      const maxX = Math.max(...all.map((p) => p.x));
      const minY = Math.min(...all.map((p) => p.y));
      const maxY = Math.max(...all.map((p) => p.y));
      const areaW = W - 200;
      const areaH = H - 260;
      const scale = Math.min(areaW / Math.max(1, maxX - minX), areaH / Math.max(1, maxY - minY));
      const ox = 100 - minX * scale + (areaW - (maxX - minX) * scale) / 2;
      const oy = H - 180 - maxY * scale;

      const path = (points: Point[]) => {
        doc.moveTo(ox + points[0].x * scale, oy + points[0].y * scale);
        for (const p of points.slice(1)) doc.lineTo(ox + p.x * scale, oy + p.y * scale);
        doc.closePath();
      };

      doc.save();
      doc.lineWidth(1.4).strokeColor("#1A1A17");
      path(spec.plot);
      doc.stroke();
      doc.fillColor("#E6EBF8").fillOpacity(0.35);
      path(spec.building);
      doc.fillOpacity(1).fillAndStroke("#E6EBF8", "#2442A8");
      doc.restore();

      // Dimension line (signature motif)
      const dimY = oy + maxY * scale + 24;
      doc.lineWidth(0.8).strokeColor("#2442A8");
      doc.moveTo(ox + minX * scale, dimY).lineTo(ox + maxX * scale, dimY).stroke();
      doc.moveTo(ox + minX * scale, dimY - 5).lineTo(ox + minX * scale, dimY + 5).stroke();
      doc.moveTo(ox + maxX * scale, dimY - 5).lineTo(ox + maxX * scale, dimY + 5).stroke();
      doc.fillColor("#2442A8").fontSize(9).text(`${((maxX - minX) / 1000).toFixed(2)} m`, ox + minX * scale, dimY + 8, {
        width: (maxX - minX) * scale,
        align: "center",
      });

      // Scale bar
      doc.fillColor("#1A1A17").fontSize(8).text("0", 100, H - 180);
      doc.rect(100, H - 172, 50, 4).fill("#1A1A17");
      doc.rect(150, H - 172, 50, 4).fill("#FFFFFF").stroke("#1A1A17");
      doc.text("5 m", 196, H - 164);

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}
