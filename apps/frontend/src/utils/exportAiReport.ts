import { api } from '../services/api';

export interface AiReportExportParams {
  title: string;
  subtitle?: string;
  periodLabel?: string;
  contentMarkdown: string;
  companyName?: string;
}

const CHART_COLORS = ['#6D28D9', '#2563EB', '#059669', '#D97706', '#E11D48', '#0891B2', '#4F46E5'];

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(text: string): string {
  return (
    (text || 'rapport-ia')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 55) || 'rapport-ia'
  );
}

function formatInlineHtml(text: string): string {
  let html = escapeHtml(text);
  html = html.replace(/\[(CRITIQUE|ÉLEVÉ|ELEVE|HIGH)\]/g, '<span class="badge badge-danger">$1</span>');
  html = html.replace(/\[(ATTENTION|MOYEN|MEDIUM)\]/g, '<span class="badge badge-warn">$1</span>');
  html = html.replace(/\[(CONFORME|OK)\]/g, '<span class="badge badge-ok">$1</span>');
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  return html;
}

function isTableDivider(line: string): boolean {
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(line.trim());
}

function parseTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function looksNumeric(cell: string): boolean {
  const plain = cell.replace(/\*\*/g, '').replace(/`/g, '').trim();
  return /^[+-]?[\d\s.,]+(\s*(FCFA|XAF|%|j|jours?))?$/i.test(plain);
}

function fmtNum(val: number): string {
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(Number(val) || 0);
}

function markdownToExecutiveHtml(markdown: string): string {
  const lines = (markdown || '').replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced blocks (kpi / chart / code)
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().toLowerCase();
      i++;
      const buf: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) i++;
      const body = buf.join('\n').trim();

      if (lang === 'kpi') {
        try {
          const items = JSON.parse(body);
          if (Array.isArray(items) && items.length > 0) {
            const cells = items
              .slice(0, 4)
              .map((k: any) => {
                const colorMap: Record<string, string> = {
                  emerald: '#059669',
                  violet: '#6D28D9',
                  blue: '#2563EB',
                  amber: '#D97706',
                  rose: '#E11D48',
                  slate: '#334155',
                };
                const accent = colorMap[k.tone] || '#6D28D9';
                return `<td class="kpi-cell" style="border-top: 3px solid ${accent};">
                  <div class="kpi-label">${escapeHtml(k.label || '')}</div>
                  <div class="kpi-val" style="color:${accent};">${escapeHtml(String(k.value ?? ''))}</div>
                  ${k.sub ? `<div class="kpi-sub">${escapeHtml(k.sub)}</div>` : ''}
                </td>`;
              })
              .join('');
            out.push(`<table class="kpi-table" width="100%" cellspacing="8" cellpadding="0"><tr>${cells}</tr></table>`);
            continue;
          }
        } catch {
          // fallback
        }
      } else if (lang === 'chart') {
        try {
          const spec = JSON.parse(body);
          if (spec && Array.isArray(spec.data) && spec.data.length > 0) {
            const data = spec.data.slice(0, 10).map((d: any, idx: number) => ({
              label: String(d.label || `Série ${idx + 1}`),
              value: Number(d.value) || 0,
              color: d.color || CHART_COLORS[idx % CHART_COLORS.length],
            }));
            const maxAbs = Math.max(...data.map((d: any) => Math.abs(d.value)), 1);
            const unit = spec.unit ? ` ${escapeHtml(spec.unit)}` : '';
            const rowsHtml = data
              .map((d: any) => {
                const pct = Math.max(2, Math.min(100, Math.round((Math.abs(d.value) / maxAbs) * 100)));
                const barColor = d.value < 0 ? '#E11D48' : d.color;
                return `<tr>
                  <td class="chart-lbl">${escapeHtml(d.label)}</td>
                  <td class="chart-bar-col">
                    <table width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;border-radius:4px;">
                      <tr>
                        <td style="width:${pct}%;background:${barColor};height:12px;border-radius:4px;"></td>
                        <td style="width:${100 - pct}%;height:12px;"></td>
                      </tr>
                    </table>
                  </td>
                  <td class="chart-val">${fmtNum(d.value)}${unit}</td>
                </tr>`;
              })
              .join('');
            out.push(`
              <div class="chart-box">
                <div class="chart-title">${escapeHtml(spec.title || 'Graphique financier')}</div>
                <table class="chart-table" width="100%" cellspacing="0" cellpadding="4">${rowsHtml}</table>
              </div>
            `);
            continue;
          }
        } catch {
          // fallback
        }
      }

      if (body) {
        out.push(`<pre class="code-block">${escapeHtml(body)}</pre>`);
      }
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push('<hr class="sep" />');
      i++;
      continue;
    }

    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = Math.min(hMatch[1].length, 3);
      out.push(`<h${level}>${formatInlineHtml(hMatch[2])}</h${level}>`);
      i++;
      continue;
    }

    if (trimmed.includes('|') && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = parseTableCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && !isTableDivider(lines[i])) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      const thead = headers.map((h) => `<th>${formatInlineHtml(h)}</th>`).join('');
      const tbody = rows
        .map((r, rIdx) => {
          const isTotal = /total|synthèse|net|résultat|solde/i.test(r[0] || '');
          const cls = isTotal ? ' class="row-total"' : rIdx % 2 === 1 ? ' class="row-alt"' : '';
          const tds = headers
            .map((_, cIdx) => {
              const cell = r[cIdx] ?? '';
              const numCls = looksNumeric(cell) ? ' class="num"' : '';
              return `<td${numCls}>${formatInlineHtml(cell)}</td>`;
            })
            .join('');
          return `<tr${cls}>${tds}</tr>`;
        })
        .join('');
      out.push(`<table class="data-table"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>`);
      continue;
    }

    if (trimmed.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      out.push(`<div class="callout">${qLines.map((q) => `<p>${formatInlineHtml(q)}</p>`).join('')}</div>`);
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      out.push(`<ul>${items.map((it) => `<li>${formatInlineHtml(it)}</li>`).join('')}</ul>`);
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      out.push(`<ol>${items.map((it) => `<li>${formatInlineHtml(it)}</li>`).join('')}</ol>`);
      continue;
    }

    const pLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,4})\s+/.test(lines[i].trim()) &&
      !/^[-*•]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>') &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i].trim()) &&
      !(lines[i].trim().includes('|') && i + 1 < lines.length && isTableDivider(lines[i + 1]))
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    out.push(`<p>${formatInlineHtml(pLines.join(' '))}</p>`);
  }

  return out.join('\n');
}

function buildExecutiveDocumentHtml(params: AiReportExportParams, forWord: boolean): string {
  const today = new Date().toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const bodyHtml = markdownToExecutiveHtml(params.contentMarkdown);
  const wordNs = forWord
    ? ' xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"'
    : '';

  return `<!DOCTYPE html>
<html lang="fr"${wordNs}>
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(params.title)}</title>
  <!--[if gte mso 9]>
  <xml>
    <w:WordDocument>
      <w:View>Print</w:View>
      <w:Zoom>100</w:Zoom>
      <w:DoNotOptimizeForBrowser/>
    </w:WordDocument>
  </xml>
  <![endif]-->
  <style>
    @page { size: A4 portrait; margin: 16mm 15mm 18mm 15mm; }
    body {
      font-family: 'Segoe UI', Calibri, Arial, sans-serif;
      color: #0f172a;
      font-size: 10.5pt;
      line-height: 1.55;
      margin: 0;
      padding: 0;
    }
    .cover-banner {
      background: #1E1060;
      color: #ffffff;
      padding: 18px 22px;
      border-bottom: 4px solid #7C3AED;
      margin-bottom: 18px;
    }
    .cover-kicker {
      font-size: 8.5pt;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      color: #C4B5FD;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .cover-title {
      font-size: 16pt;
      font-weight: 800;
      margin: 0 0 4px 0;
      color: #ffffff;
    }
    .cover-sub {
      font-size: 9.5pt;
      color: #E2E8F0;
      margin: 0;
    }
    .meta-bar {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
    }
    .meta-bar td {
      padding: 7px 12px;
      font-size: 9pt;
      color: #475569;
    }
    .meta-bar strong { color: #0F172A; }
    h1 {
      font-size: 13.5pt;
      color: #1E1060;
      border-bottom: 2px solid #7C3AED;
      padding-bottom: 4px;
      margin: 18px 0 8px 0;
      page-break-after: avoid;
    }
    h2 {
      font-size: 11.5pt;
      color: #1E1060;
      border-left: 4px solid #7C3AED;
      padding-left: 9px;
      margin: 16px 0 8px 0;
      page-break-after: avoid;
    }
    h3 {
      font-size: 10.5pt;
      color: #5B21B6;
      margin: 12px 0 5px 0;
      page-break-after: avoid;
    }
    p { margin: 5px 0 8px 0; text-align: justify; }
    ul, ol { margin: 6px 0 10px 20px; padding: 0; }
    li { margin-bottom: 4px; }
    code {
      background: #EDE9FE;
      color: #5B21B6;
      padding: 1px 5px;
      border-radius: 3px;
      font-family: Consolas, 'Courier New', monospace;
      font-size: 9.5pt;
      font-weight: 700;
    }
    .code-block {
      background: #0F172A;
      color: #F8FAFC;
      padding: 10px 12px;
      font-family: Consolas, monospace;
      font-size: 9pt;
      border-radius: 6px;
      white-space: pre-wrap;
      margin: 10px 0;
    }
    .badge {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 3px;
      font-size: 8pt;
      font-weight: 800;
      text-transform: uppercase;
    }
    .badge-danger { background: #FFE4E6; color: #BE123C; border: 1px solid #FECDD3; }
    .badge-warn { background: #FEF3C7; color: #B45309; border: 1px solid #FDE68A; }
    .badge-ok { background: #D1FAE5; color: #047857; border: 1px solid #A7F3D0; }
    .callout {
      background: #F5F3FF;
      border-left: 4px solid #6D28D9;
      padding: 9px 12px;
      margin: 10px 0;
      color: #1E293B;
    }
    .callout p { margin: 2px 0; text-align: left; }
    .kpi-table { margin: 10px 0 14px 0; border-collapse: separate; }
    .kpi-cell {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      padding: 9px 10px;
      vertical-align: top;
      width: 25%;
    }
    .kpi-label { font-size: 8pt; text-transform: uppercase; color: #64748B; font-weight: 700; }
    .kpi-val { font-size: 12pt; font-weight: 800; font-family: Consolas, monospace; margin-top: 4px; }
    .kpi-sub { font-size: 8pt; color: #64748B; margin-top: 3px; }
    .chart-box {
      border: 1px solid #E2E8F0;
      background: #FFFFFF;
      padding: 10px 12px;
      margin: 12px 0;
      page-break-inside: avoid;
    }
    .chart-title {
      font-size: 10pt;
      font-weight: 800;
      color: #1E1060;
      border-bottom: 1px solid #E2E8F0;
      padding-bottom: 5px;
      margin-bottom: 8px;
    }
    .chart-table { border-collapse: collapse; }
    .chart-lbl { width: 32%; font-size: 9pt; color: #334155; font-weight: 600; }
    .chart-bar-col { width: 44%; }
    .chart-val { width: 24%; font-size: 9pt; font-family: Consolas, monospace; font-weight: 700; text-align: right; color: #0F172A; }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      margin: 10px 0 14px 0;
      font-size: 9pt;
    }
    .data-table thead th {
      background: #1E1060;
      color: #ffffff;
      text-align: left;
      padding: 7px 8px;
      font-size: 8.5pt;
      text-transform: uppercase;
      border: 1px solid #1E1060;
    }
    .data-table tbody td {
      padding: 6px 8px;
      border: 1px solid #E2E8F0;
      vertical-align: top;
    }
    .data-table tbody tr.row-alt td { background: #F8FAFC; }
    .data-table tbody tr.row-total td { background: #EDE9FE; font-weight: 800; color: #1E1060; }
    .data-table td.num { text-align: right; font-family: Consolas, monospace; font-weight: 700; white-space: nowrap; }
    .sep { border: 0; border-top: 1px solid #CBD5E1; margin: 14px 0; }
    .signature-footer {
      margin-top: 26px;
      padding-top: 12px;
      border-top: 2px solid #E2E8F0;
      font-size: 8.5pt;
      color: #64748B;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="cover-banner">
    <div class="cover-kicker">MELO COMPTA · DIRECTION FINANCIÈRE &amp; EXPERTISE SYSCOHADA RÉVISÉ</div>
    <div class="cover-title">${escapeHtml(params.title)}</div>
    <div class="cover-sub">${escapeHtml(params.subtitle || 'Rapport d’analyse généré par l’Agent IA Financier')}</div>
  </div>
  <table class="meta-bar">
    <tr>
      <td><strong>Entité :</strong> ${escapeHtml(params.companyName || 'Entreprise')}</td>
      <td><strong>Période :</strong> ${escapeHtml(params.periodLabel || 'Exercice en cours')}</td>
      <td style="text-align:right;"><strong>Édité le :</strong> ${escapeHtml(today)}</td>
    </tr>
  </table>
  <div class="report-body">
    ${bodyHtml}
  </div>
  <div class="signature-footer">
    <span>Document généré automatiquement à partir des écritures réelles MELO COMPTA (SYSCOHADA Révisé).</span>
    <span>Confidentiel — Direction Générale</span>
  </div>
</body>
</html>`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** 1. Export PDF certifié (PDFKit A4 côté backend avec graphiques vectoriels & pagination) */
export async function exportAiReportPdf(params: AiReportExportParams): Promise<void> {
  await api.aiExportReportPdf({
    title: params.title,
    subtitle: params.subtitle,
    periodLabel: params.periodLabel,
    contentMarkdown: params.contentMarkdown,
  });
}

/** 2. Export Word (.doc) haute présentation cabinet d'expertise (tableaux, KPIs & graphiques intégrés) */
export function exportAiReportWord(params: AiReportExportParams): void {
  const html = buildExecutiveDocumentHtml(params, true);
  const blob = new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8' });
  const filename = `${slugify(params.title)}-${new Date().toISOString().substring(0, 10)}.doc`;
  triggerBlobDownload(blob, filename);
}

/** 3. Export Excel (.xls) structuré (extrait tous les tableaux, KPIs et séries graphiques du rapport) */
export function exportAiReportExcel(params: AiReportExportParams): void {
  const lines = (params.contentMarkdown || '').replace(/\r\n/g, '\n').split('\n');
  const tablesHtml: string[] = [];
  let i = 0;
  let sectionTitle = params.title;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    const hMatch = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (hMatch) {
      sectionTitle = hMatch[1].replace(/\*\*/g, '').replace(/`/g, '');
      i++;
      continue;
    }

    // Extract KPI blocks as a table
    if (trimmed.startsWith('```kpi')) {
      i++;
      const buf: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      try {
        const items = JSON.parse(buf.join('\n'));
        if (Array.isArray(items) && items.length > 0) {
          const rows = items
            .map(
              (k: any) =>
                `<tr><td>${escapeHtml(k.label)}</td><td style="text-align:right;font-weight:bold;">${escapeHtml(String(k.value))}</td><td>${escapeHtml(k.sub || '')}</td></tr>`,
            )
            .join('');
          tablesHtml.push(
            `<h3>Indicateurs Clés (KPI)</h3><table border="1"><thead><tr><th>Indicateur</th><th>Valeur</th><th>Précision</th></tr></thead><tbody>${rows}</tbody></table><br/>`,
          );
        }
      } catch {
        // skip
      }
      continue;
    }

    // Extract Chart blocks as data tables
    if (trimmed.startsWith('```chart')) {
      i++;
      const buf: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      try {
        const spec = JSON.parse(buf.join('\n'));
        if (spec && Array.isArray(spec.data) && spec.data.length > 0) {
          const rows = spec.data
            .map(
              (d: any) =>
                `<tr><td>${escapeHtml(d.label)}</td><td style="text-align:right;">${Number(d.value) || 0}</td><td>${escapeHtml(spec.unit || '')}</td></tr>`,
            )
            .join('');
          tablesHtml.push(
            `<h3>${escapeHtml(spec.title || 'Données Graphique')}</h3><table border="1"><thead><tr><th>Libellé</th><th>Valeur</th><th>Unité</th></tr></thead><tbody>${rows}</tbody></table><br/>`,
          );
        }
      } catch {
        // skip
      }
      continue;
    }

    // Extract Markdown tables
    if (trimmed.includes('|') && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = parseTableCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && !isTableDivider(lines[i])) {
        rows.push(parseTableCells(lines[i]));
        i++;
      }
      const thead = headers
        .map((h) => `<th style="background:#1E1060;color:#ffffff;">${escapeHtml(h.replace(/\*\*/g, '').replace(/`/g, ''))}</th>`)
        .join('');
      const tbody = rows
        .map((r) => {
          const tds = headers
            .map((_, idx) => {
              const clean = (r[idx] ?? '').replace(/\*\*/g, '').replace(/`/g, '');
              return `<td${looksNumeric(clean) ? ' style="text-align:right;"' : ''}>${escapeHtml(clean)}</td>`;
            })
            .join('');
          return `<tr>${tds}</tr>`;
        })
        .join('');
      tablesHtml.push(
        `<h3>${escapeHtml(sectionTitle)}</h3><table border="1"><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table><br/>`,
      );
      continue;
    }

    i++;
  }

  // Fallback if the response has no structured tables yet
  if (tablesHtml.length === 0) {
    const textRows = lines
      .filter((l) => l.trim().length > 0)
      .map((l) => `<tr><td>${escapeHtml(l.replace(/\*\*/g, '').replace(/`/g, ''))}</td></tr>`)
      .join('');
    tablesHtml.push(`<table border="1"><thead><tr><th style="background:#1E1060;color:#fff;">Synthèse du Rapport</th></tr></thead><tbody>${textRows}</tbody></table>`);
  }

  const excelHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="UTF-8" />
  <style>
    body { font-family: Calibri, Arial, sans-serif; font-size: 10pt; }
    h2 { color: #1E1060; }
    h3 { color: #5B21B6; margin-top: 12px; }
    table { border-collapse: collapse; margin-bottom: 12px; }
    th { background: #1E1060; color: #ffffff; font-weight: bold; padding: 6px 10px; }
    td { padding: 5px 10px; border: 1px solid #CBD5E1; }
  </style>
</head>
<body>
  <h2>${escapeHtml(params.title)}</h2>
  <p><strong>${escapeHtml(params.subtitle || 'MELO COMPTA — SYSCOHADA Révisé')}</strong> · Période : ${escapeHtml(params.periodLabel || 'Exercice en cours')} · Édité le ${new Date().toLocaleDateString('fr-FR')}</p>
  ${tablesHtml.join('\n')}
</body>
</html>`;

  const blob = new Blob(['\uFEFF', excelHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  const filename = `${slugify(params.title)}-${new Date().toISOString().substring(0, 10)}.xls`;
  triggerBlobDownload(blob, filename);
}

/** 4. Export Markdown (.md) brut pour réutilisation ou archivage */
export function exportAiReportMarkdown(params: AiReportExportParams): void {
  const header = [
    `# ${params.title}`,
    params.subtitle ? `> ${params.subtitle}` : '',
    params.periodLabel ? `> Période : ${params.periodLabel} — Édité le ${new Date().toLocaleDateString('fr-FR')}` : '',
    '',
    '---',
    '',
  ]
    .filter(Boolean)
    .join('\n');

  const blob = new Blob([`${header}${params.contentMarkdown}`], { type: 'text/markdown;charset=utf-8' });
  const filename = `${slugify(params.title)}-${new Date().toISOString().substring(0, 10)}.md`;
  triggerBlobDownload(blob, filename);
}

/** 5. Impression A4 Cabinet via iframe caché (zéro popup bloqué, zéro barre latérale) */
export function printAiReport(params: AiReportExportParams): void {
  const html = buildExecutiveDocumentHtml(params, false);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (doc && iframe.contentWindow) {
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        }, 1500);
      }
    }, 200);
  }
}

/** Utilitaire pour extraire un titre pertinent d'une réponse Markdown IA */
export function extractReportTitle(markdown: string, fallback = "Rapport d'Analyse IA"): string {
  const firstHeading = (markdown || '').match(/^#{1,3}\s+(.+)$/m);
  if (firstHeading) {
    return firstHeading[1].replace(/\*\*/g, '').replace(/`/g, '').trim().slice(0, 110);
  }
  return fallback;
}

