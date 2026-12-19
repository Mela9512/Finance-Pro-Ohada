import React, { useState } from 'react';
import { BarChart3, Copy, Check } from 'lucide-react';

interface MarkdownMessageProps {
  content: string;
  theme?: 'light' | 'dark';
}

interface KpiItem {
  label: string;
  value: string | number;
  sub?: string;
  tone?: 'emerald' | 'violet' | 'blue' | 'amber' | 'rose' | 'slate';
}

interface ChartDatum {
  label: string;
  value: number;
  color?: string;
}

interface ChartSpec {
  type?: 'bar' | 'donut' | 'line';
  title?: string;
  unit?: string;
  data: ChartDatum[];
}

const CHART_PALETTE = [
  '#6D28D9',
  '#2563EB',
  '#059669',
  '#D97706',
  '#E11D48',
  '#0891B2',
  '#7C3AED',
  '#4F46E5',
];

function formatNumber(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(val);
}

function formatCompact(val: number): string {
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)} Md`;
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)} M`;
  if (abs >= 1_000) return `${(val / 1_000).toFixed(0)} k`;
  return String(Math.round(val));
}

function renderInline(text: string, isDark: boolean): React.ReactNode[] {
  const tokenRegex =
    /(\[CRITIQUE\]|\[ÉLEVÉ\]|\[ELEVE\]|\[HIGH\]|\[ATTENTION\]|\[MOYEN\]|\[MEDIUM\]|\[CONFORME\]|\[OK\]|`[^`]+`|\*\*[^*]+\*\*|\*[^*\n]+\*)/g;

  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    if (/^\[(CRITIQUE|ÉLEVÉ|ELEVE|HIGH)\]$/.test(token)) {
      parts.push(
        <span
          key={key++}
          className={`inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide align-middle ${
            isDark
              ? 'bg-rose-500/20 text-rose-300 border border-rose-400/40'
              : 'bg-rose-50 text-rose-700 border border-rose-200'
          }`}
        >
          {token.slice(1, -1)}
        </span>,
      );
    } else if (/^\[(ATTENTION|MOYEN|MEDIUM)\]$/.test(token)) {
      parts.push(
        <span
          key={key++}
          className={`inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide align-middle ${
            isDark
              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
              : 'bg-amber-50 text-amber-700 border border-amber-200'
          }`}
        >
          {token.slice(1, -1)}
        </span>,
      );
    } else if (/^\[(CONFORME|OK)\]$/.test(token)) {
      parts.push(
        <span
          key={key++}
          className={`inline-flex items-center px-1.5 py-0.5 mx-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wide align-middle ${
            isDark
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
          }`}
        >
          {token.slice(1, -1)}
        </span>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className={`px-1.5 py-0.5 mx-0.5 rounded-md font-mono text-[11px] font-bold ${
            isDark
              ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/30'
              : 'bg-violet-50 text-violet-700 border border-violet-200/80'
          }`}
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className={isDark ? 'font-bold text-white' : 'font-bold text-slate-900'}>
          {renderInline(token.slice(2, -2), isDark)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic opacity-90">
          {token.slice(1, -1)}
        </em>,
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts;
}

function isTableDivider(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?$/.test(trimmed);
}

function parseTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function looksNumericCell(cell: string): boolean {
  const plain = cell.replace(/\*\*/g, '').replace(/`/g, '').trim();
  return /^[+-]?[\d\s.,]+(\s*(FCFA|XAF|%|j|jours?))?$/i.test(plain);
}

const KpiGrid: React.FC<{ items: KpiItem[]; isDark: boolean }> = ({ items, isDark }) => {
  const toneStyles: Record<string, { border: string; accent: string; value: string; bg: string }> = {
    emerald: {
      border: isDark ? 'border-emerald-500/30' : 'border-emerald-200/90',
      accent: 'bg-emerald-500',
      value: isDark ? 'text-emerald-300' : 'text-emerald-700',
      bg: isDark ? 'bg-emerald-950/30' : 'bg-emerald-50/40',
    },
    violet: {
      border: isDark ? 'border-violet-500/30' : 'border-violet-200/90',
      accent: 'bg-violet-600',
      value: isDark ? 'text-violet-300' : 'text-violet-800',
      bg: isDark ? 'bg-violet-950/30' : 'bg-violet-50/40',
    },
    blue: {
      border: isDark ? 'border-blue-500/30' : 'border-blue-200/90',
      accent: 'bg-blue-600',
      value: isDark ? 'text-blue-300' : 'text-blue-800',
      bg: isDark ? 'bg-blue-950/30' : 'bg-blue-50/40',
    },
    amber: {
      border: isDark ? 'border-amber-500/30' : 'border-amber-200/90',
      accent: 'bg-amber-500',
      value: isDark ? 'text-amber-300' : 'text-amber-700',
      bg: isDark ? 'bg-amber-950/30' : 'bg-amber-50/40',
    },
    rose: {
      border: isDark ? 'border-rose-500/30' : 'border-rose-200/90',
      accent: 'bg-rose-500',
      value: isDark ? 'text-rose-300' : 'text-rose-700',
      bg: isDark ? 'bg-rose-950/30' : 'bg-rose-50/40',
    },
    slate: {
      border: isDark ? 'border-slate-700' : 'border-slate-200',
      accent: 'bg-slate-600',
      value: isDark ? 'text-slate-100' : 'text-slate-900',
      bg: isDark ? 'bg-slate-800/50' : 'bg-slate-50/80',
    },
  };

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 my-2.5">
      {items.map((item, idx) => {
        const tone = toneStyles[item.tone || 'violet'] || toneStyles.violet;
        return (
          <div
            key={idx}
            className={`relative overflow-hidden rounded-xl border p-3 shadow-sm ${tone.border} ${tone.bg}`}
          >
            <div className={`absolute top-0 left-0 right-0 h-1 ${tone.accent}`} />
            <div
              className={`text-[10px] font-extrabold uppercase tracking-wider leading-tight ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {item.label}
            </div>
            <div className={`text-sm sm:text-[15px] font-black font-mono tabular-nums mt-1.5 leading-tight ${tone.value}`}>
              {String(item.value)}
            </div>
            {item.sub && (
              <div className={`text-[10px] mt-1 leading-snug ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                {item.sub}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

const ChartBlock: React.FC<{ spec: ChartSpec; isDark: boolean }> = ({ spec, isDark }) => {
  const data = (spec.data || [])
    .map((d, idx) => ({
      label: String(d.label || `Série ${idx + 1}`),
      value: Number(d.value) || 0,
      color: d.color || CHART_PALETTE[idx % CHART_PALETTE.length],
    }))
    .slice(0, 12);

  if (data.length === 0) return null;

  const chartType = spec.type || 'bar';
  const unit = spec.unit || '';

  return (
    <div
      className={`rounded-2xl border p-4 my-2.5 shadow-sm ${
        isDark ? 'border-slate-700 bg-slate-900/70' : 'border-slate-200 bg-white'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center flex-shrink-0">
            <BarChart3 className="w-3.5 h-3.5" />
          </span>
          <span className={`text-xs font-extrabold tracking-tight ${isDark ? 'text-white' : 'text-[#1E1060]'}`}>
            {spec.title || 'Graphique financier'}
          </span>
        </div>
        {unit && (
          <span
            className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
              isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-500'
            }`}
          >
            Unité : {unit}
          </span>
        )}
      </div>

      {chartType === 'donut' ? (
        <DonutChartView data={data} unit={unit} isDark={isDark} />
      ) : chartType === 'line' && data.length >= 2 ? (
        <LineChartView data={data} unit={unit} isDark={isDark} />
      ) : (
        <BarChartView data={data} unit={unit} isDark={isDark} />
      )}
    </div>
  );
};

const BarChartView: React.FC<{ data: Array<{ label: string; value: number; color: string }>; unit: string; isDark: boolean }> = ({
  data,
  unit,
  isDark,
}) => {
  const maxAbs = Math.max(...data.map((d) => Math.abs(d.value)), 1);
  const sumPositive = data.reduce((s, d) => s + Math.max(d.value, 0), 0);

  return (
    <div className="space-y-2.5">
      {data.map((d, idx) => {
        const pct = Math.max(2, Math.min(100, (Math.abs(d.value) / maxAbs) * 100));
        const share = sumPositive > 0 && d.value > 0 ? ` (${((d.value / sumPositive) * 100).toFixed(1)} %)` : '';
        const barColor = d.value < 0 ? '#E11D48' : d.color;
        return (
          <div key={idx} className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className={`font-semibold truncate ${isDark ? 'text-slate-200' : 'text-slate-700'}`} title={d.label}>
                {d.label}
              </span>
              <span className={`font-mono tabular-nums font-extrabold whitespace-nowrap ${d.value < 0 ? 'text-rose-600' : isDark ? 'text-white' : 'text-slate-900'}`}>
                {formatNumber(d.value)}
                {unit ? ` ${unit}` : ''}
                <span className="text-[10px] font-medium text-slate-400">{share}</span>
              </span>
            </div>
            <div className={`w-full h-2.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-100'}`}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

const DonutChartView: React.FC<{ data: Array<{ label: string; value: number; color: string }>; unit: string; isDark: boolean }> = ({
  data,
  unit,
  isDark,
}) => {
  const positives = data.map((d) => ({ ...d, absVal: Math.abs(d.value) })).filter((d) => d.absVal > 0);
  const total = positives.reduce((s, d) => s + d.absVal, 0) || 1;
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-32 h-32 flex-shrink-0">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={isDark ? '#1e293b' : '#f1f5f9'}
            strokeWidth="16"
          />
          {positives.map((seg, idx) => {
            const frac = seg.absVal / total;
            const dash = frac * circumference;
            const el = (
              <circle
                key={idx}
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth="16"
                strokeDasharray={`${dash} ${circumference - dash}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += dash;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
          <span className="text-[9px] uppercase font-bold text-slate-400">Total</span>
          <span className={`text-xs font-black font-mono tabular-nums ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {formatCompact(total)}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-1.5">
        {positives.map((seg, idx) => {
          const pct = ((seg.absVal / total) * 100).toFixed(1);
          return (
            <div key={idx} className="flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ backgroundColor: seg.color }} />
                <span className={`truncate font-medium ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{seg.label}</span>
              </div>
              <div className="font-mono tabular-nums font-bold whitespace-nowrap flex items-center gap-1.5">
                <span className={isDark ? 'text-white' : 'text-slate-900'}>
                  {formatNumber(seg.value)} {unit}
                </span>
                <span className="text-[10px] text-slate-400">({pct} %)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const LineChartView: React.FC<{ data: Array<{ label: string; value: number; color: string }>; unit: string; isDark: boolean }> = ({
  data,
  unit,
  isDark,
}) => {
  const width = 460;
  const height = 165;
  const padL = 54;
  const padR = 18;
  const padT = 18;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const vals = data.map((d) => d.value);
  const minVal = Math.min(0, ...vals);
  const maxVal = Math.max(0, ...vals);
  const span = maxVal - minVal || 1;

  const points = data.map((d, idx) => {
    const x = padL + (data.length === 1 ? innerW / 2 : (idx / (data.length - 1)) * innerW);
    const y = padT + innerH - ((d.value - minVal) / span) * innerH;
    return { ...d, x, y };
  });

  const polyline = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    `M ${points[0].x.toFixed(1)},${(padT + innerH).toFixed(1)} ` +
    points.map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') +
    ` L ${points[points.length - 1].x.toFixed(1)},${(padT + innerH).toFixed(1)} Z`;

  const ticks = [0, 0.5, 1].map((t) => ({
    val: minVal + t * span,
    y: padT + innerH - t * innerH,
  }));

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto min-w-[300px]">
        <defs>
          <linearGradient id="aiLineGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {ticks.map((tk, idx) => (
          <g key={idx}>
            <line
              x1={padL}
              x2={width - padR}
              y1={tk.y}
              y2={tk.y}
              stroke={isDark ? '#334155' : '#e2e8f0'}
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <text
              x={padL - 6}
              y={tk.y + 3}
              textAnchor="end"
              fontSize="9"
              fill={isDark ? '#94a3b8' : '#64748b'}
              fontFamily="monospace"
            >
              {formatCompact(tk.val)}
            </text>
          </g>
        ))}

        <path d={areaPath} fill="url(#aiLineGrad)" />
        <polyline fill="none" stroke="#6D28D9" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={polyline} />

        {points.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.y} r="4" fill="#ffffff" stroke="#6D28D9" strokeWidth="2.5" />
            <text
              x={p.x}
              y={Math.max(11, p.y - 8)}
              textAnchor="middle"
              fontSize="8.5"
              fontWeight="700"
              fill={isDark ? '#e2e8f0' : '#1e1060'}
              fontFamily="monospace"
            >
              {formatCompact(p.value)}
            </text>
            <text
              x={p.x}
              y={height - 8}
              textAnchor="middle"
              fontSize="9"
              fill={isDark ? '#94a3b8' : '#475569'}
            >
              {p.label.length > 10 ? `${p.label.slice(0, 9)}…` : p.label}
            </text>
          </g>
        ))}
      </svg>
      {unit && (
        <div className="text-[10px] text-right text-slate-400 mt-0.5">
          Valeurs exprimées en {unit}
        </div>
      )}
    </div>
  );
};

const CodeSnippetBlock: React.FC<{ code: string; lang?: string; isDark: boolean }> = ({ code, lang, isDark }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className={`rounded-xl border overflow-hidden my-2 ${isDark ? 'border-slate-700 bg-slate-950' : 'border-slate-200 bg-slate-900'}`}>
      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-800/90 border-b border-slate-700">
        <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
          {lang || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-300 hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copié' : 'Copier'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[11px] font-mono text-slate-100 leading-relaxed whitespace-pre">
        {code}
      </pre>
    </div>
  );
};

export const MarkdownMessage: React.FC<MarkdownMessageProps> = ({ content, theme = 'light' }) => {
  const isDark = theme === 'dark';
  const rawLines = (content || '').replace(/\r\n/g, '\n').split('\n');

  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced blocks: ```kpi, ```chart, or regular ```code
    if (trimmed.startsWith('```')) {
      const fenceLang = trimmed.slice(3).trim().toLowerCase();
      i++;
      const codeLines: string[] = [];
      while (i < rawLines.length && !rawLines[i].trim().startsWith('```')) {
        codeLines.push(rawLines[i]);
        i++;
      }
      if (i < rawLines.length && rawLines[i].trim().startsWith('```')) {
        i++;
      }
      const rawBody = codeLines.join('\n').trim();

      if (fenceLang === 'kpi') {
        try {
          const parsed = JSON.parse(rawBody);
          if (Array.isArray(parsed) && parsed.length > 0) {
            blocks.push(<KpiGrid key={blockKey++} items={parsed} isDark={isDark} />);
            continue;
          }
        } catch {
          // fallback to code block
        }
      } else if (fenceLang === 'chart') {
        try {
          const parsed = JSON.parse(rawBody) as ChartSpec;
          if (parsed && Array.isArray(parsed.data) && parsed.data.length > 0) {
            blocks.push(<ChartBlock key={blockKey++} spec={parsed} isDark={isDark} />);
            continue;
          }
        } catch {
          // fallback to code block
        }
      }

      if (rawBody) {
        blocks.push(<CodeSnippetBlock key={blockKey++} code={rawBody} lang={fenceLang} isDark={isDark} />);
      }
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(
        <hr key={blockKey++} className={isDark ? 'border-slate-700 my-2.5' : 'border-slate-200 my-3'} />,
      );
      i++;
      continue;
    }

    // Headings (# / ## / ###)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const title = headingMatch[2];
      if (level === 1) {
        blocks.push(
          <div
            key={blockKey++}
            className={`pt-2 pb-2 border-b-2 ${
              isDark ? 'border-indigo-500/50 text-white' : 'border-violet-200 text-[#1E1060]'
            }`}
          >
            <h3 className="text-[15px] font-black tracking-tight leading-snug">
              {renderInline(title, isDark)}
            </h3>
          </div>,
        );
      } else if (level === 2) {
        blocks.push(
          <div
            key={blockKey++}
            className={`flex items-center gap-2 pt-2.5 pb-1.5 border-b ${
              isDark ? 'border-slate-700/80 text-white' : 'border-violet-100 text-[#1E1060]'
            }`}
          >
            <span className="w-1.5 h-4 rounded-full bg-violet-600 flex-shrink-0" />
            <h4 className="text-[13px] font-extrabold tracking-tight leading-snug">
              {renderInline(title, isDark)}
            </h4>
          </div>,
        );
      } else {
        blocks.push(
          <h5
            key={blockKey++}
            className={`text-xs font-extrabold pt-1.5 ${isDark ? 'text-indigo-200' : 'text-violet-800'}`}
          >
            {renderInline(title, isDark)}
          </h5>,
        );
      }
      i++;
      continue;
    }

    // Markdown Table
    if (trimmed.includes('|') && i + 1 < rawLines.length && isTableDivider(rawLines[i + 1])) {
      const headers = parseTableCells(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < rawLines.length && rawLines[i].trim().includes('|') && !isTableDivider(rawLines[i])) {
        rows.push(parseTableCells(rawLines[i]));
        i++;
      }

      blocks.push(
        <div
          key={blockKey++}
          className={`overflow-x-auto rounded-xl border my-2 ${
            isDark ? 'border-slate-700 bg-slate-900/60' : 'border-slate-200 bg-white shadow-sm'
          }`}
        >
          <table className="w-full text-left text-[11px] border-collapse">
            <thead className={isDark ? 'bg-slate-800/90 text-slate-300' : 'bg-[#1E1060] text-white'}>
              <tr>
                {headers.map((h, hIdx) => (
                  <th
                    key={hIdx}
                    className={`px-3 py-2 font-extrabold uppercase text-[10px] tracking-wide border-b whitespace-nowrap ${
                      isDark ? 'border-slate-700' : 'border-[#1E1060]'
                    }`}
                  >
                    {renderInline(h, true)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={isDark ? 'divide-y divide-slate-800' : 'divide-y divide-slate-100'}>
              {rows.map((row, rIdx) => {
                const isTotalRow = /total|synthèse|net|résultat|solde/i.test(row[0] || '');
                return (
                  <tr
                    key={rIdx}
                    className={
                      isTotalRow
                        ? isDark
                          ? 'bg-indigo-950/60 font-bold'
                          : 'bg-violet-50/70 font-bold'
                        : isDark
                          ? rIdx % 2 === 1
                            ? 'bg-slate-800/30'
                            : ''
                          : rIdx % 2 === 1
                            ? 'bg-slate-50/60'
                            : 'bg-white'
                    }
                  >
                    {headers.map((_, cIdx) => {
                      const cell = row[cIdx] ?? '';
                      const isNum = looksNumericCell(cell);
                      return (
                        <td
                          key={cIdx}
                          className={`px-3 py-2 align-top ${
                            isNum ? 'font-mono tabular-nums text-right whitespace-nowrap font-semibold' : ''
                          } ${isDark ? 'text-slate-200' : 'text-slate-700'}`}
                        >
                          {renderInline(cell, isDark)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Blockquote callout (> ...)
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < rawLines.length && rawLines[i].trim().startsWith('>')) {
        quoteLines.push(rawLines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      blocks.push(
        <div
          key={blockKey++}
          className={`rounded-xl border-l-4 px-3.5 py-2.5 text-xs leading-relaxed my-1.5 ${
            isDark
              ? 'border-indigo-400 bg-indigo-950/50 text-indigo-100'
              : 'border-violet-600 bg-violet-50/80 text-slate-800'
          }`}
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx} className={qIdx > 0 ? 'mt-1' : ''}>
              {renderInline(ql, isDark)}
            </p>
          ))}
        </div>,
      );
      continue;
    }

    // Unordered list (- / * / •)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < rawLines.length && /^\s*[-*•]\s+/.test(rawLines[i])) {
        items.push(rawLines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={blockKey++} className="space-y-1.5 pl-1">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 leading-relaxed">
              <span
                className={`w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0 ${
                  isDark ? 'bg-indigo-400' : 'bg-violet-500'
                }`}
              />
              <span className="flex-1">{renderInline(item, isDark)}</span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list (1. / 2.)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: Array<{ num: string; text: string }> = [];
      while (i < rawLines.length && /^\s*\d+\.\s+/.test(rawLines[i])) {
        const m = rawLines[i].trim().match(/^(\d+)\.\s+(.+)$/);
        if (m) items.push({ num: m[1], text: m[2] });
        i++;
      }
      blocks.push(
        <ol key={blockKey++} className="space-y-2 pl-0.5">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
              <span
                className={`w-5 h-5 rounded-full text-[10px] font-extrabold flex items-center justify-center flex-shrink-0 mt-0.5 ${
                  isDark ? 'bg-indigo-500/30 text-indigo-200' : 'bg-violet-100 text-violet-700'
                }`}
              >
                {item.num}
              </span>
              <span className="flex-1">{renderInline(item.text, isDark)}</span>
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Regular paragraph (merge consecutive plain lines)
    const paraLines: string[] = [];
    while (
      i < rawLines.length &&
      rawLines[i].trim() !== '' &&
      !rawLines[i].trim().startsWith('```') &&
      !/^(#{1,4})\s+/.test(rawLines[i].trim()) &&
      !/^[-*•]\s+/.test(rawLines[i].trim()) &&
      !/^\d+\.\s+/.test(rawLines[i].trim()) &&
      !rawLines[i].trim().startsWith('>') &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(rawLines[i].trim()) &&
      !(rawLines[i].trim().includes('|') && i + 1 < rawLines.length && isTableDivider(rawLines[i + 1]))
    ) {
      paraLines.push(rawLines[i].trim());
      i++;
    }
    blocks.push(
      <p key={blockKey++} className="leading-relaxed">
        {renderInline(paraLines.join(' '), isDark)}
      </p>,
    );
  }

  return (
    <div className={`space-y-2.5 text-xs ${isDark ? 'text-slate-100' : 'text-slate-700'}`}>
      {blocks}
    </div>
  );
};

export default MarkdownMessage;
