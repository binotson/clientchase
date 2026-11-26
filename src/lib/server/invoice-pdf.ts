import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatMoneyAscii } from "@/lib/money";
import { formatIsoDate } from "@/lib/dates";
import { label } from "@/lib/constants";

export type InvoicePdfData = {
  business: {
    name: string;
    ownerName: string;
    email: string;
    phone: string;
    address: string;
    country: string;
    paymentInstructions: string;
    logo?: { bytes: Uint8Array; mime: string } | null;
  };
  client: { name: string; company: string; email: string; phone: string; address: string; country: string };
  invoice: {
    number: string;
    title: string;
    description: string;
    notes: string;
    currency: string;
    issueDate: string;
    dueDate: string;
    amountMinor: number;
    amountPaidMinor: number;
    balanceMinor: number;
    status: string; // derived
  };
  payments: { paidOn: string; amountMinor: number; method: string; reference: string }[];
  dateFormat: string;
};

/** Standard PDF fonts only support WinAnsi; map common Unicode punctuation and drop the rest. */
export function toWinAnsi(input: string): string {
  return input
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/₦/g, "NGN ")
    .replace(/\t/g, "    ")
    .replace(/[^\x0A\x20-\x7E\xA0-\xFF]/g, "?");
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const paragraph of toWinAnsi(text).split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      // Hard-break very long words.
      let w = word;
      while (font.widthOfTextAtSize(w, size) > maxWidth && w.length > 1) {
        let i = w.length;
        while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > maxWidth) i--;
        lines.push(w.slice(0, i));
        w = w.slice(i);
      }
      line = w;
    }
    if (line) lines.push(line);
  }
  return lines;
}

export async function renderInvoicePdf(data: InvoicePdfData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Invoice ${data.invoice.number}`);
  doc.setAuthor(data.business.name || "ClientChase");
  doc.setProducer("ClientChase");
  doc.setCreator("ClientChase");

  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);

  const W = 595.28; // A4
  const H = 841.89;
  const M = 50;
  const ink = rgb(0.11, 0.12, 0.2);
  const muted = rgb(0.42, 0.44, 0.52);
  const line = rgb(0.88, 0.89, 0.92);
  const brand = rgb(0.3, 0.27, 0.8);
  const fmt = (m: number) => formatMoneyAscii(m, data.invoice.currency);

  let page: PDFPage = doc.addPage([W, H]);
  let y = H - M;

  const ensure = (needed: number) => {
    if (y - needed < M + 30) {
      page = doc.addPage([W, H]);
      y = H - M;
    }
  };
  const text = (t: string, x: number, yy: number, opts: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb> } = {}) => {
    page.drawText(toWinAnsi(t), { x, y: yy, font: opts.font ?? regular, size: opts.size ?? 10, color: opts.color ?? ink });
  };
  const rightText = (t: string, xRight: number, yy: number, opts: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb> } = {}) => {
    const f = opts.font ?? regular;
    const s = opts.size ?? 10;
    const safe = toWinAnsi(t);
    page.drawText(safe, { x: xRight - f.widthOfTextAtSize(safe, s), y: yy, font: f, size: s, color: opts.color ?? ink });
  };

  // ── Header: logo/business on the left, INVOICE on the right ──
  let headerLeftY = y;
  if (data.business.logo) {
    try {
      const img = data.business.logo.mime === "image/png" ? await doc.embedPng(data.business.logo.bytes) : await doc.embedJpg(data.business.logo.bytes);
      const scale = Math.min(140 / img.width, 48 / img.height, 1);
      const w = img.width * scale;
      const h = img.height * scale;
      page.drawImage(img, { x: M, y: y - h, width: w, height: h });
      headerLeftY = y - h - 12;
    } catch {
      // ignore broken logo
    }
  }
  text(data.business.name || data.business.ownerName || "Your business", M, headerLeftY - 4, { font: bold, size: 14 });
  let by = headerLeftY - 20;
  const businessLines = [
    ...(data.business.ownerName && data.business.ownerName !== data.business.name ? [data.business.ownerName] : []),
    ...wrap(data.business.address, regular, 9, 230),
    data.business.country,
    data.business.email,
    data.business.phone,
  ].filter(Boolean);
  for (const l of businessLines) {
    text(l, M, by, { size: 9, color: muted });
    by -= 12;
  }

  rightText("INVOICE", W - M, y - 18, { font: bold, size: 22, color: brand });
  let ry = y - 40;
  const meta: [string, string][] = [
    ["Invoice no.", data.invoice.number],
    ["Issue date", formatIsoDate(data.invoice.issueDate, data.dateFormat)],
    ["Due date", formatIsoDate(data.invoice.dueDate, data.dateFormat)],
    ["Status", label(data.invoice.status)],
  ];
  for (const [k, val] of meta) {
    rightText(k, W - M - 120, ry, { size: 9, color: muted });
    rightText(val, W - M, ry, { size: 9, font: bold });
    ry -= 14;
  }

  y = Math.min(by, ry) - 20;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: line });
  y -= 24;

  // ── Bill to ──
  text("BILL TO", M, y, { size: 8, font: bold, color: muted });
  y -= 15;
  text(data.client.name, M, y, { font: bold, size: 11 });
  y -= 14;
  for (const l of [data.client.company, ...wrap(data.client.address, regular, 9, 260), data.client.country, data.client.email, data.client.phone].filter(Boolean)) {
    text(l, M, y, { size: 9, color: muted });
    y -= 12;
  }
  y -= 18;

  // ── Line item ──
  page.drawRectangle({ x: M, y: y - 6, width: W - 2 * M, height: 22, color: rgb(0.96, 0.96, 0.98) });
  text("DESCRIPTION", M + 10, y + 1, { size: 8, font: bold, color: muted });
  rightText("AMOUNT", W - M - 10, y + 1, { size: 8, font: bold, color: muted });
  y -= 26;
  text(data.invoice.title, M + 10, y, { font: bold, size: 10.5 });
  rightText(fmt(data.invoice.amountMinor), W - M - 10, y, { font: bold, size: 10.5 });
  y -= 15;
  for (const l of wrap(data.invoice.description, regular, 9.5, W - 2 * M - 160)) {
    ensure(14);
    text(l, M + 10, y, { size: 9.5, color: muted });
    y -= 13;
  }
  y -= 10;
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 1, color: line });
  y -= 22;

  // ── Totals ──
  ensure(90);
  const tx = W - M - 220;
  const totalRow = (k: string, val: string, strong = false, color = ink) => {
    text(k, tx, y, { size: strong ? 11 : 10, font: strong ? bold : regular, color: strong ? ink : muted });
    rightText(val, W - M - 10, y, { size: strong ? 11 : 10, font: strong ? bold : regular, color });
    y -= strong ? 20 : 16;
  };
  totalRow("Total", fmt(data.invoice.amountMinor));
  totalRow("Amount paid", `- ${fmt(data.invoice.amountPaidMinor)}`);
  page.drawLine({ start: { x: tx, y: y + 8 }, end: { x: W - M, y: y + 8 }, thickness: 0.8, color: line });
  y -= 4;
  totalRow("Balance due", fmt(data.invoice.status === "CANCELLED" ? 0 : data.invoice.balanceMinor), true, data.invoice.balanceMinor > 0 ? brand : ink);
  y -= 10;

  // ── Payment history ──
  if (data.payments.length > 0) {
    ensure(40);
    text("PAYMENTS RECEIVED", M, y, { size: 8, font: bold, color: muted });
    y -= 15;
    for (const p of data.payments) {
      ensure(14);
      text(`${formatIsoDate(p.paidOn, data.dateFormat)}  ·  ${label(p.method)}${p.reference ? `  ·  Ref ${p.reference}` : ""}`, M, y, { size: 9, color: muted });
      rightText(fmt(p.amountMinor), W - M - 10, y, { size: 9 });
      y -= 13;
    }
    y -= 12;
  }

  // ── Payment instructions & notes ──
  const block = (title: string, body: string) => {
    if (!body.trim()) return;
    const lines = wrap(body, regular, 9.5, W - 2 * M);
    ensure(30 + Math.min(lines.length, 6) * 13);
    text(title, M, y, { size: 8, font: bold, color: muted });
    y -= 15;
    for (const l of lines) {
      ensure(14);
      text(l, M, y, { size: 9.5 });
      y -= 13;
    }
    y -= 14;
  };
  block("PAYMENT INSTRUCTIONS", data.business.paymentInstructions || "Please contact us for payment details.");
  block("NOTES", data.invoice.notes);

  // ── Footer on every page ──
  const pages = doc.getPages();
  pages.forEach((p, idx) => {
    const footer = toWinAnsi(`${data.business.name || "Invoice"} · Invoice ${data.invoice.number} · Page ${idx + 1} of ${pages.length}`);
    p.drawText(footer, { x: M, y: 28, size: 8, font: regular, color: muted });
  });

  return doc.save();
}
