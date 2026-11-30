import "server-only";

import PDFDocument from "pdfkit";

// Generic tabular PDF report (agent_docs/business-rules.md → PDF reports).
// Uses PDFKit's built-in Helvetica (WinAnsi), which covers Portuguese accents.

export interface ReportColumn {
  header: string;
  /** Share of the table width (columns are normalized to 100%). */
  width: number;
  align?: "left" | "right";
}

export interface TableReport {
  title: string;
  /** Search + filters description, shown in the header ("Filtros: ..."). */
  filter?: string;
  generatedBy: string;
  /** Pre-formatted generation time (pt-BR). */
  generatedAt: string;
  columns: ReportColumn[];
  rows: string[][];
  /** Total matching records (may exceed rows.length when truncated). */
  total: number;
}

const BRAND = "#fa641e";
const BRAND_SOFT = "#fff1ea";
const INK = "#212121";
const MUTED = "#6b7280";
const ZEBRA = "#fafafa";
const MARGIN = 40;
const FONT_SIZE = 9;
const CELL_PAD_X = 6;
const CELL_PAD_Y = 5;

export function renderTableReport(report: TableReport): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    margin: MARGIN,
    bufferPages: true, // needed to write "Página X de Y" at the end
    info: { Title: report.title, Author: report.generatedBy, Creator: "Projeto Teste" },
  });

  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const tableWidth = doc.page.width - MARGIN * 2;
  const totalShare = report.columns.reduce((sum, column) => sum + column.width, 0);
  const widths = report.columns.map((column) => (column.width / totalShare) * tableWidth);
  const bottomLimit = () => doc.page.height - MARGIN - 24; // leave room for the footer

  // ---- document header (first page only)
  doc.rect(0, 0, doc.page.width, 6).fill(BRAND);
  doc.fillColor(INK).font("Helvetica-Bold").fontSize(18).text(report.title, MARGIN, MARGIN);
  doc.moveDown(0.3);
  doc.font("Helvetica").fontSize(9).fillColor(MUTED);
  const truncated = report.rows.length < report.total;
  const meta = [
    `Gerado em ${report.generatedAt} por ${report.generatedBy}`,
    `Filtros: ${report.filter ?? "nenhum"}`,
    `Total: ${report.total} ${report.total === 1 ? "registro" : "registros"}`,
  ];
  if (truncated) meta.push(`Atenção: lista limitada aos primeiros ${report.rows.length} registros.`);
  for (const line of meta) doc.text(line);
  doc.moveDown(1);

  // ---- table
  const rowHeight = (cells: string[], bold: boolean): number => {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(FONT_SIZE);
    const heights = cells.map((cell, index) => doc.heightOfString(cell || "-", { width: widths[index]! - CELL_PAD_X * 2 }));
    return Math.max(...heights) + CELL_PAD_Y * 2;
  };

  const drawRow = (cells: string[], y: number, options: { header?: boolean; fill?: string }): number => {
    const height = rowHeight(cells, Boolean(options.header));
    if (options.fill) doc.rect(MARGIN, y, tableWidth, height).fill(options.fill);
    let x = MARGIN;
    doc.font(options.header ? "Helvetica-Bold" : "Helvetica").fontSize(FONT_SIZE).fillColor(options.header ? BRAND : INK);
    cells.forEach((cell, index) => {
      doc.text(cell || "-", x + CELL_PAD_X, y + CELL_PAD_Y, {
        width: widths[index]! - CELL_PAD_X * 2,
        align: report.columns[index]?.align ?? "left",
      });
      x += widths[index]!;
    });
    return y + height;
  };

  const headers = report.columns.map((column) => column.header);
  let y = drawRow(headers, doc.y, { header: true, fill: BRAND_SOFT });

  if (report.rows.length === 0) {
    doc.font("Helvetica").fontSize(10).fillColor(MUTED).text("Nenhum registro encontrado.", MARGIN, y + 12);
  }

  report.rows.forEach((row, index) => {
    if (y + rowHeight(row, false) > bottomLimit()) {
      doc.addPage();
      y = drawRow(headers, MARGIN, { header: true, fill: BRAND_SOFT }); // repeat header
    }
    y = drawRow(row, y, { fill: index % 2 === 1 ? ZEBRA : undefined });
  });

  // ---- footer on every page
  const range = doc.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index++) {
    doc.switchToPage(index);
    doc.page.margins.bottom = 0; // writing below the margin must not add pages
    const footerY = doc.page.height - MARGIN + 8;
    doc.font("Helvetica").fontSize(8).fillColor(MUTED);
    doc.text("Projeto Teste", MARGIN, footerY, { width: tableWidth / 2, lineBreak: false });
    doc.text(`Página ${index + 1} de ${range.count}`, MARGIN + tableWidth / 2, footerY, {
      width: tableWidth / 2,
      align: "right",
      lineBreak: false,
    });
  }

  doc.end();
  return done;
}
