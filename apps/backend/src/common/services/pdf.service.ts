import { Injectable } from '@nestjs/common';
// Voir la note dans create-app.ts : "import * as X" casse au runtime sur le bundler
// serverless de Vercel pour un module CJS à export unique. Style require() sans ambiguïté.
import PDFDocument = require('pdfkit');
import { CompanyEntity } from '../../entities/company.entity';
import { InvoiceEntity } from '../../entities/invoice.entity';
import { BusinessPlanEntity } from '../../entities/business-plan.entity';
import { JournalEntryEntity } from '../../entities/journal-entry.entity';
import { BulletinPaieEntity } from '../../entities/bulletin-paie.entity';
import { EmployeeEntity } from '../../entities/employee.entity';
import type { FinancialReportBilan, CompteDeResultat } from '@financepro/shared';
import { FiscalDeclaration } from '../../modules/reports/reports.service';

function toBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

function formatMoney(value: number, currency: string): string {
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(value)} ${currency}`;
}

function sanitizeHexColor(value: string | undefined, fallback: string): string {
  if (!value) return fallback;
  const trimmed = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function decodeImageDataUrl(dataUrl?: string): Buffer | null {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  try {
    return Buffer.from(match[2], 'base64');
  } catch {
    return null;
  }
}

function resolveCompanyBranding(company?: CompanyEntity | null) {
  const b = company?.branding || {};
  const primary = sanitizeHexColor(b.primaryColor, '#1E1060');
  const secondary = sanitizeHexColor(b.secondaryColor, '#6B4EFF');
  const accent = sanitizeHexColor(b.accentColor, '#059669');
  const fontStyle = b.fontStyle || 'MODERNE';
  const fontRegular = fontStyle === 'CLASSIQUE' ? 'Times-Roman' : fontStyle === 'TECHNIQUE' ? 'Courier' : 'Helvetica';
  const fontBold = fontStyle === 'CLASSIQUE' ? 'Times-Bold' : fontStyle === 'TECHNIQUE' ? 'Courier-Bold' : 'Helvetica-Bold';
  return {
    primary,
    secondary,
    accent,
    fontRegular,
    fontBold,
    slogan: b.slogan?.trim() || '',
    headerLayout: b.headerLayout || 'GAUCHE',
    footerMentions: b.footerMentions?.trim() || '',
    invoicePaymentTerms: b.invoicePaymentTerms?.trim() || '',
    showLogo: b.showLogoOnDocuments !== false,
    showStamp: b.showStampOnDocuments !== false,
    logoBuffer: b.showLogoOnDocuments !== false ? decodeImageDataUrl(company?.logo) : null,
    stampBuffer: b.showStampOnDocuments !== false ? decodeImageDataUrl(b.stampImage) : null,
    signatureBuffer: b.showStampOnDocuments !== false ? decodeImageDataUrl(b.signatureImage) : null,
    signatoryName: b.signatoryName?.trim() || '',
    signatoryTitle: b.signatoryTitle?.trim() || '',
  };
}

function drawHeader(doc: PDFKit.PDFDocument, company: CompanyEntity, title: string) {
  const brand = resolveCompanyBranding(company);
  const startY = doc.y;
  const rightEdge = doc.page.width - doc.page.margins.right;
  if (brand.logoBuffer) {
    try {
      doc.image(brand.logoBuffer, rightEdge - 56, startY - 4, { fit: [56, 42], align: 'right', valign: 'center' });
    } catch {
      // ignore unsupported image
    }
  }
  doc.fillColor(brand.primary).fontSize(16).font(brand.fontBold).text(company.legalName || company.name || 'Société', {
    align: 'left',
    width: rightEdge - doc.x - 66,
  });
  if (brand.slogan) {
    doc.fontSize(8.5).font(brand.fontRegular).fillColor(brand.secondary).text(brand.slogan);
  }
  doc.fontSize(9).font(brand.fontRegular).fillColor('#444444');
  const infoParts = [company.address, company.city, company.country].filter(Boolean);
  if (infoParts.length) doc.text(infoParts.join(', '));
  const idParts = [company.rccm ? `RCCM : ${company.rccm}` : '', company.nif ? `NIU / NIF : ${company.nif}` : ''].filter(Boolean);
  if (idParts.length) doc.text(idParts.join('  |  '));
  doc.moveDown(0.8);
  doc.fillColor(brand.primary).fontSize(14).font(brand.fontBold).text(title, { align: 'center' });
  doc.moveDown(0.6);
  doc.strokeColor(brand.primary).lineWidth(1.5).moveTo(doc.x, doc.y).lineTo(rightEdge, doc.y).stroke();
  doc.moveDown(1);
}

@Injectable()
export class PdfService {
  async generateInvoicePdf(invoice: InvoiceEntity, company: CompanyEntity): Promise<Buffer> {
    const doc = new PDFDocument({ margin: 50, size: 'A4', info: { Title: invoice.invoiceNumber, Author: company.name || 'MELO COMPTA' } }) as unknown as PDFKit.PDFDocument;
    const currency = company.currency || 'FCFA';
    const PAGE_W = doc.page.width;
    const MARGIN = 50;
    const INNER_W = PAGE_W - MARGIN * 2;

    const brand = resolveCompanyBranding(company);
    const colorPrimary = brand.primary;
    const colorSecondary = brand.secondary;
    const colorAccent = brand.accent;
    const colorDark    = '#1a1a2e';
    const colorGray    = '#6b7280';
    const colorLight   = '#f8fafc';
    const colorLine    = '#e2e8f0';

    const fmtMoney = (v: number) =>
      new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(v || 0) + ' ' + currency;

    // ── Bande de couleur en haut (charte graphique entreprise) ───────────────
    doc.rect(0, 0, PAGE_W, 8).fill(colorPrimary);

    // ── En-tête : Titre + Logo réel (ou monogramme aux couleurs entreprise) ──
    const titleY = 28;
    doc.fillColor(colorPrimary)
       .font(brand.fontBold)
       .fontSize(26)
       .text(`Facture n° ${invoice.invoiceNumber.replace('FAC-', '')}`, MARGIN, titleY, { width: 350 });
    if (brand.slogan) {
      doc.fillColor(colorSecondary).font(brand.fontRegular).fontSize(8.5).text(brand.slogan, MARGIN, titleY + 31, { width: 350 });
    }

    if (brand.logoBuffer) {
      try {
        doc.image(brand.logoBuffer, PAGE_W - MARGIN - 86, titleY - 2, { fit: [86, 56], align: 'right', valign: 'center' });
      } catch {
        // fallback monogramme ci-dessous
        const circleX = PAGE_W - MARGIN - 30;
        const circleY = titleY + 22;
        doc.save().circle(circleX, circleY, 26).fill(colorSecondary);
        doc.fillColor('#ffffff').font(brand.fontBold).fontSize(13).text((company.name || 'MC').slice(0, 2).toUpperCase(), circleX - 18, circleY - 7, { width: 36, align: 'center' });
        doc.restore();
      }
    } else if (brand.showLogo) {
      const circleX = PAGE_W - MARGIN - 30;
      const circleY = titleY + 22;
      doc.save().circle(circleX, circleY, 26).fill(colorSecondary);
      doc.fillColor('#ffffff').font(brand.fontBold).fontSize(13).text((company.name || 'MC').slice(0, 2).toUpperCase(), circleX - 18, circleY - 7, { width: 36, align: 'center' });
      doc.restore();
    }

    // Badge statut si payée
    const inv = invoice as any;
    if (invoice.status === 'PAYE') {
      const badgeY = titleY + 46;
      doc.fontSize(8).font(brand.fontRegular).fillColor(colorAccent)
         .text(`Acquittée le ${inv.paymentDate || invoice.date}${inv.paymentMode ? ' · ' + inv.paymentMode : ''}${inv.paymentReference ? ' n°' + inv.paymentReference : ''}`, MARGIN, badgeY);
    }

    // ── Ligne séparatrice ────────────────────────────────────────────────────
    const sep1Y = 100;
    doc.strokeColor(colorLine).lineWidth(1).moveTo(MARGIN, sep1Y).lineTo(PAGE_W - MARGIN, sep1Y).stroke();

    // ── Bloc Émetteur / Destinataire ─────────────────────────────────────────
    const blockY = sep1Y + 15;
    const col2X  = MARGIN + INNER_W / 2 + 10;

    // Émetteur
    doc.fillColor(colorGray).font('Helvetica').fontSize(7.5).text('DE', MARGIN, blockY, { characterSpacing: 2 });
    doc.fillColor(colorDark).font('Helvetica-Bold').fontSize(11).text(company.name || 'VOTRE ENTREPRISE', MARGIN, blockY + 12);
    doc.fillColor(colorGray).font('Helvetica').fontSize(8.5);
    if (company.address) doc.text(company.address, MARGIN, doc.y);
    if (company.city || company.country) doc.text([company.city, company.country].filter(Boolean).join(', '), MARGIN, doc.y);
    if (company.phone) doc.text(`Tél : ${company.phone}`, MARGIN, doc.y);
    if (company.nif)   doc.text(`NIU : ${company.nif}`, MARGIN, doc.y);
    if (company.rccm)  doc.text(`RCCM : ${company.rccm}`, MARGIN, doc.y);

    // Destinataire
    doc.fillColor(colorGray).font('Helvetica').fontSize(7.5).text('À', col2X, blockY, { characterSpacing: 2 });
    doc.fillColor(colorDark).font('Helvetica-Bold').fontSize(11).text(invoice.tierName || 'CLIENT', col2X, blockY + 12);
    doc.fillColor(colorGray).font('Helvetica').fontSize(8.5).text('Douala, Cameroun', col2X, blockY + 28);

    // ── Grille Métadonnées ───────────────────────────────────────────────────
    const metaY = blockY + 85;
    doc.rect(MARGIN, metaY, INNER_W, 28).fill(colorLight);
    const metaCols = [
      { label: 'Date', value: invoice.date || '—' },
      { label: 'Échéance', value: invoice.dueDate || '—' },
      { label: 'Mode de règlement', value: inv.paymentMode || '—' },
      { label: 'Référence', value: inv.paymentReference || '—' },
    ];
    const metaColW = INNER_W / metaCols.length;
    metaCols.forEach((m, i) => {
      const mx = MARGIN + i * metaColW + 8;
      doc.fillColor(colorGray).font('Helvetica').fontSize(7).text(m.label.toUpperCase(), mx, metaY + 5, { width: metaColW - 16 });
      doc.fillColor(colorDark).font('Helvetica-Bold').fontSize(8.5).text(m.value, mx, metaY + 14, { width: metaColW - 16 });
    });

    // ── Tableau des lignes articles ───────────────────────────────────────────
    const tblY  = metaY + 38;
    const tblHdrH = 20;
    const cols = {
      desc:  { x: MARGIN,       w: 180 },
      qty:   { x: MARGIN + 185, w: 40  },
      unit:  { x: MARGIN + 230, w: 50  },
      pu:    { x: MARGIN + 285, w: 75  },
      tva:   { x: MARGIN + 365, w: 40  },
      total: { x: MARGIN + 410, w: 85  },
    };

    // Header du tableau
    doc.rect(MARGIN, tblY, INNER_W, tblHdrH).fill(colorDark);
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(7.5);
    doc.text('DÉSIGNATION', cols.desc.x + 4, tblY + 6, { width: cols.desc.w });
    doc.text('QTÉ',  cols.qty.x,   tblY + 6, { width: cols.qty.w,   align: 'center' });
    doc.text('UNITÉ',cols.unit.x,  tblY + 6, { width: cols.unit.w,  align: 'center' });
    doc.text('PU HT ('+currency+')', cols.pu.x, tblY + 6, { width: cols.pu.w, align: 'right' });
    doc.text('TVA%', cols.tva.x,   tblY + 6, { width: cols.tva.w,   align: 'right' });
    doc.text('TOTAL TTC', cols.total.x, tblY + 6, { width: cols.total.w, align: 'right' });

    // Lignes
    let rowY = tblY + tblHdrH;
    const items = invoice.items || [];
    items.forEach((item, i) => {
      const bg = i % 2 === 0 ? '#ffffff' : colorLight;
      const rowH = 22;
      doc.rect(MARGIN, rowY, INNER_W, rowH).fill(bg);
      doc.fillColor(colorDark).font('Helvetica').fontSize(8);
      doc.text(item.description || '—', cols.desc.x + 4, rowY + 7, { width: cols.desc.w - 8 });
      doc.text(String(item.quantity), cols.qty.x, rowY + 7, { width: cols.qty.w, align: 'center' });
      doc.text((item as any).unit || 'u', cols.unit.x, rowY + 7, { width: cols.unit.w, align: 'center' });
      doc.text(fmtMoney(Number(item.unitPrice)), cols.pu.x, rowY + 7, { width: cols.pu.w, align: 'right' });
      doc.text(`${item.tvaRate || 0} %`, cols.tva.x, rowY + 7, { width: cols.tva.w, align: 'right' });
      doc.font('Helvetica-Bold').text(fmtMoney(Number(item.totalTTC)), cols.total.x, rowY + 7, { width: cols.total.w, align: 'right' });
      rowY += rowH;
    });
    if (items.length === 0) {
      doc.rect(MARGIN, rowY, INNER_W, 22).fill('#ffffff');
      doc.fillColor(colorGray).font('Helvetica').fontSize(8).text('Aucune ligne', MARGIN + 4, rowY + 7);
      rowY += 22;
    }

    // Ligne de fin tableau
    doc.strokeColor(colorLine).lineWidth(1).moveTo(MARGIN, rowY).lineTo(PAGE_W - MARGIN, rowY).stroke();

    // ── Décompte financier (bas droite) ──────────────────────────────────────
    const sumX    = PAGE_W - MARGIN - 220;
    const sumW    = 220;
    let   sumY    = rowY + 12;
    const lineH   = 16;

    const subHT    = Number(invoice.subtotalHT)   || 0;
    const remAmt   = Number(inv.remiseAmount)  || 0;
    const eAmt     = Number(inv.escompteAmount)|| 0;
    const portHT   = Number(inv.transportHT)   || 0;
    const totalTVA = Number(invoice.totalTVA)      || 0;
    const totalTTC = Number(invoice.totalTTC)      || 0;
    const totalAIR = Number(invoice.totalAIR)      || 0;
    const netAPayer= Number(inv.netAPayer) || (totalTTC - totalAIR);

    const summaryRows: { label: string; value: string; bold?: boolean; color?: string }[] = [];
    summaryRows.push({ label: 'Sous-total HT', value: fmtMoney(subHT) });
    if (remAmt > 0) summaryRows.push({ label: `Remise (${inv.remiseRate || 0} %)`, value: `-${fmtMoney(remAmt)}`, color: '#059669' });
    if (eAmt   > 0) summaryRows.push({ label: `Escompte (${inv.escompteRate || 0} %)`, value: `-${fmtMoney(eAmt)}`, color: '#059669' });
    if (portHT > 0) summaryRows.push({ label: 'Transport & frais', value: `+${fmtMoney(portHT)}`, color: '#4f46e5' });
    summaryRows.push({ label: 'TVA', value: `+${fmtMoney(totalTVA)}`, color: '#059669' });
    summaryRows.push({ label: 'Total TTC', value: fmtMoney(totalTTC), bold: true });
    if (totalAIR > 0) summaryRows.push({ label: `Retenue AIR (${invoice.airRate || 0} %)`, value: `-${fmtMoney(totalAIR)}`, color: '#d97706' });

    summaryRows.forEach(row => {
      doc.fillColor(row.color || colorGray).font(row.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8.5);
      doc.text(row.label, sumX, sumY, { width: 140 });
      doc.text(row.value, sumX + 140, sumY, { width: 80, align: 'right' });
      sumY += lineH;
    });

    // Ligne double NET À PAYER
    sumY += 4;
    doc.strokeColor(colorPrimary).lineWidth(1.5).moveTo(sumX, sumY).lineTo(sumX + sumW, sumY).stroke();
    sumY += 6;
    doc.fillColor(colorPrimary).font(brand.fontBold).fontSize(11);
    doc.text('NET À PAYER', sumX, sumY, { width: 130 });
    doc.text(fmtMoney(netAPayer), sumX + 130, sumY, { width: 90, align: 'right' });

    // Conditions de règlement + Cachet / Signature officiels (si configurés)
    const termsY = Math.max(rowY + 14, sumY - 40);
    if (brand.invoicePaymentTerms) {
      doc.fillColor(colorDark).font(brand.fontBold).fontSize(7.5).text('CONDITIONS DE RÈGLEMENT', MARGIN, termsY, { width: 245 });
      doc.fillColor(colorGray).font(brand.fontRegular).fontSize(7.5).text(brand.invoicePaymentTerms, MARGIN, termsY + 11, { width: 245 });
    }
    if (brand.showStamp && (brand.stampBuffer || brand.signatureBuffer)) {
      const stampBaseY = Math.min(sumY + 26, doc.page.height - 155);
      if (brand.stampBuffer) {
        try {
          doc.image(brand.stampBuffer, sumX + 10, stampBaseY, { fit: [78, 52], align: 'center', valign: 'center' });
        } catch {
          // ignore
        }
      }
      if (brand.signatureBuffer) {
        try {
          doc.image(brand.signatureBuffer, sumX + 105, stampBaseY, { fit: [95, 48], align: 'center', valign: 'center' });
        } catch {
          // ignore
        }
      }
      if (brand.signatoryName || brand.signatoryTitle) {
        doc.fillColor(colorGray).font(brand.fontRegular).fontSize(7)
          .text([brand.signatoryTitle, brand.signatoryName].filter(Boolean).join(' — '), sumX, stampBaseY + 54, { width: sumW, align: 'center' });
      }
    }

    // ── Pied de page : coordonnées bancaires & mentions légales ──────────────
    const footerY = doc.page.height - 82;
    doc.rect(MARGIN, footerY - 5, INNER_W, 1).fill(colorLine);

    const footerCols = [
      { title: 'Siège social', lines: [company.address || '—', [company.city, company.country].filter(Boolean).join(', ')] },
      { title: 'Coordonnées', lines: [company.phone ? `Tél : ${company.phone}` : '—', company.email || '—'] },
      { title: 'Coordonnées bancaires', lines: [company.bankName ? `Banque : ${company.bankName}` : '—', company.bankAccount ? `N° compte : ${company.bankAccount}` : '—'] },
    ];
    const fcW = INNER_W / 3;
    footerCols.forEach((fc, i) => {
      const fx = MARGIN + i * fcW;
      doc.fillColor(colorDark).font(brand.fontBold).fontSize(7.5).text(fc.title, fx, footerY + 2, { width: fcW - 10 });
      doc.fillColor(colorGray).font(brand.fontRegular).fontSize(7);
      fc.lines.forEach(l => { doc.text(l, fx, doc.y, { width: fcW - 10 }); });
    });

    const legalFooter = brand.footerMentions || `${company.legalName || company.name || 'MELO COMPTA'} · Conforme SYSCOHADA Révisé`;
    doc.fillColor(colorGray).font(brand.fontRegular).fontSize(6.5)
       .text(legalFooter, MARGIN, doc.page.height - 22, { align: 'center', width: INNER_W });

    return toBuffer(doc);
  }



  async generateBilanPdf(bilan: FinancialReportBilan, company: CompanyEntity): Promise<Buffer> {
    const doc = new PDFDocument({ margin: 50, size: 'A4' }) as unknown as PDFKit.PDFDocument;
    const currency = company.currency || 'XAF';
    drawHeader(doc, company, 'BILAN (SYSCOHADA)');

    const renderColumn = (title: string, items: { label: string; net: number }[], total: number) => {
      doc.font('Helvetica-Bold').fontSize(10).text(title);
      doc.moveDown(0.3);
      doc.font('Helvetica').fontSize(8);
      for (const item of items) {
        if (Math.abs(item.net) < 0.01) continue;
        doc.text(item.label, 50, doc.y, { continued: true, width: 350 });
        doc.text(formatMoney(item.net, currency), { align: 'right' });
      }
      doc.moveDown(0.3);
      doc.font('Helvetica-Bold').text(`Total : ${formatMoney(total, currency)}`);
      doc.moveDown(1);
    };

    renderColumn('ACTIF IMMOBILISÉ', bilan.actif.immobilise, bilan.actif.immobilise.reduce((s, i) => s + i.net, 0));
    renderColumn('ACTIF CIRCULANT', bilan.actif.circulant, bilan.actif.circulant.reduce((s, i) => s + i.net, 0));
    renderColumn('TRÉSORERIE ACTIF', bilan.actif.tresorerie, bilan.actif.tresorerie.reduce((s, i) => s + i.net, 0));
    doc.font('Helvetica-Bold').fontSize(11).text(`TOTAL ACTIF : ${formatMoney(bilan.actif.totalActif, currency)}`);
    doc.moveDown(1.5);

    renderColumn('CAPITAUX PROPRES', bilan.passif.capitauxPropres, bilan.passif.capitauxPropres.reduce((s, i) => s + i.net, 0));
    renderColumn('DETTES FINANCIÈRES', bilan.passif.dettesFinancieres, bilan.passif.dettesFinancieres.reduce((s, i) => s + i.net, 0));
    renderColumn('PASSIF CIRCULANT', bilan.passif.passifCirculant, bilan.passif.passifCirculant.reduce((s, i) => s + i.net, 0));
    renderColumn('TRÉSORERIE PASSIF', bilan.passif.tresoreriePassif, bilan.passif.tresoreriePassif.reduce((s, i) => s + i.net, 0));
    doc.font('Helvetica-Bold').fontSize(11).text(`TOTAL PASSIF : ${formatMoney(bilan.passif.totalPassif, currency)}`);

    return toBuffer(doc);
  }

  async generateCompteResultatPdf(cr: CompteDeResultat, company: CompanyEntity): Promise<Buffer> {
    const doc = new PDFDocument({ margin: 50, size: 'A4' }) as unknown as PDFKit.PDFDocument;
    const currency = company.currency || 'XAF';
    drawHeader(doc, company, 'COMPTE DE RÉSULTAT (SYSCOHADA)');

    const rows: [string, number, boolean?][] = [
      ["Chiffre d'affaires", cr.chiffreAffaires],
      ['Achats de marchandises', -cr.achatsMarchandises],
      ['Marge brute', cr.margeBrute, true],
      ['Consommations intermédiaires', -cr.consommationsIntermediaires],
      ['Valeur ajoutée', cr.valeurAjoutee, true],
      ['Charges de personnel', -cr.chargesPersonnel],
      ["Excédent Brut d'Exploitation (EBE)", cr.ebe, true],
      ['Dotations aux amortissements', -cr.dotationsAmortissements],
      ["Résultat d'exploitation", cr.resultatExploitation, true],
      ['Charges financières', -cr.chargesFinancieres],
      ['Produits financiers', cr.produitsFinanciers],
      ['Résultat financier', cr.resultatFinancier, true],
      ['Résultat HAO', cr.resultatHAO, true],
      ['Impôt sur les bénéfices', -cr.impotSurBenefices],
      ['RÉSULTAT NET', cr.resultatNet, true],
    ];

    doc.fontSize(9);
    for (const [label, value, isTotal] of rows) {
      doc.font(isTotal ? 'Helvetica-Bold' : 'Helvetica');
      doc.text(label, 50, doc.y, { continued: true, width: 350 });
      doc.text(formatMoney(value, currency), { align: 'right' });
      if (isTotal) doc.moveDown(0.3);
    }

    return toBuffer(doc);
  }

  async generateFiscalDeclarationPdf(declaration: FiscalDeclaration, company: CompanyEntity): Promise<Buffer> {
    const doc = new PDFDocument({ margin: 50, size: 'A4' }) as unknown as PDFKit.PDFDocument;
    const currency = company.currency || 'XAF';
    drawHeader(doc, company, `DÉCLARATION FISCALE — ${declaration.periodLabel}`);

    doc.font('Helvetica-Bold').fontSize(11).text('TVA (Taxe sur la Valeur Ajoutée)');
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(9);
    doc.text(`TVA collectée (compte 443) : ${formatMoney(declaration.tvaCollectee, currency)}`);
    doc.text(`TVA récupérable (compte 445) : ${formatMoney(declaration.tvaRecuperable, currency)}`);
    doc.font('Helvetica-Bold').text(
      declaration.tvaAPayer >= 0
        ? `TVA à reverser : ${formatMoney(declaration.tvaAPayer, currency)}`
        : `Crédit de TVA à reporter : ${formatMoney(-declaration.tvaAPayer, currency)}`,
    );
    doc.moveDown(1);

    doc.font('Helvetica-Bold').fontSize(11).text('AIR (Acompte sur Impôt sur le Revenu / Retenue à la source)');
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(9);
    doc.text(`Retenues subies sur ventes (à valoir sur l'IS, non reversées par l'entreprise) : ${formatMoney(declaration.airSurVentes, currency)}`);
    doc.text(`Retenues opérées sur achats (à reverser par l'entreprise) : ${formatMoney(declaration.airSurAchats, currency)}`);
    doc.font('Helvetica-Bold').text(`AIR à reverser au Trésor : ${formatMoney(declaration.airTotal, currency)}`);

    doc.moveDown(2);
    doc.font('Helvetica').fontSize(8).fillColor('#888888').text(
      "Déclaration indicative générée à partir du Grand Livre et des factures validées — à vérifier avant transmission à l'administration fiscale.",
      { width: 495 },
    );

    return toBuffer(doc);
  }

  async generateBusinessPlanPdf(plan: BusinessPlanEntity, company: CompanyEntity): Promise<Buffer> {
    const doc = new PDFDocument({ margin: 50, size: 'A4', bufferPages: true }) as unknown as PDFKit.PDFDocument;
    const currency = company.currency || 'XAF';
    drawHeader(doc, company, plan.title);

    doc.font('Helvetica-Bold').fontSize(11).text('Description du projet');
    doc.font('Helvetica').fontSize(9).text(plan.projectDescription, { width: 495 });
    doc.moveDown(1);

    doc.font('Helvetica-Bold').fontSize(11).text('Hypothèses du porteur de projet');
    doc.font('Helvetica').fontSize(9);
    doc.text(`Investissement recherché : ${formatMoney(Number(plan.investmentAmount), currency)}`);
    doc.text(`Chiffre d'affaires prévisionnel année 1 : ${formatMoney(Number(plan.year1Revenue), currency)}`);
    doc.text(`Croissance annuelle prévue : ${plan.revenueGrowthRatePercent}%`);
    doc.text(`Charges variables : ${plan.variableCostPercent}% du CA`);
    doc.text(`Charges fixes annuelles : ${formatMoney(Number(plan.fixedCostsAnnual), currency)}`);
    doc.text(`Taux d'actualisation retenu : ${plan.discountRatePercent}%`);
    doc.moveDown(1);

    doc.font('Helvetica-Bold').fontSize(11).text('Projections financières');
    doc.moveDown(0.3);
    const tableTop = doc.y;
    doc.font('Helvetica-Bold').fontSize(9);
    doc.text('Année', 50, tableTop);
    doc.text('CA', 130, tableTop);
    doc.text('Charges var.', 250, tableTop);
    doc.text('Charges fixes', 370, tableTop);
    doc.text('Flux net', 470, tableTop);
    doc.moveTo(50, tableTop + 15).lineTo(545, tableTop + 15).stroke();
    let y = tableTop + 22;
    doc.font('Helvetica').fontSize(9);
    for (const p of plan.projections) {
      doc.text(`An ${p.year}`, 50, y);
      doc.text(formatMoney(p.revenue, currency), 130, y);
      doc.text(formatMoney(p.variableCosts, currency), 250, y);
      doc.text(formatMoney(p.fixedCosts, currency), 370, y);
      doc.text(formatMoney(p.netCashFlow, currency), 470, y);
      y += 18;
    }
    doc.moveDown(2);

    doc.font('Helvetica-Bold').fontSize(11).text('Indicateurs de viabilité');
    doc.font('Helvetica').fontSize(9);
    doc.text(`VAN (au taux de ${plan.discountRatePercent}%) : ${formatMoney(Number(plan.van), currency)}`);
    doc.text(`TRI : ${plan.tri !== null ? Number(plan.tri).toFixed(1) + '%' : 'non calculable avec ces hypothèses'}`);
    doc.text(
      `Seuil de rentabilité : ${Number.isFinite(Number(plan.seuilRentabilite)) ? formatMoney(Number(plan.seuilRentabilite), currency) + ' de CA annuel' : 'non atteignable avec ces hypothèses'}`,
    );
    doc.font('Helvetica-Bold').text(`Score de crédibilité indicatif : ${plan.creditScore}/100`);
    doc.font('Helvetica').fontSize(7).fillColor('#888888').text('(indicateur interne, ne constitue pas une notation bancaire officielle)');
    doc.fillColor('#000000');
    doc.moveDown(1);

    doc.font('Helvetica-Bold').fontSize(13).text('Business Plan Détaillé');
    doc.moveDown(0.5);
    const narrativeLines = plan.narrative.split('\n');
    for (const line of narrativeLines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (trimmed.startsWith('## ')) {
        doc.moveDown(0.5);
        doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f2d5e').text(trimmed.substring(3), { width: 495 });
        doc.fillColor('#000000');
        doc.moveDown(0.2);
      } else {
        // Retire les marqueurs markdown **gras** que le modèle ajoute parfois (ex: dans le SWOT) :
        // pdfkit ne supporte pas le gras inline sans découper le texte en runs, donc on affiche du
        // texte propre plutôt que des astérisques littéraux.
        doc.font('Helvetica').fontSize(9).text(trimmed.replace(/\*\*/g, ''), { width: 495 });
        doc.moveDown(0.2);
      }
    }

    doc.fontSize(8).fillColor('#888888').text(
      'Document généré automatiquement à partir des données réelles de l\'entreprise et des hypothèses fournies — à faire relire avant transmission à un partenaire financier.',
      50,
      doc.page.height - 60,
      { align: 'center', width: 495 },
    );

    return toBuffer(doc);
  }

  async generateManagementReportPdf(
    company: CompanyEntity,
    bilan: FinancialReportBilan,
    cr: CompteDeResultat,
    aiSummary: string,
  ): Promise<Buffer> {
    const doc = new PDFDocument({ margin: 50, size: 'A4' }) as unknown as PDFKit.PDFDocument;
    const currency = company.currency || 'XAF';
    
    drawHeader(doc, company, 'RAPPORT MENSUEL DE GESTION');
    
    doc.moveDown(1);
    doc.font('Helvetica-Bold').fontSize(14).fillColor('#1E1060').text('Synthèse des Performances Financières');
    doc.moveDown(0.5);
    
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#000000').text('Indicateurs Clés :');
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(9);
    doc.text(`- Chiffre d'Affaires de la période : ${formatMoney(cr.chiffreAffaires, currency)}`);
    doc.text(`- Marge Brute : ${formatMoney(cr.margeBrute, currency)}`);
    doc.text(`- Excédent Brut d'Exploitation (EBITDA) : ${formatMoney(cr.ebe, currency)}`);
    doc.text(`- Résultat d'Exploitation : ${formatMoney(cr.resultatExploitation, currency)}`);
    doc.text(`- Résultat Net de l'exercice : ${formatMoney(cr.resultatNet, currency)}`);
    
    doc.moveDown(1.5);
    doc.font('Helvetica-Bold').fontSize(14).fillColor('#1E1060').text('Analyse Stratégique & Recommandations IA');
    doc.moveDown(0.5);
    
    doc.font('Helvetica').fontSize(9.5).fillColor('#333333');
    doc.text(aiSummary.replace(/\*\*/g, ''), { align: 'justify', width: 495 });
    
    doc.fontSize(8).fillColor('#888888').text(
      'Document confidentiel à usage interne généré automatiquement par MELO COMPTA IA.',
      50,
      doc.page.height - 60,
      { align: 'center', width: 495 },
    );

    return toBuffer(doc);
  }

  async generateJournalPdf(
    journalType: string,
    entries: JournalEntryEntity[],
    company: CompanyEntity,
    accountLabelsMap: Map<string, string> = new Map(),
  ): Promise<Buffer> {
    const normalizedType = (journalType || 'TOUS').toUpperCase();
    const journalMeta: Record<string, { code: string; title: string }> = {
      TOUS: { code: 'GENERAL', title: 'LIVRE-JOURNAL CENTRALISE (TOUS LES JOURNAUX)' },
      VENTES: { code: 'VT', title: 'JOURNAL AUXILIAIRE DES VENTES (VT)' },
      ACHATS: { code: 'AC', title: 'JOURNAL AUXILIAIRE DES ACHATS (AC)' },
      BANQUE: { code: 'BQ', title: 'JOURNAL AUXILIAIRE DE BANQUE (BQ)' },
      CAISSE: { code: 'CA', title: 'JOURNAL AUXILIAIRE DE CAISSE (CA)' },
      SALAIRES: { code: 'SA', title: 'JOURNAL AUXILIAIRE DES SALAIRES (SA)' },
      OD: { code: 'OD', title: 'JOURNAL DES OPERATIONS DIVERSES (OD)' },
    };
    const meta = journalMeta[normalizedType] || journalMeta.TOUS;
    const currency = company?.currency || 'FCFA';
    const showJournalCol = normalizedType === 'TOUS';

    // PDFKit Helvetica ne gère pas bien l'espace insécable étroit (\u202F) produit par Intl('fr-FR')
    const fmtPdfMoney = (v: number) =>
      `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
        .format(Math.round(v || 0))
        .replace(/[\u00A0\u202F]/g, ' ')} ${currency}`;

    const doc = new PDFDocument({
      margin: 34,
      size: 'A4',
      layout: 'landscape',
      info: {
        Title: `${meta.title} - ${company?.name || 'MELO COMPTA'}`,
        Author: company?.name || 'MELO COMPTA',
      },
    }) as unknown as PDFKit.PDFDocument;

    const MARGIN = 34;
    const PAGE_W = doc.page.width;
    const PAGE_H = doc.page.height;
    const INNER_W = PAGE_W - MARGIN * 2;

    const sortedEntries = [...entries].sort(
      (a, b) => (a.date || '').localeCompare(b.date || '') || (a.entryNumber || '').localeCompare(b.entryNumber || ''),
    );

    const totalDebit = sortedEntries.reduce(
      (sum, e) => sum + (e.lines || []).reduce((s, l) => s + (Number(l.debit) || 0), 0),
      0,
    );
    const totalCredit = sortedEntries.reduce(
      (sum, e) => sum + (e.lines || []).reduce((s, l) => s + (Number(l.credit) || 0), 0),
      0,
    );
    const totalLinesCount = sortedEntries.reduce((sum, e) => sum + (e.lines?.length || 0), 0);
    const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01;
    const dates = sortedEntries.map((e) => e.date).filter(Boolean).sort();
    const periodLabel = dates.length > 0 ? `Du ${dates[0]} au ${dates[dates.length - 1]}` : 'Exercice en cours';

    // ── Bandeau haut ────────────────────────────────────────────────────────
    doc.rect(0, 0, PAGE_W, 6).fill('#1e1060');

    // En-tête entreprise & titre document
    const headerTop = 20;
    doc.fillColor('#1e1060').font('Helvetica-Bold').fontSize(14).text(company?.name || 'ENTREPRISE', MARGIN, headerTop, { width: INNER_W * 0.52 });
    doc.fillColor('#475569').font('Helvetica').fontSize(8.5);
    doc.text('Comptabilite Generale - Referentiel SYSCOHADA Revise (AUDCIF)', MARGIN, doc.y + 1);
    const legalLine = [
      company?.rccm ? `RCCM : ${company.rccm}` : null,
      company?.nif ? `NIU / NIF : ${company.nif}` : null,
    ].filter(Boolean).join('   |   ');
    if (legalLine) doc.text(legalLine, MARGIN, doc.y + 1);
    const addrLine = [company?.address, company?.city, company?.country].filter(Boolean).join(', ');
    if (addrLine) doc.text(addrLine, MARGIN, doc.y + 1);

    doc.fillColor('#4c1d95').font('Helvetica-Bold').fontSize(12)
      .text(meta.title, MARGIN + INNER_W * 0.48, headerTop, { width: INNER_W * 0.52, align: 'right' });
    doc.fillColor('#334155').font('Helvetica').fontSize(8.5)
      .text(`Periode : ${periodLabel}`, MARGIN + INNER_W * 0.48, headerTop + 17, { width: INNER_W * 0.52, align: 'right' });
    const nowStr = new Date().toLocaleDateString('fr-FR');
    doc.fillColor('#64748b').fontSize(8)
      .text(`Edite le ${nowStr} - Devise : ${currency}`, MARGIN + INNER_W * 0.48, headerTop + 29, { width: INNER_W * 0.52, align: 'right' });

    const sepY = 74;
    doc.strokeColor('#1e1060').lineWidth(1.5).moveTo(MARGIN, sepY).lineTo(PAGE_W - MARGIN, sepY).stroke();

    // ── Cartouche synthèse ──────────────────────────────────────────────────
    const sumY = sepY + 8;
    const sumH = 30;
    const cards = [
      { label: "VOLUME D'ECRITURES", value: `${sortedEntries.length} ecriture(s) / ${totalLinesCount} ligne(s)`, color: '#1e1060' },
      { label: 'TOTAL DEBIT', value: fmtPdfMoney(totalDebit), color: '#047857' },
      { label: 'TOTAL CREDIT', value: fmtPdfMoney(totalCredit), color: '#be123c' },
      { label: 'CONTROLE PARTIE DOUBLE', value: isBalanced ? 'EQUILIBRE (0)' : `ECART (${fmtPdfMoney(Math.abs(totalDebit - totalCredit))})`, color: isBalanced ? '#047857' : '#be123c' },
    ];
    const cardGap = 8;
    const cardW = (INNER_W - cardGap * 3) / 4;
    cards.forEach((c, idx) => {
      const cx = MARGIN + idx * (cardW + cardGap);
      doc.roundedRect(cx, sumY, cardW, sumH, 4).fillAndStroke('#f8fafc', '#cbd5e1');
      doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(6.5).text(c.label, cx + 8, sumY + 5, { width: cardW - 16 });
      doc.fillColor(c.color).font('Helvetica-Bold').fontSize(9.5).text(c.value, cx + 8, sumY + 15, { width: cardW - 16 });
    });

    // ── Colonnes du tableau ─────────────────────────────────────────────────
    const cols = showJournalCol
      ? {
          date: { x: MARGIN, w: 62 },
          num: { x: MARGIN + 62, w: 80 },
          piece: { x: MARGIN + 142, w: 72 },
          journal: { x: MARGIN + 214, w: 54 },
          cDebit: { x: MARGIN + 268, w: 56 },
          cCredit: { x: MARGIN + 324, w: 56 },
          label: { x: MARGIN + 380, w: INNER_W - 570 },
          debit: { x: PAGE_W - MARGIN - 190, w: 95 },
          credit: { x: PAGE_W - MARGIN - 95, w: 95 },
        }
      : {
          date: { x: MARGIN, w: 64 },
          num: { x: MARGIN + 64, w: 84 },
          piece: { x: MARGIN + 148, w: 78 },
          journal: null,
          cDebit: { x: MARGIN + 226, w: 60 },
          cCredit: { x: MARGIN + 286, w: 60 },
          label: { x: MARGIN + 346, w: INNER_W - 536 },
          debit: { x: PAGE_W - MARGIN - 190, w: 95 },
          credit: { x: PAGE_W - MARGIN - 95, w: 95 },
        };

    const drawTableHeader = (y: number): number => {
      const h = 20;
      doc.rect(MARGIN, y, INNER_W, h).fill('#1e1060');
      doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(7.5);
      doc.text('DATE', cols.date.x + 4, y + 6, { width: cols.date.w - 6 });
      doc.text('N° ECRITURE', cols.num.x + 4, y + 6, { width: cols.num.w - 6 });
      doc.text('N° PIECE', cols.piece.x + 4, y + 6, { width: cols.piece.w - 6 });
      if (cols.journal) {
        doc.text('JOURNAL', cols.journal.x, y + 6, { width: cols.journal.w, align: 'center' });
      }
      doc.text('CPTE DEBIT', cols.cDebit.x, y + 6, { width: cols.cDebit.w, align: 'center' });
      doc.text('CPTE CREDIT', cols.cCredit.x, y + 6, { width: cols.cCredit.w, align: 'center' });
      doc.text("LIBELLE & INTITULE DU COMPTE", cols.label.x + 4, y + 6, { width: cols.label.w - 8 });
      doc.text('DEBIT', cols.debit.x, y + 6, { width: cols.debit.w - 6, align: 'right' });
      doc.text('CREDIT', cols.credit.x, y + 6, { width: cols.credit.w - 6, align: 'right' });
      return y + h;
    };

    let y = drawTableHeader(sumY + sumH + 10);
    const maxY = PAGE_H - 58;

    const ensureSpace = (needed: number) => {
      if (y + needed > maxY) {
        doc.addPage({ margin: 34, size: 'A4', layout: 'landscape' });
        doc.rect(0, 0, PAGE_W, 6).fill('#1e1060');
        doc.fillColor('#4c1d95').font('Helvetica-Bold').fontSize(9).text(`${company?.name || 'ENTREPRISE'} — ${meta.title} (suite)`, MARGIN, 16);
        y = drawTableHeader(32);
      }
    };

    if (sortedEntries.length === 0) {
      doc.rect(MARGIN, y, INNER_W, 28).fill('#f8fafc');
      doc.fillColor('#64748b').font('Helvetica-Oblique').fontSize(9)
        .text('Aucune ecriture enregistree dans ce journal.', MARGIN, y + 9, { width: INNER_W, align: 'center' });
      y += 28;
    } else {
      sortedEntries.forEach((entry, entryIdx) => {
        const rawLines = Array.isArray(entry.lines) ? entry.lines : [];
        const sortedLines = [...rawLines].sort((a, b) => {
          const aD = Number(a.debit) || 0;
          const bD = Number(b.debit) || 0;
          if (aD > 0 && bD === 0) return -1;
          if (aD === 0 && bD > 0) return 1;
          return 0;
        });

        sortedLines.forEach((line, lineIdx) => {
          const d = Number(line.debit) || 0;
          const c = Number(line.credit) || 0;
          const isFirst = lineIdx === 0;
          const isCreditOnly = c > 0 && d === 0;
          const resolvedLabel =
            line.accountLabel ||
            accountLabelsMap.get(line.accountCode) ||
            `Compte ${line.accountCode}`;

          const lineText = isCreditOnly ? `   -> ${resolvedLabel}` : resolvedLabel;
          const rowH = isFirst ? 26 : 18;
          ensureSpace(rowH);

          const bg = entryIdx % 2 === 1 ? '#f8fafc' : '#ffffff';
          doc.rect(MARGIN, y, INNER_W, rowH).fill(bg);

          if (isFirst && entryIdx > 0) {
            doc.strokeColor('#94a3b8').lineWidth(0.8).moveTo(MARGIN, y).lineTo(PAGE_W - MARGIN, y).stroke();
          } else {
            doc.strokeColor('#e2e8f0').lineWidth(0.4).moveTo(MARGIN, y).lineTo(PAGE_W - MARGIN, y).stroke();
          }

          const textY = y + 4;
          doc.fillColor('#334155').font('Helvetica').fontSize(7.5);
          if (isFirst) {
            doc.text(entry.date || '', cols.date.x + 4, textY, { width: cols.date.w - 6, lineBreak: false });
            doc.fillColor('#4c1d95').font('Helvetica-Bold').text(entry.entryNumber || '', cols.num.x + 4, textY, { width: cols.num.w - 6, lineBreak: false });
            doc.fillColor('#334155').font('Helvetica').text(entry.pieceNumber || '-', cols.piece.x + 4, textY, { width: cols.piece.w - 6, lineBreak: false });
            if (cols.journal) {
              doc.font('Helvetica-Bold').text(entry.journalType || '', cols.journal.x, textY, { width: cols.journal.w, align: 'center', lineBreak: false });
            }
          }

          doc.font('Helvetica-Bold').fontSize(8);
          doc.fillColor(d > 0 ? '#047857' : '#cbd5e1')
            .text(d > 0 ? line.accountCode : '-', cols.cDebit.x, textY, { width: cols.cDebit.w, align: 'center', lineBreak: false });
          doc.fillColor(c > 0 ? '#be123c' : '#cbd5e1')
            .text(c > 0 ? line.accountCode : '-', cols.cCredit.x, textY, { width: cols.cCredit.w, align: 'center', lineBreak: false });

          if (isFirst) {
            doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(7.8)
              .text((entry.wording || '').slice(0, 72), cols.label.x + 4, textY, { width: cols.label.w - 8, lineBreak: false });
            doc.fillColor('#475569').font('Helvetica').fontSize(7.2)
              .text(lineText.slice(0, 78), cols.label.x + 4, textY + 10, { width: cols.label.w - 8, lineBreak: false });
          } else {
            doc.fillColor('#475569').font('Helvetica').fontSize(7.5)
              .text(lineText.slice(0, 78), cols.label.x + 4, textY + 1, { width: cols.label.w - 8, lineBreak: false });
          }

          doc.font('Helvetica-Bold').fontSize(7.8);
          doc.fillColor(d > 0 ? '#047857' : '#cbd5e1')
            .text(d > 0 ? fmtPdfMoney(d) : '-', cols.debit.x, textY, { width: cols.debit.w - 6, align: 'right', lineBreak: false });
          doc.fillColor(c > 0 ? '#be123c' : '#cbd5e1')
            .text(c > 0 ? fmtPdfMoney(c) : '-', cols.credit.x, textY, { width: cols.credit.w - 6, align: 'right', lineBreak: false });

          y += rowH;
        });
      });
    }

    // ── Ligne TOTAUX ────────────────────────────────────────────────────────
    ensureSpace(26);
    doc.rect(MARGIN, y, INNER_W, 22).fill('#ede9fe');
    doc.strokeColor('#4c1d95').lineWidth(1.2).moveTo(MARGIN, y).lineTo(PAGE_W - MARGIN, y).stroke();
    doc.fillColor('#1e1060').font('Helvetica-Bold').fontSize(8.5)
      .text(`TOTAUX DU JOURNAL ${meta.code} (${sortedEntries.length} ecriture(s))`, MARGIN + 6, y + 7, { width: INNER_W - 210 });
    doc.fillColor('#047857').text(fmtPdfMoney(totalDebit), cols.debit.x, y + 7, { width: cols.debit.w - 6, align: 'right' });
    doc.fillColor('#be123c').text(fmtPdfMoney(totalCredit), cols.credit.x, y + 7, { width: cols.credit.w - 6, align: 'right' });
    y += 30;

    // ── Bloc Signatures ─────────────────────────────────────────────────────
    ensureSpace(55);
    const sigW = INNER_W / 3;
    ['Etabli par (Le Comptable)', 'Controle par (Chef Comptable)', 'Approuve par (La Direction)'].forEach((title, i) => {
      const sx = MARGIN + i * sigW;
      doc.fillColor('#334155').font('Helvetica-Bold').fontSize(8).text(title, sx, y, { width: sigW, align: 'center' });
      doc.strokeColor('#94a3b8').lineWidth(0.6).moveTo(sx + 40, y + 34).lineTo(sx + sigW - 40, y + 34).stroke();
      doc.fillColor('#64748b').font('Helvetica').fontSize(7).text('Date & Signature', sx, y + 37, { width: sigW, align: 'center' });
    });

    // Pied de page
    doc.fillColor('#64748b').font('Helvetica').fontSize(7.5).text(
      `MELO COMPTA - Document comptable officiel conforme SYSCOHADA Revise - ${meta.title}`,
      MARGIN,
      PAGE_H - 22,
      { width: INNER_W, align: 'center' },
    );

    return toBuffer(doc);
  }

  /**
   * Génère un rapport exécutif PDF A4 (qualité cabinet d'expertise comptable)
   * à partir d'un contenu Markdown enrichi (titres, tableaux, blocs ```kpi, graphiques ```chart, encadrés).
   */
  async generateAiReportPdf(
    params: { title: string; subtitle?: string; periodLabel?: string; contentMarkdown: string },
    company: CompanyEntity,
  ): Promise<Buffer> {
    const doc = new PDFDocument({
      margin: 44,
      size: 'A4',
      bufferPages: true,
      info: {
        Title: params.title || 'Rapport IA SYSCOHADA',
        Author: company?.name || 'MELO COMPTA',
      },
    }) as unknown as PDFKit.PDFDocument;

    const MARGIN = 44;
    const PAGE_W = doc.page.width;
    const PAGE_H = doc.page.height;
    const INNER_W = PAGE_W - MARGIN * 2;
    const MAX_Y = PAGE_H - 56;

    // Nettoyage de caractères non pris en charge par Helvetica WinAnsi (ex: emojis, espaces insécables étroits)
    const cleanText = (raw: string): string =>
      String(raw ?? '')
        .replace(/[\u00A0\u202F]/g, ' ')
        .replace(/[–—]/g, '-')
        .replace(/[‘’]/g, "'")
        .replace(/[“”]/g, '"')
        .replace(/→/g, '->')
        .replace(/↳/g, '->')
        .replace(/•/g, '-')
        .replace(/…/g, '...')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
        .trim();

    const drawPageChrome = (isFirstPage: boolean) => {
      doc.rect(0, 0, PAGE_W, 7).fill('#1e1060');
      if (!isFirstPage) {
        doc.fillColor('#4c1d95').font('Helvetica-Bold').fontSize(8)
          .text(cleanText(`${company?.name || 'MELO COMPTA'} - ${params.title}`), MARGIN, 18, { width: INNER_W * 0.72 });
        if (params.periodLabel) {
          doc.fillColor('#64748b').font('Helvetica').fontSize(8)
            .text(cleanText(params.periodLabel), MARGIN + INNER_W * 0.72, 18, { width: INNER_W * 0.28, align: 'right' });
        }
        doc.strokeColor('#e2e8f0').lineWidth(0.8).moveTo(MARGIN, 31).lineTo(PAGE_W - MARGIN, 31).stroke();
      }
    };

    let y = 26;
    drawPageChrome(true);

    // ── En-tête de couverture ───────────────────────────────────────────────
    doc.roundedRect(MARGIN, y, INNER_W, 84, 8).fill('#1e1060');
    doc.fillColor('#c4b5fd').font('Helvetica-Bold').fontSize(8)
      .text('RAPPORT D\'EXPERTISE COMPTABLE & FINANCIERE - SYSCOHADA REVISE', MARGIN + 16, y + 12, { width: INNER_W - 32 });
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(15)
      .text(cleanText(params.title || 'Rapport Financier IA'), MARGIN + 16, y + 26, { width: INNER_W - 32 });
    const subParts = [
      company?.name,
      params.periodLabel,
      `Edite le ${new Date().toLocaleDateString('fr-FR')}`,
    ].filter(Boolean);
    doc.fillColor('#e2e8f0').font('Helvetica').fontSize(8.5)
      .text(cleanText(subParts.join('  |  ')), MARGIN + 16, y + 50, { width: INNER_W - 32 });
    const legalParts = [
      company?.rccm ? `RCCM : ${company.rccm}` : null,
      company?.nif ? `NIU / NIF : ${company.nif}` : null,
      company?.city ? `${company.city}${company.country ? ', ' + company.country : ''}` : null,
    ].filter(Boolean);
    if (legalParts.length) {
      doc.fillColor('#a5b4fc').font('Helvetica').fontSize(7.5)
        .text(cleanText(legalParts.join('  -  ')), MARGIN + 16, y + 64, { width: INNER_W - 32 });
    }
    y += 98;

    const ensureSpace = (needed: number) => {
      if (y + needed > MAX_Y) {
        doc.addPage({ margin: 44, size: 'A4' });
        drawPageChrome(false);
        y = 42;
      }
    };

    const lines = (params.contentMarkdown || '').replace(/\r\n/g, '\n').split('\n');
    let i = 0;

    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (!trimmed) {
        i++;
        continue;
      }

      // Fenced blocks (```kpi or ```chart or ```...)
      if (trimmed.startsWith('```')) {
        const lang = trimmed.slice(3).trim().toLowerCase();
        const blockLines: string[] = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith('```')) {
          blockLines.push(lines[i]);
          i++;
        }
        i++; // skip closing ```
        const rawBlock = blockLines.join('\n').trim();

        if (lang === 'kpi') {
          try {
            const kpis = JSON.parse(rawBlock);
            if (Array.isArray(kpis) && kpis.length > 0) {
              const items = kpis.slice(0, 4);
              const gap = 8;
              const cardW = (INNER_W - gap * (items.length - 1)) / items.length;
              const cardH = 46;
              ensureSpace(cardH + 10);
              items.forEach((k: any, idx: number) => {
                const cx = MARGIN + idx * (cardW + gap);
                doc.roundedRect(cx, y, cardW, cardH, 5).fillAndStroke('#f8fafc', '#cbd5e1');
                doc.fillColor('#64748b').font('Helvetica-Bold').fontSize(6.8)
                  .text(cleanText(String(k.label || '')).toUpperCase(), cx + 7, y + 7, { width: cardW - 14, lineBreak: false });
                doc.fillColor('#1e1060').font('Helvetica-Bold').fontSize(10)
                  .text(cleanText(String(k.value || '0')), cx + 7, y + 18, { width: cardW - 14, lineBreak: false });
                if (k.sub) {
                  doc.fillColor('#64748b').font('Helvetica').fontSize(6.8)
                    .text(cleanText(String(k.sub)), cx + 7, y + 32, { width: cardW - 14, lineBreak: false });
                }
              });
              y += cardH + 12;
            }
          } catch {
            // ignore invalid kpi block
          }
          continue;
        }

        if (lang === 'chart') {
          try {
            const chart = JSON.parse(rawBlock);
            const data: Array<{ label: string; value: number; color?: string }> = Array.isArray(chart?.data) ? chart.data : [];
            if (data.length > 0) {
              const chartH = 26 + data.length * 20 + 12;
              ensureSpace(chartH + 8);
              doc.roundedRect(MARGIN, y, INNER_W, chartH, 6).fillAndStroke('#f8fafc', '#e2e8f0');
              doc.fillColor('#1e1060').font('Helvetica-Bold').fontSize(9)
                .text(cleanText(chart.title || 'Graphique Financier'), MARGIN + 12, y + 9, { width: INNER_W - 24 });
              const maxVal = Math.max(...data.map((d) => Math.abs(Number(d.value) || 0)), 1);
              const palette = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6'];
              const barAreaX = MARGIN + 125;
              const barMaxW = INNER_W - 235;
              let cy = y + 26;
              data.forEach((item, idx) => {
                const val = Number(item.value) || 0;
                const w = Math.max(4, (Math.abs(val) / maxVal) * barMaxW);
                const color = item.color || palette[idx % palette.length];
                doc.fillColor('#334155').font('Helvetica-Bold').fontSize(7.8)
                  .text(cleanText(item.label || '').slice(0, 22), MARGIN + 12, cy + 2, { width: 108, lineBreak: false });
                doc.roundedRect(barAreaX, cy + 1, barMaxW, 11, 3).fill('#e2e8f0');
                doc.roundedRect(barAreaX, cy + 1, w, 11, 3).fill(color);
                const valStr = `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(val)).replace(/[\u00A0\u202F]/g, ' ')}${chart.unit ? ' ' + chart.unit : ''}`;
                doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(7.5)
                  .text(cleanText(valStr), barAreaX + barMaxW + 6, cy + 2, { width: 92, align: 'right', lineBreak: false });
                cy += 20;
              });
              y += chartH + 10;
            }
          } catch {
            // ignore invalid chart block
          }
          continue;
        }
        continue;
      }

      // Headings
      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        const level = headingMatch[1].length;
        const headingText = cleanText(headingMatch[2]);
        ensureSpace(level <= 2 ? 26 : 18);
        if (level <= 2) {
          y += 4;
          doc.rect(MARGIN, y + 1, 3.5, 13).fill('#6366f1');
          doc.fillColor('#1e1060').font('Helvetica-Bold').fontSize(11)
            .text(headingText, MARGIN + 10, y + 1, { width: INNER_W - 10 });
          y = doc.y + 4;
          doc.strokeColor('#e2e8f0').lineWidth(0.7).moveTo(MARGIN, y).lineTo(PAGE_W - MARGIN, y).stroke();
          y += 6;
        } else {
          doc.fillColor('#4c1d95').font('Helvetica-Bold').fontSize(9.5)
            .text(headingText, MARGIN, y, { width: INNER_W });
          y = doc.y + 4;
        }
        i++;
        continue;
      }

      // Markdown Table
      const isDivider = (s: string) => /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(s.trim());
      if (trimmed.includes('|') && i + 1 < lines.length && isDivider(lines[i + 1])) {
        const parseCells = (s: string) => s.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => cleanText(c));
        const headers = parseCells(trimmed);
        i += 2;
        const rows: string[][] = [];
        while (i < lines.length && lines[i].trim().includes('|') && !isDivider(lines[i])) {
          rows.push(parseCells(lines[i]));
          i++;
        }

        const colCount = Math.max(headers.length, 1);
        const colW = INNER_W / colCount;
        const drawHdr = () => {
          ensureSpace(22);
          doc.rect(MARGIN, y, INNER_W, 18).fill('#1e1060');
          doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(7.2);
          headers.forEach((h, idx) => {
            doc.text(h.toUpperCase(), MARGIN + idx * colW + 4, y + 5, { width: colW - 8, lineBreak: false });
          });
          y += 18;
        };

        drawHdr();
        rows.forEach((row, rIdx) => {
          doc.font('Helvetica').fontSize(7.6);
          const heights = headers.map((_, cIdx) => doc.heightOfString(row[cIdx] || '', { width: colW - 8 }));
          const rowH = Math.max(16, Math.max(...heights) + 8);
          if (y + rowH > MAX_Y) {
            doc.addPage({ margin: 44, size: 'A4' });
            drawPageChrome(false);
            y = 42;
            drawHdr();
          }
          doc.rect(MARGIN, y, INNER_W, rowH).fill(rIdx % 2 === 1 ? '#f8fafc' : '#ffffff');
          doc.strokeColor('#e2e8f0').lineWidth(0.4).moveTo(MARGIN, y + rowH).lineTo(PAGE_W - MARGIN, y + rowH).stroke();
          doc.fillColor('#1e293b').font('Helvetica').fontSize(7.6);
          headers.forEach((_, cIdx) => {
            const cell = row[cIdx] || '';
            const isNum = /^[+-]?[\d\s.,]+(\s*(FCFA|XAF|%))?$/i.test(cell);
            doc.font(isNum ? 'Helvetica-Bold' : 'Helvetica')
              .text(cell, MARGIN + cIdx * colW + 4, y + 4, { width: colW - 8, align: isNum ? 'right' : 'left' });
          });
          y += rowH;
        });
        y += 8;
        continue;
      }

      // Blockquote callout
      if (trimmed.startsWith('>')) {
        const qLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          qLines.push(cleanText(lines[i].trim().replace(/^>\s?/, '')));
          i++;
        }
        const text = qLines.join(' ');
        doc.font('Helvetica-Bold').fontSize(8.5);
        const h = Math.max(24, doc.heightOfString(text, { width: INNER_W - 22 }) + 14);
        ensureSpace(h + 8);
        doc.roundedRect(MARGIN, y, INNER_W, h, 4).fill('#f5f3ff');
        doc.rect(MARGIN, y, 3.5, h).fill('#7c3aed');
        doc.fillColor('#312e81').font('Helvetica-Bold').fontSize(8.5)
          .text(text, MARGIN + 12, y + 7, { width: INNER_W - 22 });
        y += h + 8;
        continue;
      }

      // Bullet or numbered list item
      const listMatch = trimmed.match(/^([-*•]|\d+\.)\s+(.+)$/);
      if (listMatch) {
        const bullet = listMatch[1] === '-' || listMatch[1] === '*' || listMatch[1] === '•' ? '-' : listMatch[1];
        const body = cleanText(listMatch[2]);
        doc.font('Helvetica').fontSize(8.6);
        const h = doc.heightOfString(body, { width: INNER_W - 18 }) + 4;
        ensureSpace(h);
        doc.fillColor('#6366f1').font('Helvetica-Bold').fontSize(8.6).text(bullet, MARGIN + 4, y, { width: 14 });
        doc.fillColor('#1e293b').font('Helvetica').fontSize(8.6).text(body, MARGIN + 18, y, { width: INNER_W - 18 });
        y = doc.y + 3;
        i++;
        continue;
      }

      // Horizontal rule
      if (/^(-{3,}|\*{3,})$/.test(trimmed)) {
        ensureSpace(10);
        doc.strokeColor('#cbd5e1').lineWidth(0.7).moveTo(MARGIN, y + 4).lineTo(PAGE_W - MARGIN, y + 4).stroke();
        y += 10;
        i++;
        continue;
      }

      // Paragraph
      const text = cleanText(trimmed);
      doc.font('Helvetica').fontSize(8.8);
      const h = doc.heightOfString(text, { width: INNER_W }) + 5;
      ensureSpace(h);
      doc.fillColor('#1e293b').font('Helvetica').fontSize(8.8).text(text, MARGIN, y, { width: INNER_W, align: 'justify' });
      y = doc.y + 5;
      i++;
    }

    // Pieds de page numérotés sur toutes les pages
    const range = doc.bufferedPageRange();
    for (let p = 0; p < range.count; p++) {
      doc.switchToPage(p);
      doc.strokeColor('#e2e8f0').lineWidth(0.6).moveTo(MARGIN, PAGE_H - 34).lineTo(PAGE_W - MARGIN, PAGE_H - 34).stroke();
      doc.fillColor('#64748b').font('Helvetica').fontSize(7.5)
        .text(
          cleanText(`MELO COMPTA - Rapport genere par Agent IA SYSCOHADA - ${company?.name || ''}`),
          MARGIN,
          PAGE_H - 26,
          { width: INNER_W * 0.78, lineBreak: false },
        );
      doc.fillColor('#475569').font('Helvetica-Bold').fontSize(7.5)
        .text(`Page ${p + 1} / ${range.count}`, MARGIN + INNER_W * 0.78, PAGE_H - 26, { width: INNER_W * 0.22, align: 'right', lineBreak: false });
    }

    return toBuffer(doc);
  }

  /**
   * Génère un Bulletin de Paie A4 fidèle au modèle officiel (en-tête & encadrés vert sauge,
   * tableau rubriques Part salariale / Part patronale, Cumuls Période & Année, NET A PAYER,
   * mention légale sans mention "Sage").
   */
  async generatePayslipPdf(params: {
    bulletin: BulletinPaieEntity;
    employee: EmployeeEntity | null;
    company: CompanyEntity | null;
    ytdCumuls: {
      brut: number;
      netImposable: number;
      chargesSalariales: number;
      chargesPatronales: number;
      heuresTravaillees: number;
      heuresSup: number;
      avantagesEnNature: number;
    };
  }): Promise<Buffer> {
    const { bulletin, employee, company, ytdCumuls } = params;
    const d = (bulletin.details || {}) as Record<string, any>;

    const doc = new PDFDocument({
      margin: 24,
      size: 'A4',
      info: {
        Title: `Bulletin de paie - ${bulletin.employeeName} - ${String(bulletin.periodMonth).padStart(2, '0')}/${bulletin.periodYear}`,
        Author: company?.name || 'MELO COMPTA',
      },
    }) as unknown as PDFKit.PDFDocument;

    const M = 24;
    const W = 547; // 595.28 - 48 ≈ 547
    const GREEN = '#B7D3B7';
    const BORDER = '#4B5563';
    const DARK = '#111827';
    const MUTED = '#374151';

    const txt = (s: unknown) =>
      String(s ?? '')
        .replace(/[\u00A0\u202F]/g, ' ')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2013\u2014]/g, '-');

    const fmtInt = (n: number | undefined | null) => {
      if (n === undefined || n === null || Number.isNaN(Number(n))) return '';
      return Math.round(Number(n))
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    };

    const fmtDec = (n: number | undefined | null, decimals = 2) => {
      if (n === undefined || n === null || Number.isNaN(Number(n))) return '';
      const fixed = Number(n).toFixed(decimals);
      const [intPart, decPart] = fixed.split('.');
      const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
      return `${grouped},${decPart}`;
    };

    const fmtDateShort = (iso?: string) => {
      if (!iso) return '';
      const parts = iso.slice(0, 10).split('-');
      if (parts.length !== 3) return iso;
      return `${parts[2]}/${parts[1]}/${parts[0].slice(-2)}`;
    };

    const lastDay = new Date(bulletin.periodYear, bulletin.periodMonth, 0).getDate();
    const mm = String(bulletin.periodMonth).padStart(2, '0');
    const yy = String(bulletin.periodYear).slice(-2);
    const periodStartStr = `01/${mm}/${yy}`;
    const periodEndStr = `${String(lastDay).padStart(2, '0')}/${mm}/${yy}`;
    const paymentDateStr = d.datePaiement ? fmtDateShort(d.datePaiement) : periodEndStr;
    const paymentMethod = txt(d.modePaiement || employee?.modePaiement || 'Virement');

    // Calcul ancienneté
    let ancienneteStr = '';
    if (employee?.dateEmbauche) {
      const start = new Date(employee.dateEmbauche);
      const end = new Date(bulletin.periodYear, bulletin.periodMonth - 1, lastDay);
      if (!Number.isNaN(start.getTime())) {
        let totalMonths = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
        if (totalMonths < 0) totalMonths = 0;
        const years = Math.floor(totalMonths / 12);
        const months = totalMonths % 12;
        ancienneteStr = `${years} an(s) et ${months} mois`;
      }
    }

    const drawBox = (x: number, y: number, w: number, h: number, fill?: string) => {
      doc.lineWidth(0.55);
      if (fill) {
        doc.rect(x, y, w, h).fillAndStroke(fill, BORDER);
      } else {
        doc.rect(x, y, w, h).strokeColor(BORDER).stroke();
      }
    };

    // ─── ZONE 1 : EN-TÊTE (Entreprise à gauche + Grille Salarié à droite) ─────
    const topY = M;
    const leftW = 148;
    const rightX = M + leftW;
    const rightW = W - leftW;
    const topH = 108;

    // Bloc gauche : Société
    drawBox(M, topY, leftW, topH);
    drawBox(M, topY, leftW, 18, GREEN);
    doc.fillColor(DARK).font('Helvetica-Bold').fontSize(9.5)
      .text('BULLETIN DE PAIE', M + 4, topY + 4.5, { width: leftW - 8, align: 'center', lineBreak: false });

    const compName = txt(company?.legalName || company?.name || 'ENTREPRISE').toUpperCase();
    doc.fillColor(DARK).font('Helvetica-Bold').fontSize(7.2)
      .text(compName, M + 4, topY + 23, { width: leftW - 8, lineBreak: false });
    doc.fillColor(MUTED).font('Helvetica').fontSize(6.8)
      .text(txt(company?.address || ''), M + 4, topY + 34, { width: leftW - 8 });
    doc.text(txt([company?.city, company?.country].filter(Boolean).join(', ')), M + 4, topY + 52, { width: leftW - 8, lineBreak: false });
    doc.text(`N° SIRET : ${txt(company?.rccm || company?.nif || company?.taxNumber || '')}`, M + 4, topY + 76, { width: leftW - 8, lineBreak: false });
    doc.text(`APE / NAF : ${txt(company?.sector || '')}`, M + 4, topY + 89, { width: leftW - 8, lineBreak: false });

    // Bloc droit Row 1 : Période & Paiement
    const r1H = 18;
    drawBox(rightX, topY, rightW * 0.50, r1H);
    drawBox(rightX + rightW * 0.50, topY, rightW * 0.50, r1H);
    doc.fillColor(DARK).font('Helvetica').fontSize(7)
      .text(`Période du ${periodStartStr}   au   ${periodEndStr}`, rightX + 6, topY + 5.5, { width: rightW * 0.50 - 10, align: 'center', lineBreak: false });
    doc.text(`Paiement le ${paymentDateStr}   par : ${paymentMethod}`, rightX + rightW * 0.50 + 6, topY + 5.5, { width: rightW * 0.50 - 10, align: 'center', lineBreak: false });

    // Bloc droit Row 2 : 6 cellules classification
    const r2Y = topY + r1H;
    const r2H = 28;
    const r2Cols = [
      { label: 'Matricule', val: txt(employee?.matricule || ''), w: 56 },
      { label: 'Niveau', val: txt(employee?.niveau || ''), w: 42 },
      { label: 'Coefficient', val: txt(employee?.coefficient || ''), w: 54 },
      { label: 'Indice', val: txt(employee?.indice || ''), w: 44 },
      { label: 'Ancienneté', val: txt(ancienneteStr), w: 98 },
      { label: 'N° de Sécurité Sociale', val: txt(employee?.numeroCNSS || ''), w: rightW - 294 },
    ];
    let cx = rightX;
    for (const c of r2Cols) {
      drawBox(cx, r2Y, c.w, r2H);
      doc.fillColor(MUTED).font('Helvetica').fontSize(6.5)
        .text(c.label, cx + 2, r2Y + 3, { width: c.w - 4, align: 'center', lineBreak: false });
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(7.2)
        .text(c.val, cx + 3, r2Y + 14.5, { width: c.w - 6, align: 'center', lineBreak: false });
      cx += c.w;
    }

    // Bloc droit Row 3 : Catégorie | Emploi occupé | Département
    const r3Y = r2Y + r2H;
    const r3H = 28;
    const r3Cols = [
      { label: 'Catégorie', val: txt(employee?.categorie || ''), w: 120 },
      { label: 'Emploi occupé', val: txt(employee?.poste || '').toUpperCase(), w: 145 },
      { label: 'Département', val: txt(employee?.departement || ''), w: rightW - 265 },
    ];
    cx = rightX;
    for (const c of r3Cols) {
      drawBox(cx, r3Y, c.w, r3H);
      doc.fillColor(MUTED).font('Helvetica').fontSize(6.5)
        .text(c.label, cx + 2, r3Y + 3, { width: c.w - 4, align: 'center', lineBreak: false });
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(7)
        .text(c.val, cx + 3, r3Y + 14.5, { width: c.w - 6, align: 'center', lineBreak: false });
      cx += c.w;
    }

    // Bloc droit Row 4 : Qualification | Horaire | CCN
    const r4Y = r3Y + r3H;
    const r4H = 34;
    const qW = 78;
    const hW = 42;
    const ccnW = rightW - qW - hW;
    drawBox(rightX, r4Y, qW, r4H);
    drawBox(rightX + qW, r4Y, hW, r4H);
    drawBox(rightX + qW + hW, r4Y, ccnW, r4H);

    doc.fillColor(MUTED).font('Helvetica').fontSize(6.5)
      .text('Qualification', rightX + 2, r4Y + 3, { width: qW - 4, align: 'center', lineBreak: false });
    doc.fillColor(DARK).font('Helvetica-Bold').fontSize(7)
      .text(txt(employee?.qualification || ''), rightX + 3, r4Y + 15, { width: qW - 6, align: 'center', lineBreak: false });

    doc.fillColor(MUTED).font('Helvetica').fontSize(6.5)
      .text('Horaire', rightX + qW + 2, r4Y + 3, { width: hW - 4, align: 'center', lineBreak: false });
    doc.fillColor(DARK).font('Helvetica-Bold').fontSize(7.2)
      .text(fmtDec(Number(d.nombreJours ?? employee?.horaire ?? 30), 2), rightX + qW + 2, r4Y + 15, { width: hW - 4, align: 'center', lineBreak: false });

    const ccnLabel = txt(employee?.conventionCollective || 'CCN CONVENTION COLLECTIVE DU COMMERCE');
    doc.fillColor(DARK).font('Helvetica').fontSize(7)
      .text(ccnLabel, rightX + qW + hW + 5, r4Y + 6, { width: ccnW - 10 });

    // ─── ZONE 2 : CONGÉS À GAUCHE + ENCADRÉ VERT SALARIÉ À DROITE ────────────
    const midY = topY + topH;
    const midLeftW = 242;
    const midRightX = M + midLeftW;
    const midRightW = W - midLeftW;
    const midH = 124;

    // Espace haut gauche (vide comme le modèle)
    const spacerH = 54;
    drawBox(M, midY, leftW, spacerH);
    drawBox(M + leftW, midY, midLeftW - leftW, spacerH);

    // Tableau Repos comp. / Congés
    const leaveY = midY + spacerH;
    const leaveH = 40;
    drawBox(M, leaveY, midLeftW, leaveH);
    const lCol1 = 62;
    const lColW = (midLeftW - lCol1) / 3;
    doc.strokeColor(BORDER).lineWidth(0.5);
    doc.moveTo(M + lCol1, leaveY).lineTo(M + lCol1, leaveY + leaveH).stroke();
    doc.moveTo(M + lCol1 + lColW, leaveY).lineTo(M + lCol1 + lColW, leaveY + leaveH).stroke();
    doc.moveTo(M + lCol1 + lColW * 2, leaveY).lineTo(M + lCol1 + lColW * 2, leaveY + leaveH).stroke();

    doc.fillColor(MUTED).font('Helvetica').fontSize(6.5)
      .text('Acquis', M + lCol1 + 2, leaveY + 3, { width: lColW - 4, align: 'center', lineBreak: false })
      .text('Reste à prendre', M + lCol1 + lColW + 2, leaveY + 3, { width: lColW - 4, align: 'center', lineBreak: false })
      .text('Pris', M + lCol1 + lColW * 2 + 2, leaveY + 3, { width: lColW - 4, align: 'center', lineBreak: false });

    const reposAcquis = Number(d.reposCompAcquis ?? employee?.reposCompAcquis ?? 0);
    const reposPris = Number(d.reposCompPris ?? employee?.reposCompPris ?? 0);
    const reposReste = Number(d.reposCompReste ?? Math.max(0, reposAcquis - reposPris));
    const congAcquis = Number(d.congesAcquis ?? employee?.congesAcquis ?? 0);
    const congPris = Number(d.congesPris ?? employee?.congesPris ?? 0);
    const congReste = Number(d.congesReste ?? Math.max(0, congAcquis - congPris));

    doc.fillColor(DARK).font('Helvetica').fontSize(6.8)
      .text('Repos comp.', M + 4, leaveY + 15, { width: lCol1 - 6, lineBreak: false })
      .text(fmtDec(reposAcquis), M + lCol1 + 2, leaveY + 15, { width: lColW - 6, align: 'right', lineBreak: false })
      .text(fmtDec(reposReste), M + lCol1 + lColW + 2, leaveY + 15, { width: lColW - 6, align: 'right', lineBreak: false })
      .text(fmtDec(reposPris), M + lCol1 + lColW * 2 + 2, leaveY + 15, { width: lColW - 6, align: 'right', lineBreak: false });

    doc.text('Congés', M + 4, leaveY + 27, { width: lCol1 - 6, lineBreak: false })
      .text(fmtDec(congAcquis), M + lCol1 + 2, leaveY + 27, { width: lColW - 6, align: 'right', lineBreak: false })
      .text(fmtDec(congReste), M + lCol1 + lColW + 2, leaveY + 27, { width: lColW - 6, align: 'right', lineBreak: false })
      .text(fmtDec(congPris), M + lCol1 + lColW * 2 + 2, leaveY + 27, { width: lColW - 6, align: 'right', lineBreak: false });

    // Dates de congés
    const dcY = leaveY + leaveH;
    const dcH = midH - spacerH - leaveH;
    drawBox(M, dcY, midLeftW, dcH);
    const datesConges: Array<{ du?: string; au?: string }> = Array.isArray(d.datesConges) ? d.datesConges : [];
    doc.fillColor(MUTED).font('Helvetica').fontSize(6.5)
      .text('Dates de congés :', M + 4, dcY + 4, { lineBreak: false });
    for (let idx = 0; idx < 3; idx++) {
      const slotX = M + 64 + idx * 58;
      const item = datesConges[idx] || {};
      doc.fillColor(MUTED).font('Helvetica').fontSize(6.5)
        .text(`du ${fmtDateShort(item.du)}`, slotX, dcY + 4, { width: 56, lineBreak: false })
        .text(`au ${fmtDateShort(item.au)}`, slotX, dcY + 16, { width: 56, lineBreak: false });
    }

    // Encadré vert sauge Salarié à droite
    drawBox(midRightX, midY, midRightW, midH, GREEN);
    const civ = txt(employee?.civilite || 'M.');
    const empFull = txt(employee?.nom || bulletin.employeeName).toUpperCase();
    doc.fillColor(DARK).font('Helvetica-Bold').fontSize(8.2)
      .text(`${civ}     ${empFull}`, midRightX + 24, midY + 26, { width: midRightW - 36 });
    if (employee?.adresse) {
      doc.fillColor(DARK).font('Helvetica').fontSize(7.4)
        .text(txt(employee.adresse), midRightX + 24, midY + 44, { width: midRightW - 36 });
    }

    // ─── ZONE 3 : COMMENTAIRE ────────────────────────────────────────────────
    const commY = midY + midH;
    const commH = 26;
    drawBox(M, commY, W, commH);
    doc.strokeColor(BORDER).lineWidth(0.5)
      .moveTo(M + 402, commY).lineTo(M + 402, commY + commH).stroke();
    doc.fillColor(DARK).font('Helvetica').fontSize(6.8)
      .text(`Commentaire : ${txt(d.commentaire || '')}`, M + 4, commY + 4, { width: 392 });

    // ─── ZONE 4 : TABLEAU PRINCIPAL DES RUBRIQUES ────────────────────────────
    const tblY = commY + commH;
    const tblHeaderH = 26;
    const tblBottomY = 744;
    const tblH = tblBottomY - tblY;

    // Colonnes exactes : total = 547pt
    const cols = {
      num: { x: M, w: 26 },
      des: { x: M + 26, w: 134 },
      nb: { x: M + 160, w: 42 },
      base: { x: M + 202, w: 56 },
      salTaux: { x: M + 258, w: 36 },
      salGain: { x: M + 294, w: 52 },
      salRet: { x: M + 346, w: 52 },
      patTaux: { x: M + 398, w: 38 },
      patPlus: { x: M + 436, w: 55 },
      patMoins: { x: M + 491, w: 56 },
    };

    // Cadre extérieur & ligne sous l'en-tête
    drawBox(M, tblY, W, tblH);
    doc.strokeColor(BORDER).lineWidth(0.55)
      .moveTo(M, tblY + tblHeaderH).lineTo(M + W, tblY + tblHeaderH).stroke();

    // Lignes verticales continues jusqu'en bas du tableau (comme le modèle)
    const vLines = [
      cols.des.x,
      cols.nb.x,
      cols.base.x,
      cols.salTaux.x,
      cols.salRet.x, // entre Gain et Retenue ? Wait: sur le modèle les verticales séparent N°, Désignation, Nombre, Base, Part salariale (Taux/Gain/Retenue avec séparation après Gain et après Retenue), Part patronale (après Taux? non, après Retenue(+) / Retenue(-))
      cols.patTaux.x,
      cols.patPlus.x,
      cols.patMoins.x,
    ];
    doc.strokeColor('#6B7280').lineWidth(0.45);
    for (const vx of vLines) {
      const startY = vx === cols.salRet.x || vx === cols.patPlus.x || vx === cols.patMoins.x ? tblY + 13 : tblY;
      doc.moveTo(vx, startY).lineTo(vx, tblBottomY).stroke();
    }
    // Séparateur vertical subtil entre Gain et Retenue dans Part salariale (s'étend de header à bas)
    doc.moveTo(cols.salGain.x, tblY + 13).lineTo(cols.salGain.x, tblBottomY).stroke();

    // En-têtes
    doc.fillColor(DARK).font('Helvetica-Bold').fontSize(6.6)
      .text('N°', cols.num.x, tblY + 9, { width: cols.num.w, align: 'center', lineBreak: false })
      .text('Désignation', cols.des.x, tblY + 9, { width: cols.des.w, align: 'center', lineBreak: false })
      .text('Nombre', cols.nb.x, tblY + 9, { width: cols.nb.w, align: 'center', lineBreak: false })
      .text('Base', cols.base.x, tblY + 9, { width: cols.base.w, align: 'center', lineBreak: false })
      .text('Part salariale', cols.salTaux.x, tblY + 3, { width: 140, align: 'center', lineBreak: false })
      .text('Part patronale', cols.patTaux.x, tblY + 3, { width: 149, align: 'center', lineBreak: false });

    doc.font('Helvetica').fontSize(6.3)
      .text('Taux', cols.salTaux.x, tblY + 15, { width: cols.salTaux.w, align: 'center', lineBreak: false })
      .text('Gain', cols.salGain.x, tblY + 15, { width: cols.salGain.w, align: 'center', lineBreak: false })
      .text('Retenue', cols.salRet.x, tblY + 15, { width: cols.salRet.w, align: 'center', lineBreak: false })
      .text('Taux', cols.patTaux.x, tblY + 15, { width: cols.patTaux.w, align: 'center', lineBreak: false })
      .text('Retenue (+)', cols.patPlus.x, tblY + 15, { width: cols.patPlus.w, align: 'center', lineBreak: false })
      .text('Retenue (-)', cols.patMoins.x, tblY + 15, { width: cols.patMoins.w, align: 'center', lineBreak: false });

    // Construction des lignes si bulletin legacy sans details.gainLines
    const gainLines: Array<{ code: string; label: string; nombre?: number; base?: number; taux?: number; gain: number }> =
      Array.isArray(d.gainLines) && d.gainLines.length > 0
        ? d.gainLines
        : [
            {
              code: '5',
              label: 'Salaire Mensuel',
              nombre: Number(employee?.horaire ?? 30),
              base: Number(bulletin.salaireBase) / Math.max(Number(employee?.horaire ?? 30), 1),
              gain: Number(bulletin.salaireBase),
            },
            ...(Number(bulletin.primesImposables) > 0
              ? [{ code: '15', label: 'Primes imposables', gain: Number(bulletin.primesImposables) }]
              : []),
            ...(Number(bulletin.primesNonImposables) > 0
              ? [{ code: '115', label: 'Indemnités non imposables', gain: Number(bulletin.primesNonImposables) }]
              : []),
          ];

    const cotisationLines: Array<{
      code: string;
      label: string;
      base?: number;
      tauxSalarial?: number;
      retenueSalariale?: number;
      tauxPatronal?: number;
      retenuePatronalePlus?: number;
      retenuePatronaleMoins?: number;
    }> =
      Array.isArray(d.cotisationLines) && d.cotisationLines.length > 0
        ? d.cotisationLines
        : [
            ...(bulletin.detailCotisationsSalariales || []).map((c, idx) => ({
              code: idx === 0 ? '520' : String(521 + idx),
              label: c.label,
              base: Number(bulletin.salaireBase) + Number(bulletin.primesImposables),
              retenueSalariale: Number(c.montant),
              tauxPatronal: 0,
              retenuePatronaleMoins: 0,
            })),
            {
              code: '525',
              label: 'IRPP',
              retenueSalariale: Number(bulletin.irpp),
              retenuePatronaleMoins: 0,
            },
            ...(bulletin.detailCotisationsPatronales || []).map((c, idx) => ({
              code: idx === 0 ? '540' : idx === 1 ? '555' : String(560 + idx),
              label: c.label,
              base: Number(bulletin.salaireBase) + Number(bulletin.primesImposables),
              tauxSalarial: 0,
              retenueSalariale: 0,
              retenuePatronaleMoins: Number(c.montant),
            })),
          ];

    const netLines: Array<{ code: string; label: string; montant: number }> =
      Array.isArray(d.netLines) && d.netLines.length > 0
        ? d.netLines
        : [
            { code: '1010', label: 'Avance sur Salaire', montant: 0 },
            { code: '1014', label: 'Indemnité Compensatrice/préavis', montant: 0 },
            { code: '1015', label: 'Acompte sur Salaire', montant: 0 },
          ];

    let rowY = tblY + tblHeaderH + 5;
    const lineH = 11.5;

    // Section A — Gains
    doc.fillColor(DARK).font('Helvetica').fontSize(6.8);
    for (const g of gainLines) {
      doc.text(txt(g.code), cols.num.x + 2, rowY, { width: cols.num.w - 4, align: 'right', lineBreak: false });
      doc.text(txt(g.label), cols.des.x + 3, rowY, { width: cols.des.w - 6, lineBreak: false });
      if (g.nombre !== undefined) {
        doc.text(fmtDec(g.nombre, 2), cols.nb.x + 2, rowY, { width: cols.nb.w - 4, align: 'right', lineBreak: false });
      }
      if (g.base !== undefined) {
        doc.text(fmtDec(g.base, 2), cols.base.x + 2, rowY, { width: cols.base.w - 4, align: 'right', lineBreak: false });
      }
      if (g.taux !== undefined && g.taux > 0) {
        doc.text(fmtDec(g.taux, 3), cols.salTaux.x + 2, rowY, { width: cols.salTaux.w - 4, align: 'right', lineBreak: false });
      }
      doc.text(fmtInt(g.gain), cols.salGain.x + 2, rowY, { width: cols.salGain.w - 4, align: 'right', lineBreak: false });
      rowY += lineH;
    }

    // Total Brut
    rowY += 6;
    doc.strokeColor(DARK).lineWidth(0.6)
      .moveTo(cols.salGain.x + 2, rowY - 2).lineTo(cols.salGain.x + cols.salGain.w - 2, rowY - 2).stroke();
    doc.font('Helvetica-Bold').fontSize(6.9)
      .text('Total Brut', cols.des.x + 42, rowY, { width: cols.des.w - 44, lineBreak: false })
      .text(fmtInt(Number(bulletin.brut)), cols.salGain.x + 2, rowY, { width: cols.salGain.w - 4, align: 'right', lineBreak: false });
    rowY += lineH + 6;

    // Section B — Cotisations & Retenues
    doc.font('Helvetica').fontSize(6.8);
    let totalRetSal = 0;
    let totalRetPat = 0;
    for (const c of cotisationLines) {
      const rSal = Number(c.retenueSalariale ?? 0);
      const rPat = Number(c.retenuePatronaleMoins ?? 0);
      totalRetSal += rSal;
      totalRetPat += rPat;

      doc.text(txt(c.code), cols.num.x + 2, rowY, { width: cols.num.w - 4, align: 'right', lineBreak: false });
      doc.text(txt(c.label), cols.des.x + 3, rowY, { width: cols.des.w - 6, lineBreak: false });
      if (c.base !== undefined && c.base > 0) {
        doc.text(fmtDec(c.base, 2), cols.base.x + 2, rowY, { width: cols.base.w - 4, align: 'right', lineBreak: false });
      }
      if (c.tauxSalarial !== undefined) {
        doc.text(fmtDec(c.tauxSalarial, 3), cols.salTaux.x + 2, rowY, { width: cols.salTaux.w - 4, align: 'right', lineBreak: false });
      }
      if (c.retenueSalariale !== undefined) {
        doc.text(fmtInt(rSal), cols.salRet.x + 2, rowY, { width: cols.salRet.w - 4, align: 'right', lineBreak: false });
      }
      if (c.tauxPatronal !== undefined) {
        doc.text(fmtDec(c.tauxPatronal, 3), cols.patTaux.x + 2, rowY, { width: cols.patTaux.w - 4, align: 'right', lineBreak: false });
      }
      if (c.retenuePatronalePlus !== undefined && c.retenuePatronalePlus > 0) {
        doc.text(fmtInt(c.retenuePatronalePlus), cols.patPlus.x + 2, rowY, { width: cols.patPlus.w - 4, align: 'right', lineBreak: false });
      }
      if (c.retenuePatronaleMoins !== undefined) {
        doc.text(fmtInt(rPat), cols.patMoins.x + 2, rowY, { width: cols.patMoins.w - 4, align: 'right', lineBreak: false });
      }
      rowY += lineH;
    }

    // Total Cotisations
    rowY += 6;
    doc.strokeColor(DARK).lineWidth(0.6)
      .moveTo(cols.salGain.x + 2, rowY - 2).lineTo(cols.salRet.x + cols.salRet.w - 2, rowY - 2).stroke()
      .moveTo(cols.patMoins.x + 2, rowY - 2).lineTo(cols.patMoins.x + cols.patMoins.w - 2, rowY - 2).stroke();
    doc.font('Helvetica-Bold').fontSize(6.9)
      .text('Total Cotisations', cols.des.x + 32, rowY, { width: cols.des.w - 34, lineBreak: false })
      .text(fmtInt(totalRetSal), cols.salRet.x + 2, rowY, { width: cols.salRet.w - 4, align: 'right', lineBreak: false })
      .text(fmtInt(totalRetPat), cols.patMoins.x + 2, rowY, { width: cols.patMoins.w - 4, align: 'right', lineBreak: false });
    rowY += lineH + 6;

    // Section C — Retenues sur Net (1010, 1014, 1015)
    doc.font('Helvetica').fontSize(6.8);
    for (const n of netLines) {
      doc.text(txt(n.code), cols.num.x + 2, rowY, { width: cols.num.w - 4, align: 'right', lineBreak: false });
      doc.text(txt(n.label), cols.des.x + 3, rowY, { width: cols.des.w - 6, lineBreak: false });
      doc.text(fmtInt(n.montant), cols.salRet.x + 2, rowY, { width: cols.salRet.w - 4, align: 'right', lineBreak: false });
      rowY += lineH;
    }

    // ─── ZONE 5 : CUMULS (PÉRIODE & ANNÉE) + NET A PAYER ─────────────────────
    const cumY = tblBottomY;
    const cumH = 54;
    const netBoxW = 102;
    const cumW = W - netBoxW; // 445pt

    const cumCols = [
      { label: 'Cumuls', w: 43 },
      { label: 'Salaire brut', w: 58 },
      { label: 'Net Imposable', w: 58 },
      { label: 'Charges\nsalariales', w: 58 },
      { label: 'Charges\npatronales', w: 58 },
      { label: 'Heures\ntravaillées', w: 56 },
      { label: 'Heures sup.', w: 52 },
      { label: 'Avantages en\nnature', w: 62 },
    ];

    drawBox(M, cumY, cumW, cumH);
    doc.strokeColor(BORDER).lineWidth(0.55)
      .moveTo(M, cumY + 24).lineTo(M + cumW, cumY + 24).stroke();

    cx = M;
    for (let i = 0; i < cumCols.length; i++) {
      const col = cumCols[i];
      if (i > 0) {
        doc.strokeColor(BORDER).lineWidth(0.45)
          .moveTo(cx, cumY).lineTo(cx, cumY + cumH).stroke();
      }
      doc.fillColor(DARK).font('Helvetica').fontSize(6.2)
        .text(col.label, cx + 2, cumY + 5, { width: col.w - 4, align: 'center' });
      cx += col.w;
    }

    const periodHeures = Number(d.heuresTravaillees ?? d.nombreJours ?? employee?.horaire ?? 30);
    const periodHeuresSup = Number(d.heuresSup ?? 0);
    const periodAvantages = Number(d.avantagesEnNature ?? 0);

    const periodVals = [
      'Période',
      fmtInt(Number(bulletin.brut)),
      fmtInt(Number(bulletin.salaireImposable)),
      fmtInt(totalRetSal),
      fmtInt(totalRetPat),
      fmtInt(periodHeures),
      fmtInt(periodHeuresSup),
      fmtInt(periodAvantages),
    ];
    const yearVals = [
      'Année',
      fmtInt(ytdCumuls.brut || Number(bulletin.brut)),
      fmtInt(ytdCumuls.netImposable || Number(bulletin.salaireImposable)),
      fmtInt(ytdCumuls.chargesSalariales || totalRetSal),
      fmtInt(ytdCumuls.chargesPatronales || totalRetPat),
      fmtInt(ytdCumuls.heuresTravaillees || periodHeures),
      fmtInt(ytdCumuls.heuresSup || periodHeuresSup),
      fmtInt(ytdCumuls.avantagesEnNature || periodAvantages),
    ];

    cx = M;
    doc.fillColor(DARK).font('Helvetica').fontSize(6.8);
    for (let i = 0; i < cumCols.length; i++) {
      const col = cumCols[i];
      const align = i === 0 ? 'left' : 'right';
      doc.text(periodVals[i], cx + 3, cumY + 28, { width: col.w - 6, align, lineBreak: false });
      doc.text(yearVals[i], cx + 3, cumY + 41, { width: col.w - 6, align, lineBreak: false });
      cx += col.w;
    }

    // Encadré NET A PAYER (vert sauge en haut + montant gras en bas)
    const netX = M + cumW;
    drawBox(netX, cumY, netBoxW, 24, GREEN);
    drawBox(netX, cumY + 24, netBoxW, cumH - 24);
    doc.fillColor(DARK).font('Helvetica-Bold').fontSize(8)
      .text('NET A PAYER', netX + 4, cumY + 8, { width: netBoxW - 8, align: 'center', lineBreak: false });
    doc.fillColor(DARK).font('Helvetica-Bold').fontSize(10.5)
      .text(fmtInt(Number(bulletin.net)), netX + 4, cumY + 37, { width: netBoxW - 10, align: 'right', lineBreak: false });

    // ─── ZONE 6 : MENTION LÉGALE EN BAS (SANS "Sage") ────────────────────────
    doc.fillColor(MUTED).font('Helvetica').fontSize(6.6)
      .text(
        'Pour vous aider à faire valoir vos droits, conservez ce bulletin de paie sans limitation de durée.',
        M,
        cumY + cumH + 6,
        { width: W, lineBreak: false },
      );

    return toBuffer(doc);
  }

  /**
   * Génère un document RH officiel A4 conforme au Code du travail camerounais :
   * - certificat-travail (obligatoire en fin de contrat, strictement neutre, sans mention préjudiciable)
   * - attestation-salaire (composition détaillée du salaire mensuel pour banque / visa / bailleur)
   * - attestation-travail (attestation succincte de présence en poste)
   */
  async generateRhDocumentPdf(params: {
    type: 'certificat-travail' | 'attestation-salaire' | 'attestation-travail' | 'solde-tout-compte';
    employee: EmployeeEntity;
    company: CompanyEntity | null;
    latestBulletin: BulletinPaieEntity | null;
    options?: {
      dateSortie?: string;
      postesSuccessifs?: Array<{ poste: string; debut: string; fin: string }>;
      destinataire?: string;
      signataireNom?: string;
      signataireFonction?: string;
      lieuSignature?: string;
      dateSignature?: string;
      includeNet?: boolean;
      modePaiement?: string;
      soldeItems?: Array<{ label: string; amount: number; isDeduction?: boolean }>;
    };
  }): Promise<Buffer> {
    const { type, employee, company, latestBulletin, options = {} } = params;
    const cur = company?.currency || 'XAF';
    const docTitle =
      type === 'certificat-travail'
        ? 'CERTIFICAT DE TRAVAIL'
        : type === 'attestation-salaire'
          ? 'ATTESTATION DE SALAIRE'
          : type === 'solde-tout-compte'
            ? 'RECU POUR SOLDE DE TOUT COMPTE'
            : 'ATTESTATION DE TRAVAIL';

    const doc = new PDFDocument({
      margin: 52,
      size: 'A4',
      info: {
        Title: `${docTitle} - ${employee.nom}`,
        Author: company?.legalName || company?.name || 'MELO COMPTA',
      },
    }) as unknown as PDFKit.PDFDocument;

    const brand = resolveCompanyBranding(company);
    const M = 52;
    const W = 595.28 - M * 2; // ~491pt
    const NAVY = brand.primary;
    const ACCENT = brand.secondary;
    const DARK = '#111827';
    const MUTED = '#4B5563';
    const BORDER = '#CBD5E1';

    const txt = (s: unknown) =>
      String(s ?? '')
        .replace(/[\u00A0\u202F]/g, ' ')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2013\u2014]/g, '-');

    const fmtDateFr = (iso?: string) => {
      if (!iso) return '—';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return iso;
      return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
    };

    const fmtMoney = (n: number) =>
      `${Math.round(n || 0)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${cur}`;

    // ─── EN-TÊTE SOCIÉTÉ (aux couleurs, logo et slogan de l'entreprise) ──────
    const compName = txt(company?.legalName || company?.name || 'ENTREPRISE').toUpperCase();
    doc.rect(M, 44, W, 4).fill(NAVY);

    if (brand.logoBuffer) {
      try {
        doc.image(brand.logoBuffer, M + W - 74, 54, { fit: [74, 48], align: 'right', valign: 'center' });
      } catch {
        // ignore unsupported format
      }
    }

    const headerTextW = brand.logoBuffer ? W - 86 : W;
    doc.fillColor(NAVY).font(brand.fontBold).fontSize(14)
      .text(compName, M, 56, { width: headerTextW, align: brand.headerLayout === 'CENTRE' && !brand.logoBuffer ? 'center' : 'left' });

    const compSubLines: string[] = [];
    if (brand.slogan) compSubLines.push(txt(brand.slogan));
    if (company?.address || company?.city) {
      compSubLines.push(txt([company?.address, company?.city, company?.country].filter(Boolean).join(' - ')));
    }
    const regParts = [
      company?.rccm ? `RCCM : ${company.rccm}` : '',
      company?.nif || company?.taxNumber ? `NIU : ${company.nif || company.taxNumber}` : '',
      company?.acsStatus?.cnpsEmployerNumber ? `N° Employeur CNPS : ${company.acsStatus.cnpsEmployerNumber}` : '',
    ].filter(Boolean);
    if (regParts.length) compSubLines.push(txt(regParts.join('   |   ')));
    const contactParts = [
      company?.phone ? `Tél : ${company.phone}` : '',
      company?.email ? `Email : ${company.email}` : '',
    ].filter(Boolean);
    if (contactParts.length) compSubLines.push(txt(contactParts.join('   |   ')));

    doc.fillColor(MUTED).font(brand.fontRegular).fontSize(8.5);
    let y = 76;
    for (const line of compSubLines) {
      doc.text(line, M, y, { width: headerTextW, align: brand.headerLayout === 'CENTRE' && !brand.logoBuffer ? 'center' : 'left' });
      y += 12;
    }

    y += 10;
    doc.strokeColor(BORDER).lineWidth(0.8).moveTo(M, y).lineTo(M + W, y).stroke();
    y += 22;

    // ─── TITRE ENCADRÉ ───────────────────────────────────────────────────────
    doc.roundedRect(M + 60, y, W - 120, 34, 4).fillAndStroke('#F1F5F9', ACCENT);
    doc.fillColor(NAVY).font(brand.fontBold).fontSize(14)
      .text(docTitle, M + 60, y + 10, { width: W - 120, align: 'center' });
    y += 56;

    const civ = txt(employee.civilite || 'M.');
    const empName = txt(employee.nom).toUpperCase();
    const lieu = txt(options.lieuSignature || company?.city || 'Douala');
    const sigDate = fmtDateFr(options.dateSignature || new Date().toISOString().slice(0, 10));
    const sigNom = txt(
      options.signataireNom ||
        brand.signatoryName ||
        company?.posteHolders?.dirigeant ||
        company?.posteHolders?.rh ||
        'La Direction Générale',
    );
    const sigFonction = txt(
      options.signataireFonction || brand.signatoryTitle || 'La Direction Générale / Ressources Humaines',
    );

    doc.fillColor(DARK).font('Helvetica').fontSize(10.5);

    if (type === 'certificat-travail') {
      // Conformité stricte Art. 44 Code du Travail Camerounais : uniquement dates d'entrée/sortie et emplois occupés
      const dateEntree = fmtDateFr(employee.dateEmbauche);
      const dateSortie = fmtDateFr(options.dateSortie || new Date().toISOString().slice(0, 10));

      doc.text(
        txt(`Nous soussignés, ${compName}, représentée par ${sigNom} (${sigFonction}), certifions que :`),
        M,
        y,
        { width: W, align: 'justify', lineGap: 4 },
      );
      y = doc.y + 16;

      // Encadré identité salarié
      doc.roundedRect(M, y, W, 62, 4).fillAndStroke('#F8FAFC', BORDER);
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(11)
        .text(`${civ} ${empName}`, M + 14, y + 10, { width: W - 28 });
      doc.font('Helvetica').fontSize(9.5).fillColor(MUTED)
        .text(
          txt(`Matricule : ${employee.matricule}${employee.numeroCNSS ? `    |    N° CNPS : ${employee.numeroCNSS}` : ''}`),
          M + 14,
          y + 28,
          { width: W - 28 },
        )
        .text(
          txt(`Catégorie / Qualification : ${[employee.categorie ? `Cat. ${employee.categorie}` : '', employee.qualification || ''].filter(Boolean).join(' - ') || '—'}`),
          M + 14,
          y + 43,
          { width: W - 28 },
        );
      y += 80;

      doc.fillColor(DARK).font('Helvetica').fontSize(10.5)
        .text(
          txt(
            `a été employé(e) au sein de notre entreprise du ${dateEntree} au ${dateSortie} en qualité de :`,
          ),
          M,
          y,
          { width: W, align: 'justify', lineGap: 4 },
        );
      y = doc.y + 14;

      // Tableau des emplois successivement occupés
      const postes =
        options.postesSuccessifs && options.postesSuccessifs.length > 0
          ? options.postesSuccessifs
          : [{ poste: employee.poste, debut: dateEntree, fin: dateSortie }];

      const col1W = W * 0.52;
      const col2W = W * 0.24;
      const col3W = W * 0.24;
      doc.rect(M, y, W, 22).fillAndStroke('#E2E8F0', BORDER);
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(9)
        .text('Nature de l\'emploi occupé', M + 8, y + 7, { width: col1W - 12 })
        .text('Date d\'entrée', M + col1W + 6, y + 7, { width: col2W - 10 })
        .text('Date de sortie', M + col1W + col2W + 6, y + 7, { width: col3W - 10 });
      y += 22;

      doc.font('Helvetica').fontSize(9.5).fillColor(DARK);
      for (const p of postes) {
        doc.rect(M, y, W, 22).strokeColor(BORDER).stroke();
        doc.text(txt(p.poste), M + 8, y + 6.5, { width: col1W - 12 })
          .text(txt(p.debut.includes('-') ? fmtDateFr(p.debut) : p.debut), M + col1W + 6, y + 6.5, { width: col2W - 10 })
          .text(txt(p.fin.includes('-') ? fmtDateFr(p.fin) : p.fin), M + col1W + col2W + 6, y + 6.5, { width: col3W - 10 });
        y += 22;
      }

      y += 22;
      doc.fillColor(DARK).font('Helvetica').fontSize(10.5)
        .text(
          txt(`${civ} ${empName} nous quitte ce jour, libre de tout engagement.`),
          M,
          y,
          { width: W, align: 'justify', lineGap: 4 },
        );
      y = doc.y + 12;
      doc.text(
        'Le présent certificat de travail est délivré à l\'intéressé(e) conformément aux dispositions du Code du travail en vigueur, pour servir et valoir ce que de droit.',
        M,
        y,
        { width: W, align: 'justify', lineGap: 4 },
      );
      y = doc.y + 36;
    } else if (type === 'attestation-salaire') {
      const dateEntree = fmtDateFr(employee.dateEmbauche);
      const d = (latestBulletin?.details || {}) as Record<string, any>;
      const salaireBase = Number(latestBulletin?.salaireBase ?? employee.salaireBase ?? 0);
      const primeAnc = Number(d.primeAnciennete ?? 0);
      const indLogement = Number(d.indemniteLogement ?? 0);
      const indTransport = Number(d.indemniteTransport ?? 0);
      const indRep = Number(d.indemniteRepresentation ?? 0);
      const autresPrimes = Math.max(
        0,
        Number(latestBulletin?.brut ?? salaireBase) - salaireBase - primeAnc - indLogement - indTransport - indRep,
      );
      const brutMensuel = Number(latestBulletin?.brut ?? salaireBase);
      const netMensuel = Number(latestBulletin?.net ?? salaireBase);

      doc.text(
        txt(`Nous soussignés, ${compName}, certifions par la présente que :`),
        M,
        y,
        { width: W, align: 'justify', lineGap: 4 },
      );
      y = doc.y + 14;

      doc.roundedRect(M, y, W, 74, 4).fillAndStroke('#F8FAFC', BORDER);
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(11)
        .text(`${civ} ${empName}`, M + 14, y + 10, { width: W - 28 });
      doc.font('Helvetica').fontSize(9.5).fillColor(MUTED)
        .text(
          txt(`Emploi occupé : ${employee.poste}   |   Matricule : ${employee.matricule}`),
          M + 14,
          y + 28,
          { width: W - 28 },
        )
        .text(
          txt(`Date d'embauche : ${dateEntree}   |   Contrat : ${employee.typeContrat || 'CDI'}`),
          M + 14,
          y + 43,
          { width: W - 28 },
        )
        .text(
          txt(`N° CNPS : ${employee.numeroCNSS || 'En cours d\'immatriculation'}`),
          M + 14,
          y + 57,
          { width: W - 28 },
        );
      y += 92;

      doc.fillColor(DARK).font('Helvetica').fontSize(10.5)
        .text(
          'est effectivement employé(e) au sein de notre société et perçoit une rémunération mensuelle composée comme suit :',
          M,
          y,
          { width: W, align: 'justify', lineGap: 4 },
        );
      y = doc.y + 14;

      const rows: Array<{ label: string; amount: number; bold?: boolean; highlight?: boolean }> = [
        { label: 'Salaire mensuel de base', amount: salaireBase },
      ];
      if (primeAnc > 0) rows.push({ label: 'Prime d\'ancienneté', amount: primeAnc });
      if (indRep > 0) rows.push({ label: 'Indemnité de représentation', amount: indRep });
      if (indTransport > 0) rows.push({ label: 'Indemnité de transport', amount: indTransport });
      if (indLogement > 0) rows.push({ label: 'Indemnité de logement', amount: indLogement });
      if (autresPrimes > 0) rows.push({ label: 'Autres primes & indemnités', amount: autresPrimes });
      rows.push({ label: 'SALAIRE BRUT MENSUEL TOTAL', amount: brutMensuel, bold: true });
      if (options.includeNet !== false && latestBulletin) {
        rows.push({ label: 'SALAIRE NET MENSUEL À PAYER', amount: netMensuel, bold: true, highlight: true });
      }

      doc.rect(M, y, W, 22).fillAndStroke('#E2E8F0', BORDER);
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(9.5)
        .text('Éléments de rémunération', M + 10, y + 6.5, { width: W * 0.68 })
        .text(`Montant mensuel (${cur})`, M + W * 0.68, y + 6.5, { width: W * 0.32 - 10, align: 'right' });
      y += 22;

      for (const r of rows) {
        if (r.highlight) {
          doc.rect(M, y, W, 24).fillAndStroke('#D9EAD9', ACCENT);
        } else if (r.bold) {
          doc.rect(M, y, W, 22).fillAndStroke('#F1F5F9', BORDER);
        } else {
          doc.rect(M, y, W, 20).strokeColor(BORDER).stroke();
        }
        doc.fillColor(DARK).font(r.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(r.highlight ? 10 : 9.5)
          .text(txt(r.label), M + 10, y + (r.highlight ? 7 : 6), { width: W * 0.68 })
          .text(fmtMoney(r.amount), M + W * 0.68, y + (r.highlight ? 7 : 6), { width: W * 0.32 - 10, align: 'right' });
        y += r.highlight ? 24 : r.bold ? 22 : 20;
      }

      y += 18;
      const destText = options.destinataire?.trim()
        ? `La présente attestation de salaire est délivrée à l'intéressé(e) à sa demande (${txt(options.destinataire.trim())}), pour servir et valoir ce que de droit.`
        : 'La présente attestation de salaire est délivrée à l\'intéressé(e) à sa demande, pour servir et valoir ce que de droit.';
      doc.fillColor(DARK).font('Helvetica').fontSize(10.5)
        .text(destText, M, y, { width: W, align: 'justify', lineGap: 4 });
      y = doc.y + 32;
    } else if (type === 'solde-tout-compte') {
      const dateSortie = fmtDateFr(options.dateSortie || new Date().toISOString().slice(0, 10));
      const modeReg = txt(options.modePaiement || employee.modePaiement || 'Virement');
      const items =
        options.soldeItems && options.soldeItems.length > 0
          ? options.soldeItems
          : [{ label: 'Dernier salaire net dû', amount: Number(latestBulletin?.net ?? employee.salaireBase ?? 0) }];
      const totalNet = Math.max(
        0,
        items.reduce((s, it) => s + (it.isDeduction ? -Math.abs(Number(it.amount) || 0) : Number(it.amount) || 0), 0),
      );

      doc.text(
        txt(
          `Je soussigné(e), ${civ} ${empName} (Matricule : ${employee.matricule}, Emploi : ${employee.poste}), reconnais avoir reçu de la société ${compName}, à l'occasion de la cessation de mon contrat de travail en date du ${dateSortie}, la somme totale nette de :`,
        ),
        M,
        y,
        { width: W, align: 'justify', lineGap: 4 },
      );
      y = doc.y + 12;

      doc.roundedRect(M, y, W, 32, 4).fillAndStroke('#D9EAD9', ACCENT);
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(12.5)
        .text(`${fmtMoney(totalNet)}  (Règlement par : ${modeReg})`, M + 10, y + 9, { width: W - 20, align: 'center' });
      y += 44;

      doc.fillColor(DARK).font('Helvetica').fontSize(9.5)
        .text('Détail des sommes versées et retenues pour solde de tout compte :', M, y, { width: W });
      y = doc.y + 8;

      doc.rect(M, y, W, 21).fillAndStroke('#E2E8F0', BORDER);
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(9)
        .text('Désignation', M + 10, y + 6, { width: W * 0.68 })
        .text(`Montant (${cur})`, M + W * 0.68, y + 6, { width: W * 0.32 - 10, align: 'right' });
      y += 21;

      doc.font('Helvetica').fontSize(9.5).fillColor(DARK);
      for (const it of items) {
        const amt = Number(it.amount) || 0;
        if (amt === 0) continue;
        doc.rect(M, y, W, 20).strokeColor(BORDER).stroke();
        doc.text(txt(it.label), M + 10, y + 5.5, { width: W * 0.68 })
          .text(it.isDeduction ? `- ${fmtMoney(Math.abs(amt))}` : fmtMoney(amt), M + W * 0.68, y + 5.5, {
            width: W * 0.32 - 10,
            align: 'right',
          });
        y += 20;
      }

      doc.rect(M, y, W, 22).fillAndStroke('#F1F5F9', ACCENT);
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(10)
        .text('NET TOTAL PERÇU POUR SOLDE DE TOUT COMPTE', M + 10, y + 6, { width: W * 0.68 })
        .text(fmtMoney(totalNet), M + W * 0.68, y + 6, { width: W * 0.32 - 10, align: 'right' });
      y += 34;

      doc.fillColor(DARK).font('Helvetica').fontSize(9.5)
        .text(
          'Ce versement solde l\'ensemble des salaires, primes, accessoires et indemnités dus au titre de l\'exécution et de la cessation du contrat de travail. Le présent reçu est établi en deux exemplaires originaux, dont un remis au salarié.',
          M,
          y,
          { width: W, align: 'justify', lineGap: 3.5 },
        );
      y = doc.y + 18;

      // Double bloc signature : Employeur à gauche, Salarié à droite
      doc.fillColor(DARK).font('Helvetica').fontSize(9.5)
        .text(txt(`Fait en double exemplaire à ${lieu}, le ${sigDate}`), M, y, { width: W, align: 'right' });
      y += 20;

      const halfW = (W - 20) / 2;
      doc.rect(M, y, halfW, 92).strokeColor(BORDER).stroke();
      doc.rect(M + halfW + 20, y, halfW, 92).strokeColor(BORDER).stroke();

      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(9)
        .text('Pour l\'Employeur', M + 8, y + 8, { width: halfW - 16, align: 'center' })
        .text('Le Salarié', M + halfW + 28, y + 8, { width: halfW - 16, align: 'center' });
      doc.fillColor(MUTED).font('Helvetica').fontSize(8)
        .text(sigFonction, M + 8, y + 22, { width: halfW - 16, align: 'center' })
        .text('Mention manuscrite : « Lu et approuvé,', M + halfW + 28, y + 21, { width: halfW - 16, align: 'center' })
        .text('bon pour solde de tout compte »', M + halfW + 28, y + 31, { width: halfW - 16, align: 'center' });
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(9)
        .text(sigNom, M + 8, y + 74, { width: halfW - 16, align: 'center' })
        .text(`${civ} ${empName}`, M + halfW + 28, y + 74, { width: halfW - 16, align: 'center' });

      doc.strokeColor(BORDER).lineWidth(0.5).moveTo(M, 790).lineTo(M + W, 790).stroke();
      doc.fillColor(MUTED).font('Helvetica').fontSize(7.5)
        .text(txt(`${compName} · Reçu pour solde de tout compte (document pratique, non obligatoire)`), M, 796, { width: W, align: 'center' });
      return toBuffer(doc);
    } else {
      // Attestation de travail (succincte)
      const dateEntree = fmtDateFr(employee.dateEmbauche);
      doc.text(
        txt(`Nous soussignés, ${compName}, représentée par ${sigNom} (${sigFonction}), attestons par la présente que :`),
        M,
        y,
        { width: W, align: 'justify', lineGap: 4 },
      );
      y = doc.y + 18;

      doc.roundedRect(M, y, W, 78, 4).fillAndStroke('#F8FAFC', BORDER);
      doc.fillColor(DARK).font('Helvetica-Bold').fontSize(11.5)
        .text(`${civ} ${empName}`, M + 16, y + 12, { width: W - 32 });
      doc.font('Helvetica').fontSize(10).fillColor(MUTED)
        .text(txt(`Matricule : ${employee.matricule}${employee.numeroCNSS ? `   |   N° CNPS : ${employee.numeroCNSS}` : ''}`), M + 16, y + 32, { width: W - 32 })
        .text(txt(`Emploi occupé : ${employee.poste}${employee.departement ? ` (${employee.departement})` : ''}`), M + 16, y + 48, { width: W - 32 })
        .text(txt(`Type de contrat : ${employee.typeContrat || 'CDI'}`), M + 16, y + 62, { width: W - 32 });
      y += 98;

      doc.fillColor(DARK).font('Helvetica').fontSize(10.5)
        .text(
          txt(
            `est actuellement en service au sein de notre entreprise depuis le ${dateEntree} et y exerce ses fonctions de manière régulière.`,
          ),
          M,
          y,
          { width: W, align: 'justify', lineGap: 4 },
        );
      y = doc.y + 14;
      const destText = options.destinataire?.trim()
        ? `La présente attestation de travail lui est délivrée à sa demande (${txt(options.destinataire.trim())}), pour servir et valoir ce que de droit.`
        : 'La présente attestation de travail lui est délivrée à sa demande, pour servir et valoir ce que de droit.';
      doc.text(destText, M, y, { width: W, align: 'justify', lineGap: 4 });
      y = doc.y + 42;
    }

    // ─── BLOC SIGNATURE (avec cachet & signature officiels si configurés) ────
    const sigX = M + W * 0.48;
    const sigW = W * 0.52;
    doc.fillColor(DARK).font(brand.fontRegular).fontSize(10)
      .text(txt(`Fait à ${lieu}, le ${sigDate}`), sigX, y, { width: sigW, align: 'center' });
    doc.font(brand.fontBold).fontSize(10)
      .text(sigFonction, sigX, y + 20, { width: sigW, align: 'center' });
    if (brand.showStamp && (brand.stampBuffer || brand.signatureBuffer)) {
      if (brand.stampBuffer) {
        try {
          doc.image(brand.stampBuffer, sigX + 20, y + 36, { fit: [78, 46], align: 'center', valign: 'center' });
        } catch {
          // ignore
        }
      }
      if (brand.signatureBuffer) {
        try {
          doc.image(brand.signatureBuffer, sigX + sigW - 110, y + 38, { fit: [94, 44], align: 'center', valign: 'center' });
        } catch {
          // ignore
        }
      }
    } else {
      doc.font(brand.fontRegular).fontSize(9).fillColor(MUTED)
        .text('(Cachet et signature)', sigX, y + 36, { width: sigW, align: 'center' });
    }
    doc.font(brand.fontBold).fontSize(10).fillColor(DARK)
      .text(sigNom, sigX, y + 88, { width: sigW, align: 'center' });

    // Pied de page discret (mentions légales de la charte si définies)
    doc.strokeColor(BORDER).lineWidth(0.5).moveTo(M, 790).lineTo(M + W, 790).stroke();
    doc.fillColor(MUTED).font(brand.fontRegular).fontSize(7.5)
      .text(
        txt(brand.footerMentions || `${compName} · Document RH officiel`),
        M,
        796,
        { width: W, align: 'center' },
      );

    return toBuffer(doc);
  }

  /**
   * Génère le Justificatif / État d'émargement de paiement des salaires (A4 Paysage)
   * conforme à l'article 69(1) du Code du travail camerounais (à conserver comme pièce
   * comptable et à présenter à l'Inspection du travail).
   */
  async generatePayrollPaymentProofPdf(params: {
    company: CompanyEntity | null;
    bulletins: BulletinPaieEntity[];
    employeesById: Map<string, EmployeeEntity>;
    periodLabel: string;
  }): Promise<Buffer> {
    const { company, bulletins, employeesById, periodLabel } = params;
    const cur = company?.currency || 'XAF';
    const doc = new PDFDocument({
      margin: 34,
      size: 'A4',
      layout: 'landscape',
      info: {
        Title: `Justificatif de paiement des salaires - ${periodLabel}`,
        Author: company?.legalName || company?.name || 'MELO COMPTA',
      },
    }) as unknown as PDFKit.PDFDocument;

    const brand = resolveCompanyBranding(company);
    const M = 34;
    const PAGE_W = 841.89;
    const PAGE_H = 595.28;
    const W = PAGE_W - M * 2; // ~773.89pt
    const NAVY = brand.primary;
    const DARK = '#111827';
    const MUTED = '#4B5563';
    const BORDER = '#64748B';

    const txt = (s: unknown) =>
      String(s ?? '')
        .replace(/[\u00A0\u202F]/g, ' ')
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/[\u2013\u2014]/g, '-');

    const fmtMoney = (n: number) =>
      `${Math.round(n || 0)
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${cur}`;

    const compName = txt(company?.legalName || company?.name || 'ENTREPRISE').toUpperCase();

    const drawHeader = () => {
      doc.rect(M, 26, W, 3.5).fill(NAVY);
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(12)
        .text(compName, M, 36, { width: W * 0.55 });
      doc.fillColor(MUTED).font('Helvetica').fontSize(8)
        .text(
          txt(
            [
              company?.rccm ? `RCCM : ${company.rccm}` : '',
              company?.nif || company?.taxNumber ? `NIU : ${company.nif || company.taxNumber}` : '',
              company?.acsStatus?.cnpsEmployerNumber ? `CNPS : ${company.acsStatus.cnpsEmployerNumber}` : '',
            ]
              .filter(Boolean)
              .join('  |  '),
          ),
          M,
          51,
          { width: W * 0.55 },
        );

      doc.roundedRect(M + W * 0.56, 34, W * 0.44, 34, 4).fillAndStroke('#F1F5F9', NAVY);
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(10.5)
        .text('JUSTIFICATIF DE PAIEMENT DES SALAIRES', M + W * 0.56 + 6, 39, { width: W * 0.44 - 12, align: 'center' });
      doc.fillColor(MUTED).font('Helvetica').fontSize(8)
        .text(txt(`Article 69(1) du Code du travail · Période : ${periodLabel}`), M + W * 0.56 + 6, 54, {
          width: W * 0.44 - 12,
          align: 'center',
        });
    };

    const cols = [
      { label: 'N°', w: 28, align: 'center' as const },
      { label: 'Matricule', w: 62, align: 'center' as const },
      { label: 'Nom & Prénom(s)', w: 158, align: 'left' as const },
      { label: 'Emploi occupé', w: 120, align: 'left' as const },
      { label: 'Mode règlement', w: 78, align: 'center' as const },
      { label: `Net à payer (${cur})`, w: 98, align: 'right' as const },
      { label: 'Date paiement', w: 72, align: 'center' as const },
      { label: 'Émargement salarié (ou 2 témoins)', w: W - 616, align: 'center' as const },
    ];

    const drawTableHeader = (y: number) => {
      doc.rect(M, y, W, 22).fillAndStroke('#E2E8F0', BORDER);
      let cx = M;
      doc.fillColor(NAVY).font('Helvetica-Bold').fontSize(8);
      for (const c of cols) {
        doc.moveTo(cx, y).lineTo(cx, y + 22).strokeColor(BORDER).lineWidth(0.5).stroke();
        doc.text(c.label, cx + 4, y + 6.5, { width: c.w - 8, align: c.align, lineBreak: false });
        cx += c.w;
      }
      return y + 22;
    };

    drawHeader();
    let y = drawTableHeader(80);
    const rowH = 26;
    let totalNet = 0;

    bulletins.forEach((b, idx) => {
      if (y + rowH > PAGE_H - 95) {
        doc.addPage({ margin: 34, size: 'A4', layout: 'landscape' });
        drawHeader();
        y = drawTableHeader(80);
      }
      const emp = employeesById.get(b.employeeId);
      const d = (b.details || {}) as Record<string, any>;
      const mode = txt(b.paymentMethod || d.modePaiement || emp?.modePaiement || 'Virement');
      const payDate = b.paidAt
        ? new Date(b.paidAt).toLocaleDateString('fr-FR')
        : d.datePaiement
          ? new Date(d.datePaiement).toLocaleDateString('fr-FR')
          : '—';
      const net = Number(b.net || 0);
      totalNet += net;

      doc.rect(M, y, W, rowH).strokeColor(BORDER).lineWidth(0.5).stroke();
      let cx = M;
      const vals = [
        String(idx + 1),
        txt(emp?.matricule || '—'),
        txt(b.employeeName),
        txt(emp?.poste || '—'),
        mode,
        fmtMoney(net),
        payDate,
        b.status === 'PAYE' && mode.toLowerCase().includes('virement') ? 'Payé par virement' : '',
      ];

      doc.fillColor(DARK).font('Helvetica').fontSize(8.2);
      cols.forEach((c, ci) => {
        if (ci > 0) doc.moveTo(cx, y).lineTo(cx, y + rowH).strokeColor(BORDER).lineWidth(0.45).stroke();
        if (ci === 5) doc.font('Helvetica-Bold');
        else doc.font('Helvetica');
        doc.text(vals[ci], cx + 4, y + 8, { width: c.w - 8, align: c.align, lineBreak: false });
        cx += c.w;
      });
      y += rowH;
    });

    // Ligne Total
    doc.rect(M, y, W, 24).fillAndStroke('#D9EAD9', NAVY);
    doc.fillColor(DARK).font('Helvetica-Bold').fontSize(9)
      .text(`TOTAL NET PAYÉ (${bulletins.length} salarié(s))`, M + 10, y + 7, { width: 420 })
      .text(fmtMoney(totalNet), M + 446, y + 7, { width: 90, align: 'right' });
    y += 34;

    // Certification Employeur (Art. 69(1))
    const certY = Math.min(y, PAGE_H - 80);
    doc.fillColor(DARK).font('Helvetica').fontSize(8.5)
      .text(
        txt(
          `Certifié sincère et véritable par l'employeur (${compName}) conformément à l'article 69(1) du Code du travail. Pièce comptable à conserver et à présenter à toute réquisition de l'Inspection du travail.`,
        ),
        M,
        certY,
        { width: W * 0.62 },
      );

    const sigX = M + W * 0.66;
    const sigW = W * 0.34;
    const city = txt(company?.city || 'Douala');
    const todayStr = new Date().toLocaleDateString('fr-FR');
    doc.font('Helvetica-Bold').fontSize(8.5)
      .text(txt(`Fait à ${city}, le ${todayStr} — Cachet & signature employeur`), sigX, certY, {
        width: sigW,
        align: 'center',
      });

    return toBuffer(doc);
  }
}
