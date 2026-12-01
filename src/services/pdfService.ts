import type { jsPDF } from 'jspdf';
import { Budget, BudgetLineItem, FinancialSettings, Material, PaymentTerms } from '../types';
import { hasPaymentTerms, paymentMethodLines } from '../constants/paymentMethods';
import { formatCurrency } from '../lib/utils';
import { databaseService } from './databaseService';
import { getPartInfo } from '../utils/vehiclePartsUtils';
import { getBudgetLineItems } from '../utils/budgetLineItems';

/*
 * PDF do orçamento (A4, mm). Página branca com faixas azuis nos cantos, título
 * grande com o número, tabela Serviço / Descrição / Valor, total em caixa azul,
 * pagamento e termos lado a lado, observações e aceite.
 */

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 15.5;
const CONTENT_W = PAGE_W - MARGIN * 2;
const RIGHT = PAGE_W - MARGIN;
/** Linha do rodapé; o conteúdo para antes de BOTTOM_LIMIT. */
const FOOTER_Y = 274.5;
const BOTTOM_LIMIT = FOOTER_Y - 6;
/** Termos do orçamento quando o aplicador não configurou (ou a busca falhou). */
export const QUOTE_TERMS_DEFAULTS = {
  quoteValidityDays: 10,
  warrantyMonths: 6,
  executionTerms: 'a combinar conforme a agenda',
  extraTerms: '',
};

/** Mesmos limites que o servidor aplica ao salvar. */
export const QUOTE_TERMS_LIMITS = {
  validityDays: { min: 1, max: 365 },
  warrantyMonths: { min: 0, max: 120 },
  executionTermsMax: 200,
  extraTermsMax: 600,
};

/** No máximo tantas linhas de termos extras no PDF (o texto todo cabe em 600 caracteres). */
const MAX_EXTRA_TERM_LINES = 10;

export type QuoteTerms = typeof QUOTE_TERMS_DEFAULTS;

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Math.round(Number(value));
  if (value === null || value === undefined || value === '' || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Termos do aplicador, com os padrões no que faltar ou vier fora dos limites. */
export function resolveQuoteTerms(settings?: Partial<FinancialSettings> | null): QuoteTerms {
  const { validityDays, warrantyMonths } = QUOTE_TERMS_LIMITS;
  const execution = (settings?.executionTerms ?? '').replace(/\s+/g, ' ').trim();
  return {
    quoteValidityDays: clampInt(
      settings?.quoteValidityDays,
      validityDays.min,
      validityDays.max,
      QUOTE_TERMS_DEFAULTS.quoteValidityDays,
    ),
    warrantyMonths: clampInt(
      settings?.warrantyMonths,
      warrantyMonths.min,
      warrantyMonths.max,
      QUOTE_TERMS_DEFAULTS.warrantyMonths,
    ),
    executionTerms: execution.slice(0, QUOTE_TERMS_LIMITS.executionTermsMax) || QUOTE_TERMS_DEFAULTS.executionTerms,
    extraTerms: (settings?.extraTerms ?? '').slice(0, QUOTE_TERMS_LIMITS.extraTermsMax),
  };
}

/**
 * Linhas de "Termos e condições". Sem garantia (0 meses) a linha é omitida: o
 * PDF não afirma "sem garantia", que contrariaria a garantia legal do CDC.
 */
export function quoteTermsLines(terms: QuoteTerms): string[] {
  const days = terms.quoteValidityDays;
  const months = terms.warrantyMonths;
  // "Prazo de execução: 15 dias úteis" mesmo que o aplicador tenha escrito o rótulo.
  const execution = terms.executionTerms.replace(/^prazo de execu[çc][ãa]o\s*[:\-–]?\s*/i, '').trim();
  const lines = [
    `Validade de ${days} ${days === 1 ? 'dia corrido' : 'dias corridos'} a partir da emissão.`,
    withPeriod(`Prazo de execução: ${execution || QUOTE_TERMS_DEFAULTS.executionTerms}`),
  ];
  if (months > 0) {
    lines.push(`Garantia de ${months} ${months === 1 ? 'mês' : 'meses'} contra descolamentos ou defeitos de aplicação.`);
  }
  terms.extraTerms
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, MAX_EXTRA_TERM_LINES)
    .forEach((line) => lines.push(withPeriod(line)));
  return lines;
}

const C = {
  blueDark: '#163f94', // títulos, total e faixas
  blue: '#1f6fd6', // faixa clara dos cantos
  blueLabel: '#1c4aa6', // rótulos ("Cliente", "Serviço"...)
  blueSoft: '#dce8fa', // faixa bem clara
  tile: '#0f172a', // quadro da logo
  ink: '#0f172a',
  body: '#475569',
  muted: '#64748b',
  line: '#e2e8f0',
  lineStrong: '#4a5f8f',
  white: '#ffffff',
  whiteSoft: '#dbe6fb',
};

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function fill(doc: jsPDF, hex: string) {
  doc.setFillColor(...hexToRgb(hex));
}

function stroke(doc: jsPDF, hex: string) {
  doc.setDrawColor(...hexToRgb(hex));
}

function textColor(doc: jsPDF, hex: string) {
  doc.setTextColor(...hexToRgb(hex));
}

/**
 * As fontes padrão do jsPDF só têm Latin-1: travessões, aspas curvas e outros
 * caracteres fora dela saem espaçados ou como lixo ("ÿý"). Troca pelos equivalentes.
 */
function pdfText(value: unknown, fallback = ''): string {
  const s = value === null || value === undefined ? fallback : String(value);
  return s
    .replace(/[‒-―−]/g, '-')
    .replace(/…/g, '...')
    .replace(/[‘’‚]/g, "'")
    .replace(/[“”„]/g, '"')
    .replace(/[•●]/g, '·')
    .replace(/ /g, ' ')
    .replace(/[^\u0000-ÿ]/g, '');
}

const DEFAULT_LOGO = '/logo.png';

type PdfImage = { dataUrl: string; aspect: number };

async function loadImageForPdf(src: string): Promise<PdfImage | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(null);
        return;
      }
      ctx.drawImage(img, 0, 0);
      resolve({ dataUrl: canvas.toDataURL('image/png'), aspect: img.naturalWidth / img.naturalHeight });
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Logo do aplicador (foto do perfil) ou, sem ela, a do Aplica PRO. */
async function resolvePdfLogo(profilePhotoUrl?: string): Promise<{ image: PdfImage; custom: boolean } | null> {
  if (profilePhotoUrl?.trim()) {
    const custom = await loadImageForPdf(profilePhotoUrl);
    if (custom) return { image: custom, custom: true };
  }
  const fallback = await loadImageForPdf(DEFAULT_LOGO);
  return fallback ? { image: fallback, custom: false } : null;
}

function formatBudgetRef(id: string | undefined | null): string {
  if (!id) return '00000000';
  const clean = String(id).replace(/-/g, '').toUpperCase();
  return clean.length > 8 ? clean.slice(-8) : clean;
}

function parseDate(iso: string | undefined | null): Date {
  const parsed = iso ? new Date(iso) : new Date();
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** "+5511999990000" → "(11) 99999-0000"; outros formatos ficam como vieram. */
function formatPhone(raw: string | undefined | null): string {
  const text = pdfText(raw).trim();
  let digits = text.replace(/\D/g, '');
  if (digits.length >= 12 && digits.startsWith('55')) digits = digits.slice(2);
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return text;
}

function budgetNumber(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "a, b e c" */
function joinWithE(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`;
}

/** Lista de peças em frase: "Capô, porta-malas e teto." */
function piecesSentence(pieces: string[]): string {
  if (pieces.length === 0) return '';
  const names = pieces.map((name, i) => {
    const lower = name.trim().toLocaleLowerCase('pt-BR');
    return i === 0 ? lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1) : lower;
  });
  return withPeriod(joinWithE(names));
}

function withPeriod(text: string): string {
  const t = text.trim();
  return !t || /[.!?]$/.test(t) ? t : `${t}.`;
}

function truncateLines(doc: jsPDF, text: string | undefined | null, maxWidth: number, maxLines: number): string[] {
  const safe = pdfText(text).trim();
  if (!safe) return [];
  const lines = doc.splitTextToSize(safe, maxWidth) as string[];
  if (lines.length <= maxLines) return lines;
  const trimmed = lines.slice(0, maxLines);
  trimmed[maxLines - 1] = `${trimmed[maxLines - 1].replace(/[.,;:\s]+$/, '')}...`;
  return trimmed;
}

/** Uma linha da tabela de itens. */
interface PdfItemRow {
  title: string;
  /** "Material e instalação", "3 veículos · Somente mão de obra"... */
  subtitle: string;
  /** Material usado, ou o aviso de material não incluso. */
  description: string;
  piecesTitle: string;
  piecesText: string;
  price: number;
  /** "Subtotal · 3 veículos" (frota). */
  priceNote?: string;
}

type FontStyle = 'normal' | 'bold';

// Colunas da tabela.
const COL_SERVICE_X = MARGIN + 3.6;
const COL_SERVICE_W = 50;
const COL_DESC_X = 72;
const COL_DESC_W = 80;
const COL_VALUE_R = RIGHT - 3.6;

class PdfBuilder {
  doc: jsPDF;
  y = 0;

  constructor(doc: jsPDF) {
    this.doc = doc;
  }

  private font(style: FontStyle, size: number, color: string) {
    this.doc.setFont('helvetica', style);
    this.doc.setFontSize(size);
    textColor(this.doc, color);
  }

  private text(value: string | string[], x: number, y: number, options?: Parameters<jsPDF['text']>[3]) {
    const safe = Array.isArray(value) ? value.map((v) => pdfText(v)) : pdfText(value);
    this.doc.text(safe, x, y, options);
  }

  private hline(y: number, color = C.line, x1 = MARGIN, x2 = RIGHT, width = 0.25) {
    stroke(this.doc, color);
    this.doc.setLineWidth(width);
    this.doc.line(x1, y, x2, y);
  }

  /** Quebra de página se o bloco não couber. Retorna true quando abriu página nova. */
  ensureSpace(neededHeight: number): boolean {
    if (this.y + neededHeight <= BOTTOM_LIMIT) return false;
    this.doc.addPage();
    this.y = 30;
    return true;
  }

  /** Faixas azuis nos cantos (superior direito e inferior esquerdo). */
  private drawCorners() {
    const d = this.doc;
    fill(d, C.blueDark);
    d.triangle(PAGE_W - 40, 0, PAGE_W, 0, PAGE_W, 25.5, 'F');
    fill(d, C.blue);
    d.triangle(PAGE_W - 28, 0, PAGE_W, 0, PAGE_W, 15.5, 'F');

    fill(d, C.blueSoft);
    d.triangle(17, PAGE_H - 12, 22, PAGE_H - 12, 43, PAGE_H, 'F');
    d.triangle(17, PAGE_H - 12, 43, PAGE_H, 38, PAGE_H, 'F');
    fill(d, C.blueDark);
    d.triangle(0, PAGE_H - 15, 0, PAGE_H, 31, PAGE_H, 'F');
    fill(d, C.blue);
    d.triangle(0, PAGE_H - 8, 0, PAGE_H, 17, PAGE_H, 'F');
  }

  drawHeader(params: {
    businessName: string;
    logo: { image: PdfImage; custom: boolean } | null;
    phone: string;
    email?: string;
    ref: string;
    issueDate: string;
    validUntil: string;
  }) {
    const tileY = 14;
    const tileH = 10.6;
    let textX = MARGIN;

    if (params.logo) {
      const { image, custom } = params.logo;
      // A logo padrão tem bastante margem transparente: ocupa a altura toda do quadro.
      let h = custom ? tileH - 2 : tileH + 1;
      let w = h * image.aspect;
      if (w > 26) {
        w = 26;
        h = w / image.aspect;
      }
      const tileW = Math.max(16, w + (custom ? 4 : 2));
      // Logo do Aplica PRO (clara) no quadro escuro; logo do aplicador no quadro branco.
      fill(this.doc, custom ? C.white : C.tile);
      if (custom) {
        stroke(this.doc, C.line);
        this.doc.setLineWidth(0.25);
      }
      this.doc.roundedRect(MARGIN, tileY, tileW, tileH, 1.4, 1.4, custom ? 'FD' : 'F');
      this.doc.addImage(image.dataUrl, 'PNG', MARGIN + (tileW - w) / 2, tileY + (tileH - h) / 2 + (custom ? 0 : 0.6), w, h);
      textX = MARGIN + tileW + 3.2;
    }

    this.font('bold', 11, C.ink);
    this.text(truncateLines(this.doc, params.businessName, 110, 1), textX, tileY + 4);
    this.font('normal', 8.5, C.body);
    this.text('Envelopamento profissional', textX, tileY + 8.4);

    this.font('normal', 8.2, C.body);
    const contact = [params.phone, pdfText(params.email).trim()].filter(Boolean);
    contact.forEach((line, i) => this.text(line, RIGHT, 26 + i * 4.3, { align: 'right' }));

    this.font('bold', 25, C.blueDark);
    this.text(`Orçamento #${params.ref}`, MARGIN, 41.6);
    this.font('normal', 8.6, C.body);
    this.text(`Emitido em ${params.issueDate}   ·   Válido até ${params.validUntil}`, MARGIN, 48.9);

    this.hline(54);
    this.y = 62;
  }

  /** Cliente e projeto em duas colunas. */
  drawParties(params: { customerName: string; projectHeading: string; projectLabel: string }) {
    const colX = 89;
    this.font('bold', 7.6, C.blueLabel);
    this.text('Cliente', MARGIN, this.y);
    this.text(params.projectHeading, colX, this.y);

    this.font('bold', 11.5, C.ink);
    const customer = truncateLines(this.doc, params.customerName || '-', colX - MARGIN - 4, 2);
    this.text(customer, MARGIN, this.y + 6, { lineHeightFactor: 1.25 });
    this.font('normal', 11, C.ink);
    const project = truncateLines(this.doc, params.projectLabel, RIGHT - colX, 2);
    this.text(project, colX, this.y + 6, { lineHeightFactor: 1.25 });

    const lines = Math.max(customer.length, project.length);
    this.y += 6 + lines * 5 + 13;
  }

  private drawTableHeader() {
    this.font('bold', 10, C.blueLabel);
    this.text('Serviço', COL_SERVICE_X, this.y);
    this.text('Descrição', COL_DESC_X, this.y);
    this.text('Valor', COL_VALUE_R, this.y, { align: 'right' });
    this.hline(this.y + 4.4, C.lineStrong, MARGIN, RIGHT, 0.3);
    this.y += 4.4;
  }

  drawItemsTable(rows: PdfItemRow[]) {
    this.ensureSpace(40);
    this.drawTableHeader();

    rows.forEach((row) => {
      this.font('normal', 10.5, C.ink);
      const titleLines = truncateLines(this.doc, row.title, COL_SERVICE_W, 2);
      this.font('normal', 8, C.body);
      const subLines = truncateLines(this.doc, row.subtitle, COL_SERVICE_W, 2);
      this.font('normal', 9, C.body);
      const descLines = truncateLines(this.doc, row.description, COL_DESC_W, 3);
      const pieceLines = truncateLines(this.doc, row.piecesText, COL_DESC_W, 6);

      const leftH = titleLines.length * 4.8 + 1.4 + subLines.length * 3.7;
      const descH =
        descLines.length * 4.1 + (row.piecesTitle ? 1.2 + 4.6 + pieceLines.length * 4.1 : 0);
      const rowH = 6 + Math.max(leftH, descH, row.priceNote ? 9 : 5) + 3;

      if (this.ensureSpace(rowH)) this.drawTableHeader();
      const top = this.y + 6.2; // linha de base da primeira linha

      this.font('normal', 10.5, C.ink);
      this.text(titleLines, COL_SERVICE_X, top, { lineHeightFactor: 1.3 });
      this.font('normal', 8, C.body);
      this.text(subLines, COL_SERVICE_X, top + titleLines.length * 4.8 + 1.4, { lineHeightFactor: 1.3 });

      let dy = top;
      this.font('normal', 9, C.body);
      this.text(descLines, COL_DESC_X, dy, { lineHeightFactor: 1.3 });
      dy += descLines.length * 4.1;
      if (row.piecesTitle) {
        dy += 1.2;
        this.font('bold', 9, C.ink);
        this.text(row.piecesTitle, COL_DESC_X, dy);
        dy += 4.6;
        this.font('normal', 9, C.body);
        this.text(pieceLines, COL_DESC_X, dy, { lineHeightFactor: 1.3 });
      }

      this.font('bold', 11, C.ink);
      this.text(formatCurrency(row.price), COL_VALUE_R, top, { align: 'right' });
      if (row.priceNote) {
        this.font('normal', 7.6, C.body);
        this.text(row.priceNote, COL_VALUE_R, top + 4.8, { align: 'right' });
      }

      this.y += rowH;
      this.hline(this.y);
    });
  }

  /** Total na caixa azul, alinhada à direita. */
  drawTotal(total: number) {
    const boxW = 64.5;
    const boxH = 10.8;
    this.ensureSpace(4 + boxH + 10);
    this.y += 4.2;
    const x = RIGHT - boxW;
    fill(this.doc, C.blueDark);
    this.doc.roundedRect(x, this.y, boxW, boxH, 0.8, 0.8, 'F');
    this.font('bold', 9, C.whiteSoft);
    this.text('Total', x + 3.8, this.y + 6.9);
    this.font('bold', 14, C.white);
    this.text(formatCurrency(total), RIGHT - 3.6, this.y + 7.2, { align: 'right' });
    this.y += boxH + 12;
  }

  private sectionHeading(title: string, x: number, y: number) {
    this.font('bold', 11, C.blueDark);
    this.text(title, x, y);
  }

  /** Forma de pagamento (esquerda) e termos (direita), lado a lado. */
  drawPaymentAndTerms(paymentTerms: PaymentTerms | undefined, total: number, terms: string[]) {
    const colW = (CONTENT_W - 8) / 2;
    const rightX = MARGIN + colW + 8;
    const lineH = 4.3;
    const paragraphGap = 1.2;

    const paragraphs: string[] = [];
    if (hasPaymentTerms(paymentTerms)) {
      const methods = paymentMethodLines(paymentTerms, total).map((m) => {
        const short = m.label.replace(/^Cartão de /i, '');
        const label = short.charAt(0).toUpperCase() + short.slice(1);
        // Só a condição ("em até 6x sem juros"), sem o valor da parcela.
        const detail = m.detail?.split(' · ')[0];
        return detail ? `${label} ${detail}` : label;
      });
      if (methods.length) paragraphs.push(withPeriod(methods.join(' · ')));
      const notes = paymentTerms.notes.trim().replace(/\s+/g, ' ');
      if (notes) paragraphs.push(withPeriod(notes));
    } else {
      paragraphs.push('A definir na aprovação.');
    }

    this.font('normal', 8.8, C.body);
    const leftLines = paragraphs.map((p) => truncateLines(this.doc, p, colW, 4));
    const rightLines = terms.map((t) => truncateLines(this.doc, t, colW, 4));
    const height = (blocks: string[][]) =>
      blocks.reduce((acc, l) => acc + l.length * lineH + paragraphGap, 0);
    const blockH = 6.5 + Math.max(height(leftLines), height(rightLines));
    this.ensureSpace(blockH + 6);

    this.sectionHeading('Forma de pagamento', MARGIN, this.y);
    this.sectionHeading('Termos e condições', rightX, this.y);

    const drawColumn = (blocks: string[][], x: number) => {
      let cy = this.y + 6.5;
      this.font('normal', 8.8, C.body);
      blocks.forEach((lines) => {
        this.text(lines, x, cy, { lineHeightFactor: 1.3 });
        cy += lines.length * lineH + paragraphGap;
      });
    };
    drawColumn(leftLines, MARGIN);
    drawColumn(rightLines, rightX);

    this.y += blockH + 7;
  }

  drawObservations(text: string) {
    this.font('normal', 8.8, C.body);
    const lines = truncateLines(this.doc, text, CONTENT_W, 8);
    if (lines.length === 0) return;
    const blockH = 6.5 + lines.length * 4.3;
    this.ensureSpace(blockH + 6);
    this.sectionHeading('Observações', MARGIN, this.y);
    this.font('normal', 8.8, C.body);
    this.text(lines, MARGIN, this.y + 6.5, { lineHeightFactor: 1.3 });
    this.y += blockH + 7;
  }

  /** Aceite: texto, assinatura do cliente e data. */
  drawAcceptance() {
    const blockH = 26;
    this.ensureSpace(blockH);
    this.sectionHeading('Aceite do orçamento', MARGIN, this.y);
    this.font('normal', 8.8, C.body);
    this.text('Declaro estar de acordo com os serviços e valores descritos neste orçamento.', MARGIN, this.y + 6);

    const lineY = this.y + 21;
    this.hline(lineY, '#94a3b8', MARGIN, 123, 0.25);
    this.hline(lineY, '#94a3b8', 155.7, RIGHT, 0.25);
    this.font('normal', 7.6, C.body);
    this.text('Assinatura do cliente', MARGIN, lineY + 4);
    this.text('Data', 155.7, lineY + 4);
    this.y += blockH;
  }

  /** Cantos, rodapé (endereço) e numeração em todas as páginas. */
  drawPageChrome(address: string) {
    const total = this.doc.getNumberOfPages();
    for (let page = 1; page <= total; page++) {
      this.doc.setPage(page);
      this.drawCorners();
      this.hline(FOOTER_Y);
      this.font('normal', 8, C.body);
      if (address) this.text(truncateLines(this.doc, address, 120, 1), MARGIN, FOOTER_Y + 5.6);
      const right = total > 1 ? `Gerado com Aplica PRO  ·  Página ${page} de ${total}` : 'Gerado com Aplica PRO';
      this.text(right, RIGHT, FOOTER_Y + 5.6, { align: 'right' });
    }
  }

  save(filename: string) {
    try {
      const blob = this.doc.output('blob');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      this.doc.save(filename);
    }
  }
}

/** Nome de arquivo sem acentos: "Orcamento_Joao_Servico_1A2B3C4D.pdf". */
function fileSafe(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/\s+/g, '_')
      .replace(/[^\w-]/g, '') || 'Cliente'
  );
}

/** "Avery Dennison 1105 EZRS · Branco para impressão." */
function materialDescription(material: Material | undefined): string {
  if (!material) return 'Material personalizado.';
  const name = material.name?.trim() || 'Material personalizado';
  const brand = material.brand?.trim();
  const product = brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name;
  const color = material.colorTexture?.replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
  return withPeriod(color ? `${product} · ${color}` : product);
}

/** Rótulo do item sem o prefixo da categoria ("Eletrodomésticos: Brastemp X" → "Geladeira Brastemp X"). */
function itemTitle(item: BudgetLineItem): string {
  const label = item.label.replace(/^(Eletrodomésticos|Móveis|Parede):\s*/i, '');
  const type = typeof item.editor?.selectedApplianceType === 'string' ? item.editor.selectedApplianceType.trim() : '';
  return type && !label.toLowerCase().startsWith(type.toLowerCase()) ? `${type} ${label}` : label;
}

export const pdfService = {
  generateBudgetPDF: async (budget: Budget, options?: { material?: Material | null }) => {
    let user = null;
    let materials: Awaited<ReturnType<typeof databaseService.getMaterials>> = [];
    let vehicles: Awaited<ReturnType<typeof databaseService.getVehicles>> = [];
    let profile = null;
    let settings: FinancialSettings | null = null;

    try {
      [user, materials, vehicles, settings] = await Promise.all([
        databaseService.getUser(),
        databaseService.getMaterials().catch(() => []),
        databaseService.getVehicles().catch(() => []),
        // Sem as configurações o PDF sai com os termos padrão.
        databaseService.getFinancialSettings().catch(() => null),
      ]);
      if (user) {
        profile = await databaseService.getProfile(user.id).catch(() => null);
      }
    } catch (e) {
      throw new Error(e instanceof Error ? e.message : 'Erro ao carregar dados para o PDF. Verifique sua conexão.');
    }

    try {
      // jsPDF só é baixado quando alguém gera um PDF (fora do bundle inicial).
      const [{ jsPDF: JsPDF }, logo] = await Promise.all([
        import('jspdf'),
        resolvePdfLogo(profile?.photoUrl),
      ]);
      const quoteTerms = resolveQuoteTerms(settings);
      const businessName = user?.businessName || 'Aplica PRO';
      const isAutomotive = budget.type === 'Automotivo';
      const lineItems = getBudgetLineItems(budget);

      const issued = parseDate(budget.date);
      const validUntilDate = new Date(issued);
      validUntilDate.setDate(validUntilDate.getDate() + quoteTerms.quoteValidityDays);

      const rows: PdfItemRow[] = lineItems.map((item) => {
        // Sem material = orçamento só de serviço (mão de obra).
        const serviceOnly = !item.materialId;
        const material = serviceOnly
          ? undefined
          : (options?.material && options.material.id === item.materialId ? options.material : undefined) ??
            materials.find((m) => m.id === item.materialId);
        const vehicleQty = Math.max(1, item.vehicleQuantity ?? 1);
        const vehicle = vehicles.find((v) => v.id === item.vehicleId);

        const pieces = isAutomotive
          ? item.items.map((p) => getPartInfo(p.partId, vehicle).name).filter((n): n is string => Boolean(n))
          : item.items
              .filter((p) => p.name && String(p.name).trim().length > 0)
              .map((p) => (p.quantity > 1 ? `${p.name} (${p.quantity}x)` : p.name!));
        const pieceCount = isAutomotive
          ? pieces.length
          : item.items.reduce((acc, p) => acc + Math.max(1, p.quantity || 1), 0);

        const piecesTitle =
          pieceCount === 0
            ? ''
            : isAutomotive
              ? vehicleQty > 1
                ? `${plural(pieceCount, 'peça', 'peças')} por veículo`
                : plural(pieceCount, 'peça incluída', 'peças incluídas')
              : plural(pieceCount, 'face incluída', 'faces incluídas');

        const mode = serviceOnly ? 'Somente mão de obra' : 'Material e instalação';
        return {
          title: itemTitle(item),
          subtitle: vehicleQty > 1 ? `${vehicleQty} veículos · ${mode}` : mode,
          description: serviceOnly ? 'Material não incluso no orçamento.' : materialDescription(material),
          piecesTitle,
          piecesText: piecesSentence(pieces),
          price: budgetNumber(item.totalPrice),
          priceNote: vehicleQty > 1 ? `Subtotal · ${vehicleQty} veículos` : undefined,
        };
      });

      // "BYD ATTO, Fiat Strada e Toyota Hilux" (sem o ano, que já está na tabela).
      const projectLabel =
        rows.length > 1
          ? joinWithE(rows.map((r) => r.title.replace(/\s*\(\d{4}\)\s*$/, '')))
          : (rows[0]?.title ?? '-');

      const pdf = new PdfBuilder(new JsPDF({ unit: 'mm', format: 'a4' }));

      pdf.drawHeader({
        businessName,
        logo,
        phone: formatPhone(profile?.phone),
        email: user?.email,
        ref: formatBudgetRef(budget.id),
        issueDate: formatShortDate(issued),
        validUntil: formatShortDate(validUntilDate),
      });

      pdf.drawParties({
        customerName: pdfText(budget.customerName, '-'),
        projectHeading: isAutomotive ? 'Envelopamento automotivo' : 'Envelopamento decorativo',
        projectLabel,
      });

      pdf.drawItemsTable(rows);
      pdf.drawTotal(budgetNumber(budget.totalPrice));
      pdf.drawPaymentAndTerms(budget.paymentTerms, budgetNumber(budget.totalPrice), quoteTermsLines(quoteTerms));

      if (budget.description?.trim()) {
        pdf.drawObservations(budget.description.trim());
      }

      pdf.drawAcceptance();
      pdf.drawPageChrome(pdfText(profile?.address).trim());

      pdf.save(`Orcamento_${fileSafe(pdfText(budget.customerName, 'Cliente'))}_${formatBudgetRef(budget.id)}.pdf`);
    } catch (e) {
      console.error('[pdfService]', e);
      throw new Error(e instanceof Error ? e.message : 'Erro ao montar o PDF. Tente novamente.');
    }
  },
};
