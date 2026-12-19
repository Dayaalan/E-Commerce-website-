/**
 * GST tax invoice: pure calculation (unit tested) + PDF rendering with pdf-lib.
 * Amounts are integer paise; prices are GST-inclusive, so tax is extracted per line
 * after that line's share of the coupon discount.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { splitInclusiveGst } from "@/lib/money";
import { SHIPPING_GST_RATE } from "@/lib/pricing";
import { GST_STATES } from "@/config/gst-states";

export interface InvoiceSeller {
  name: string;
  address: string;
  gstin: string;
  stateCode: string;
  phone: string;
  email: string;
}

export interface InvoiceOrder {
  invoiceNumber: string;
  orderNumber: string;
  invoiceDate: string; // ISO
  placeOfSupply: string; // state code
  paymentMethod: "razorpay" | "cod";
  buyer: { name: string; lines: string[]; phone: string; email: string | null };
  items: { name: string; hsn: string; quantity: number; unitPricePaise: number; lineTotalPaise: number; discountPaise: number; gstRate: number }[];
  shippingPaise: number;
  discountPaise: number;
  totalPaise: number;
}

export interface InvoiceLine {
  name: string;
  hsn: string;
  quantity: number;
  gstRate: number;
  grossPaise: number; // after discount, GST inclusive
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
}

export interface InvoiceTotals {
  lines: InvoiceLine[];
  intraState: boolean;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
}

export function computeInvoice(order: InvoiceOrder, sellerStateCode: string): InvoiceTotals {
  const intraState = order.placeOfSupply === sellerStateCode;
  const split = (name: string, hsn: string, quantity: number, gstRate: number, gross: number): InvoiceLine => {
    const { taxable, tax } = splitInclusiveGst(gross, gstRate);
    const cgst = intraState ? Math.floor(tax / 2) : 0;
    return { name, hsn, quantity, gstRate, grossPaise: gross, taxablePaise: taxable, cgstPaise: cgst, sgstPaise: intraState ? tax - cgst : 0, igstPaise: intraState ? 0 : tax };
  };
  const lines = order.items.map((i) => split(i.name, i.hsn, i.quantity, i.gstRate, i.lineTotalPaise - i.discountPaise));
  if (order.shippingPaise > 0) lines.push(split("Delivery charges", "996812", 1, SHIPPING_GST_RATE, order.shippingPaise));
  const sum = (k: keyof Pick<InvoiceLine, "taxablePaise" | "cgstPaise" | "sgstPaise" | "igstPaise" | "grossPaise">) => lines.reduce((n, l) => n + l[k], 0);
  return {
    lines,
    intraState,
    taxablePaise: sum("taxablePaise"),
    cgstPaise: sum("cgstPaise"),
    sgstPaise: sum("sgstPaise"),
    igstPaise: sum("igstPaise"),
    totalPaise: sum("grossPaise"),
  };
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts: string[] = [];
  if (h) parts.push(`${ONES[h]} Hundred`);
  if (r) parts.push(r < 20 ? ONES[r]! : `${TENS[Math.floor(r / 10)]}${r % 10 ? ` ${ONES[r % 10]}` : ""}`);
  return parts.join(" ");
}

/** Indian numbering (lakh, crore): 123456 -> "One Lakh Twenty Three Thousand Four Hundred Fifty Six". */
export function numberToIndianWords(n: number): string {
  if (n === 0) return "Zero";
  const crore = Math.floor(n / 10_000_000);
  const lakh = Math.floor((n % 10_000_000) / 100_000);
  const thousand = Math.floor((n % 100_000) / 1000);
  const rest = n % 1000;
  const parts: string[] = [];
  if (crore) parts.push(`${numberToIndianWords(crore)} Crore`);
  if (lakh) parts.push(`${below1000(lakh)} Lakh`);
  if (thousand) parts.push(`${below1000(thousand)} Thousand`);
  if (rest) parts.push(below1000(rest));
  return parts.join(" ");
}

export function amountInWords(paise: number): string {
  const rupees = Math.floor(paise / 100);
  const p = paise % 100;
  return `Rupees ${numberToIndianWords(rupees)}${p ? ` and ${numberToIndianWords(p)} Paise` : ""} Only`;
}

/** "1,23,456.00" (PDF standard fonts have no rupee sign). */
export const money = (paise: number) => (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Standard PDF fonts only cover Latin-1; replace anything else. */
const pdfText = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

const stateName = (code: string) => GST_STATES.find(([c]) => c === code)?.[1] ?? code;

export async function renderInvoicePdf(order: InvoiceOrder, seller: InvoiceSeller, opts: { sample: boolean }): Promise<Uint8Array> {
  const inv = computeInvoice(order, seller.stateCode);
  const doc = await PDFDocument.create();
  doc.setTitle(`Invoice ${order.invoiceNumber}`);
  doc.setAuthor(seller.name);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.06, 0.09, 0.16);
  const muted = rgb(0.39, 0.45, 0.55);
  const blue = rgb(0.15, 0.39, 0.92);
  const line = rgb(0.86, 0.89, 0.93);

  let page: PDFPage = doc.addPage([595.28, 841.89]);
  const M = 40;
  const W = 595.28 - M * 2;
  let y = 800;

  const text = (s: string, x: number, size = 9, f: PDFFont = font, color = ink) => page.drawText(pdfText(s), { x, y, size, font: f, color });
  const right = (s: string, xRight: number, size = 9, f: PDFFont = font, color = ink) => {
    const t = pdfText(s);
    page.drawText(t, { x: xRight - f.widthOfTextAtSize(t, size), y, size, font: f, color });
  };
  const fit = (s: string, max: number, size = 9, f: PDFFont = font) => {
    let t = pdfText(s);
    if (f.widthOfTextAtSize(t, size) <= max) return t;
    while (t.length > 1 && f.widthOfTextAtSize(`${t}...`, size) > max) t = t.slice(0, -1);
    return `${t.trimEnd()}...`;
  };
  const rule = () => page.drawLine({ start: { x: M, y: y - 4 }, end: { x: M + W, y: y - 4 }, thickness: 0.6, color: line });

  // Header
  text(seller.name, M, 18, bold, blue);
  right("TAX INVOICE", M + W, 14, bold);
  y -= 16;
  text(seller.address, M, 9, font, muted);
  right(opts.sample ? "SAMPLE (shop details not final)" : "Original for recipient", M + W, 8, font, muted);
  y -= 12;
  text(`GSTIN: ${seller.gstin}   State: ${stateName(seller.stateCode)} (${seller.stateCode})`, M, 9, font, muted);
  y -= 12;
  text(`${seller.phone}   ${seller.email}`, M, 9, font, muted);
  y -= 22;

  // Meta + buyer
  const metaX = M + W / 2 + 10;
  const top = y;
  text("Bill to / Ship to", M, 9, bold);
  y -= 13;
  text(order.buyer.name, M, 10, bold);
  for (const l of order.buyer.lines) {
    y -= 12;
    text(l, M);
  }
  y -= 12;
  text(`Phone: ${order.buyer.phone}`, M);
  if (order.buyer.email) {
    y -= 12;
    text(order.buyer.email, M);
  }
  const buyerBottom = y;
  y = top;
  const meta: [string, string][] = [
    ["Invoice no.", order.invoiceNumber],
    ["Invoice date", new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(order.invoiceDate))],
    ["Order no.", order.orderNumber],
    ["Place of supply", `${stateName(order.placeOfSupply)} (${order.placeOfSupply})`],
    ["Payment", order.paymentMethod === "cod" ? "Cash on delivery" : "Paid online (Razorpay)"],
    ["Reverse charge", "No"],
  ];
  for (const [k, v] of meta) {
    text(k, metaX, 9, font, muted);
    text(v, metaX + 85, 9, bold);
    y -= 13;
  }
  y = Math.min(y, buyerBottom) - 18;

  // Table
  const taxCols = inv.intraState ? ["CGST", "SGST"] : ["IGST"];
  const cols = { n: M, item: M + 18, hsn: M + 188, qty: M + 254, taxable: M + 318, rate: M + 348, tax1: inv.intraState ? M + 400 : M + 440, tax2: M + 452, total: M + W };
  const header = () => {
    page.drawRectangle({ x: M, y: y - 6, width: W, height: 18, color: rgb(0.96, 0.97, 0.98) });
    text("#", cols.n + 2, 8, bold);
    text("Item", cols.item, 8, bold);
    text("HSN/SAC", cols.hsn, 8, bold);
    right("Qty", cols.qty, 8, bold);
    right("Taxable", cols.taxable, 8, bold);
    right("GST", cols.rate, 8, bold);
    right(taxCols[0]!, cols.tax1, 8, bold);
    if (inv.intraState) right("SGST", cols.tax2, 8, bold);
    right("Amount", cols.total, 8, bold);
    y -= 20;
  };
  header();
  inv.lines.forEach((l, i) => {
    if (y < 140) {
      page = doc.addPage([595.28, 841.89]);
      y = 800;
      header();
    }
    text(String(i + 1), cols.n + 2);
    text(fit(l.name, cols.hsn - cols.item - 8), cols.item);
    text(l.hsn, cols.hsn);
    right(String(l.quantity), cols.qty);
    right(money(l.taxablePaise), cols.taxable);
    right(`${l.gstRate}%`, cols.rate);
    right(money(inv.intraState ? l.cgstPaise : l.igstPaise), cols.tax1);
    if (inv.intraState) right(money(l.sgstPaise), cols.tax2);
    right(money(l.grossPaise), cols.total);
    rule();
    y -= 16;
  });

  // Totals
  y -= 6;
  const totals: [string, number][] = [
    ["Taxable value", inv.taxablePaise],
    ...(inv.intraState
      ? ([
          ["CGST", inv.cgstPaise],
          ["SGST", inv.sgstPaise],
        ] as [string, number][])
      : ([["IGST", inv.igstPaise]] as [string, number][])),
  ];
  for (const [k, v] of totals) {
    right(k, M + W - 110, 9, font, muted);
    right(money(v), M + W);
    y -= 14;
  }
  if (order.discountPaise > 0) {
    right(`Includes coupon discount of Rs. ${money(order.discountPaise)}`, M + W, 8, font, muted);
    y -= 14;
  }
  page.drawLine({ start: { x: M + W - 200, y: y + 6 }, end: { x: M + W, y: y + 6 }, thickness: 0.8, color: ink });
  y -= 6;
  right("Total (Rs.)", M + W - 110, 11, bold);
  right(money(order.totalPaise), M + W, 11, bold);
  y -= 18;
  text(amountInWords(order.totalPaise), M, 9, bold);
  y -= 30;

  text("Prices include GST. Goods once delivered are covered by the returns policy and manufacturer warranty.", M, 8, font, muted);
  y -= 12;
  text("This is a computer-generated invoice and does not need a signature.", M, 8, font, muted);
  y -= 30;
  right(`For ${seller.name}`, M + W, 9, bold);

  return doc.save();
}
