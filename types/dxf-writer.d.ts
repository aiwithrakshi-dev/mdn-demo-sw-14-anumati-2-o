declare module "dxf-writer" {
  export default class Drawing {
    constructor();
    setUnits(units: string): this;
    addLayer(name: string, color: number, lineType: string): this;
    setActiveLayer(name: string): this;
    drawPolyline(points: { x: number; y: number }[], closed?: boolean): this;
    toDxfString(): string;
  }
}
