import { Injectable } from '@nestjs/common';
// Voir la note dans create-app.ts : "import * as X" casse au runtime sur le bundler
// serverless de Vercel pour un module CJS à export unique. Style require() sans ambiguïté.
import PDFDocument = require('pdfkit');
import { CompanyEntity } from '../../entities/company.entity';
import { InvoiceEntity } from '../../entities/invoice.entity';
import { BusinessPlanEntity } from '../../entities/business-plan.entity';
import { JournalEntryEntity } from '../../entities/journal-entry.entity';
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

function drawHeader(doc: PDFKit.PDFDocument, company: CompanyEntity, title: string) {
  doc.fontSize(16).font('Helvetica-Bold').text(company.name || 'Société', { align: 'left' });
  doc.fontSize(9).font('Helvetica').fillColor('#444444');
  const infoParts = [company.address, company.city, company.country].filter(Boolean);
  if (infoParts.length) doc.text(infoParts.join(', '));
  if (company.rccm) doc.text(`RCCM: ${company.rccm}`);
  if (company.nif) doc.text(`NIF: ${company.nif}`);
  doc.moveDown(1);
  doc.fillColor('#000000').fontSize(14).font('Helvetica-Bold').text(title, { align: 'center' });
  doc.moveDown(1);
  doc.strokeColor('#0f2d5e').lineWidth(1.5).moveTo(doc.x, doc.y).lineTo(doc.page.width - doc.page.margins.right, doc.y).stroke();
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

    const colorPrimary = '#00a8c6';
    const colorDark    = '#1a1a2e';
    const colorGray    = '#6b7280';
    const colorLight   = '#f8fafc';
    const colorLine    = '#e2e8f0';

    const fmtMoney = (v: number) =>
      new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(v || 0) + ' ' + currency;

    // ── Bande de couleur en haut ─────────────────────────────────────────────
    doc.rect(0, 0, PAGE_W, 8).fill(colorPrimary);

    // ── En-tête : Titre + Logo cercle ────────────────────────────────────────
    const titleY = 30;
    doc.fillColor(colorPrimary)
       .font('Helvetica-Bold')
       .fontSize(28)
       .text(`Facture n° ${invoice.invoiceNumber.replace('FAC-', '')}`, MARGIN, titleY, { width: 350 });

    // Cercle logo (simulation)
    const circleX = PAGE_W - MARGIN - 35;
    const circleY = titleY + 20;
    doc.save()
       .circle(circleX, circleY, 32)
       .fill('#f59e0b');
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(9).text('LOGO', circleX - 14, circleY - 6);
    doc.restore();

    // Badge statut si payée
    const inv = invoice as any;
    if (invoice.status === 'PAYE') {
      const badgeY = titleY + 45;
      doc.fontSize(8).font('Helvetica').fillColor(colorPrimary)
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
    doc.fillColor(colorPrimary).font('Helvetica-Bold').fontSize(11);
    doc.text('NET À PAYER', sumX, sumY, { width: 130 });
    doc.text(fmtMoney(netAPayer), sumX + 130, sumY, { width: 90, align: 'right' });

    // ── Pied de page : coordonnées bancaires ─────────────────────────────────
    const footerY = doc.page.height - 75;
    doc.rect(MARGIN, footerY - 5, INNER_W, 1).fill(colorLine);

    const footerCols = [
      { title: 'Siège social', lines: [company.address || '—', [company.city, company.country].filter(Boolean).join(', ')] },
      { title: 'Coordonnées', lines: [company.phone ? `Tél : ${company.phone}` : '—', company.email || '—'] },
      { title: 'Coordonnées bancaires', lines: [company.bankName ? `Banque : ${company.bankName}` : '—', company.bankAccount ? `N° compte : ${company.bankAccount}` : '—'] },
    ];
    const fcW = INNER_W / 3;
    footerCols.forEach((fc, i) => {
      const fx = MARGIN + i * fcW;
      doc.fillColor(colorDark).font('Helvetica-Bold').fontSize(7.5).text(fc.title, fx, footerY + 2, { width: fcW - 10 });
      doc.fillColor(colorGray).font('Helvetica').fontSize(7);
      fc.lines.forEach(l => { doc.text(l, fx, doc.y, { width: fcW - 10 }); });
    });

    doc.fillColor(colorGray).font('Helvetica').fontSize(6.5)
       .text('Document généré automatiquement par MELO COMPTA · Conforme SYSCOHADA Révisé', MARGIN, doc.page.height - 20, { align: 'center', width: INNER_W });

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
}
