import React, { useEffect, useRef, useState } from 'react';
import {
  Bot, Send, ScanLine, AlertTriangle, TrendingUp, Loader2, Sparkles,
  BookOpen, ShieldCheck, BarChart3, Scale, Target, Copy, Check,
  Maximize2, Minimize2, Printer, ArrowUpRight, FileDown, FileText,
  FileSpreadsheet, Paperclip, CalendarRange, RefreshCw, Plus,
  MessageSquare, Trash2, PanelLeft, X,
} from 'lucide-react';
import { ExtractedInvoiceDraft, AnomalyReport, CashflowForecast } from '@financepro/shared';
import { api, ApiError, ChatAttachmentPayload, ReportPeriodType } from '../../services/api';
import { MarkdownMessage } from '../MarkdownMessage';
import {
  exportAiReportExcel,
  exportAiReportMarkdown,
  exportAiReportPdf,
  exportAiReportWord,
  extractReportTitle,
  printAiReport,
} from '../../utils/exportAiReport';
import {
  AiChatMessage,
  AiConversation,
  createConversationId,
  createMessageId,
  deriveConversationTitle,
  fileToBase64,
  loadConversations,
  PERIOD_REPORT_OPTIONS,
  saveConversations,
} from '../../utils/aiConversations';

type CopiloteMode = 'comptable' | 'controleur' | 'analyste' | 'fiscaliste' | 'conseiller';

const COPILOTE_MODES: Array<{
  id: CopiloteMode;
  label: string;
  roleTitle: string;
  subtitle: string;
  icon: React.ReactNode;
  placeholder: string;
  suggestions: string[];
}> = [
  {
    id: 'comptable',
    label: 'Comptable',
    roleTitle: 'Expert-Comptable SYSCOHADA',
    subtitle: 'Imputations, schémas en partie double, TVA & inventaire',
    icon: <BookOpen className="w-3.5 h-3.5" />,
    placeholder: "Ex : Propose le schéma d'écriture pour une facture fournisseur avec TVA 19,25 %.",
    suggestions: [
      'Quelles écritures de régularisation faut-il passer pour corriger la caisse créditrice ?',
      "Comment comptabiliser l'acquisition d'un matériel informatique payé par banque ?",
      'Vérifie la cohérence de mes imputations comptables actuelles (classes 1 à 8).',
    ],
  },
  {
    id: 'controleur',
    label: 'Contrôleur',
    roleTitle: 'Auditeur & Contrôleur OHADA',
    subtitle: 'Audit de balance, détection d’anomalies & contrôle interne',
    icon: <ShieldCheck className="w-3.5 h-3.5" />,
    placeholder: 'Ex : Audite la balance générale et classe les anomalies par gravité.',
    suggestions: [
      'Analyse la balance générale pour trouver toutes les anomalies et propose les corrections.',
      'Vérifie mes comptes de trésorerie (521, 571, 541) et signale tout solde anormal.',
      'Effectue une revue complète des créances clients et dettes fournisseurs en retard.',
    ],
  },
  {
    id: 'analyste',
    label: 'Analyste',
    roleTitle: 'Analyste Financier Senior',
    subtitle: 'SIG, BFR, FDR, rentabilité & écarts budgétaires',
    icon: <BarChart3 className="w-3.5 h-3.5" />,
    placeholder: 'Ex : Analyse les SIG, le BFR et les principaux ratios financiers avec graphiques.',
    suggestions: [
      'Présente un diagnostic complet des SIG (Marge, VA, EBE, Résultat Net) avec graphiques et tableaux.',
      'Analyse la structure de mon bilan (FDR, BFR, Trésorerie Nette) et les leviers d’amélioration.',
      'Compare mes réalisations par rapport au budget et explique les principaux écarts.',
    ],
  },
  {
    id: 'fiscaliste',
    label: 'Fiscaliste',
    roleTitle: 'Conseil Fiscal OHADA',
    subtitle: 'Position TVA, IS/IMF, retenues à la source & conformité DSF',
    icon: <Scale className="w-3.5 h-3.5" />,
    placeholder: 'Ex : Calcule ma position nette de TVA et les risques fiscaux à surveiller.',
    suggestions: [
      'Analyse ma position TVA (443 collectée vs 445 récupérable) et le montant net à déclarer.',
      'Quels risques fiscaux majeurs ressortent de ma comptabilité actuelle en cas de contrôle ?',
      'Quelles provisions et charges faut-il vérifier avant l’établissement de la DSF ?',
    ],
  },
  {
    id: 'conseiller',
    label: 'Dirigeant',
    roleTitle: 'Conseiller Stratégique CEO',
    subtitle: 'Synthèse direction, cash-flow 30/60/90j & plan d’action',
    icon: <Target className="w-3.5 h-3.5" />,
    placeholder: 'Ex : Rédige un rapport de direction et un plan d’action à 30 jours.',
    suggestions: [
      'Fais-moi un briefing exécutif de la santé financière de mon entreprise aujourd’hui.',
      'Quelles sont les 5 décisions prioritaires à prendre ce mois-ci pour améliorer la trésorerie ?',
      'Évalue mes risques clients/fournisseurs et rédige un plan de recouvrement.',
    ],
  },
];

export const AIModule: React.FC = () => {
  const [conversations, setConversations] = useState<AiConversation[]>(() => loadConversations());
  const [activeConvId, setActiveConvId] = useState<string>(() => {
    const existing = loadConversations();
    return existing[0]?.id || createConversationId();
  });
  const [showHistory, setShowHistory] = useState(false);

  const [question, setQuestion] = useState('');
  const [attachment, setAttachment] = useState<ChatAttachmentPayload | null>(null);
  const [chatLoading, setChatLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('Analyse comptable & financière en cours…');
  const [chatError, setChatError] = useState<string | null>(null);
  const [copiloteMode, setCopiloteMode] = useState<CopiloteMode>('controleur');
  const [expandedChat, setExpandedChat] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);

  // Studio de Rapports Périodiques
  const [selectedPeriod, setSelectedPeriod] = useState<ReportPeriodType>('MENSUEL');
  const [referenceDate, setReferenceDate] = useState<string>(() => new Date().toISOString().substring(0, 10));
  const [reportFocus, setReportFocus] = useState<string>('');

  const [forecast, setForecast] = useState<CashflowForecast | null>(null);
  const [forecastError, setForecastError] = useState<string | null>(null);

  const [anomalyReport, setAnomalyReport] = useState<AnomalyReport | null>(null);
  const [anomalyLoading, setAnomalyLoading] = useState(false);
  const [anomalyError, setAnomalyError] = useState<string | null>(null);

  const [ocrDraft, setOcrDraft] = useState<ExtractedInvoiceDraft | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatAttachRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const activeConv = conversations.find((c) => c.id === activeConvId);
  const messages: AiChatMessage[] = activeConv?.messages || [];
  const currentModeConfig = COPILOTE_MODES.find((m) => m.id === copiloteMode) || COPILOTE_MODES[0];

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    api.aiGetCashflowForecast().then(setForecast).catch((err) => {
      setForecastError(err instanceof ApiError ? err.message : 'Erreur lors du chargement de la prévision');
    });
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, chatLoading, activeConvId]);

  const upsertActiveConversation = (updater: (prev: AiChatMessage[]) => AiChatMessage[], titleSeed?: string) => {
    setConversations((prevConvs) => {
      const idx = prevConvs.findIndex((c) => c.id === activeConvId);
      const nowIso = new Date().toISOString();
      if (idx === -1) {
        const nextMessages = updater([]);
        const newConv: AiConversation = {
          id: activeConvId,
          title: deriveConversationTitle(titleSeed || nextMessages[0]?.content || 'Nouvelle analyse'),
          updatedAt: nowIso,
          mode: copiloteMode,
          messages: nextMessages,
        };
        return [newConv, ...prevConvs];
      }
      const existing = prevConvs[idx];
      const nextMessages = updater(existing.messages);
      const updated: AiConversation = {
        ...existing,
        title: existing.messages.length === 0 && titleSeed ? deriveConversationTitle(titleSeed) : existing.title,
        updatedAt: nowIso,
        mode: copiloteMode,
        messages: nextMessages,
      };
      const others = prevConvs.filter((c) => c.id !== activeConvId);
      return [updated, ...others];
    });
  };

  const handleNewConversation = () => {
    setActiveConvId(createConversationId());
    setChatError(null);
    setAttachment(null);
    setQuestion('');
  };

  const handleDeleteConversation = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const remaining = conversations.filter((c) => c.id !== id);
    setConversations(remaining);
    if (activeConvId === id) {
      setActiveConvId(remaining[0]?.id || createConversationId());
    }
  };

  const handleChatFileAttach = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      setChatError('Le fichier joint ne doit pas dépasser 10 Mo.');
      return;
    }
    try {
      const base64 = await fileToBase64(file);
      setAttachment({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64,
      });
      setChatError(null);
    } catch {
      setChatError('Impossible de lire le fichier sélectionné.');
    } finally {
      if (chatAttachRef.current) chatAttachRef.current.value = '';
    }
  };

  const sendQuestion = async (rawQuestion: string, customAttachment?: ChatAttachmentPayload | null) => {
    const q = rawQuestion.trim();
    const fileToSend = customAttachment !== undefined ? customAttachment : attachment;
    if ((!q && !fileToSend) || chatLoading) return;

    const effectiveQuestion =
      q || `Analyse en détail le document joint « ${fileToSend?.name} » et présente une synthèse structurée.`;
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const historyPayload = messages.slice(-10).map((m) => ({ role: m.role, content: m.content }));

    const userMsg: AiChatMessage = {
      id: createMessageId(),
      role: 'user',
      content: effectiveQuestion,
      mode: copiloteMode,
      timestamp: nowTime,
      attachmentName: fileToSend?.name,
    };

    upsertActiveConversation((prev) => [...prev, userMsg], effectiveQuestion);
    setQuestion('');
    setAttachment(null);
    setChatError(null);
    setChatLoading(true);
    setLoadingLabel(
      fileToSend
        ? `Analyse du fichier « ${fileToSend.name} » par l'Agent IA…`
        : `Analyse en mode ${currentModeConfig.roleTitle}…`,
    );

    try {
      const { answer } = await api.aiChat(
        effectiveQuestion,
        `copilote_${copiloteMode}`,
        historyPayload,
        fileToSend || undefined,
      );
      const replyTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const assistantMsg: AiChatMessage = {
        id: createMessageId(),
        role: 'assistant',
        content: answer,
        mode: copiloteMode,
        timestamp: replyTime,
        reportMeta: {
          title: extractReportTitle(answer, `${currentModeConfig.roleTitle} — Note d'Analyse`),
          subtitle: `MELO COMPTA · ${currentModeConfig.roleTitle}`,
        },
      };
      upsertActiveConversation((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setChatError(err instanceof ApiError ? err.message : "Erreur lors de l'appel à l'assistant IA");
    } finally {
      setChatLoading(false);
    }
  };

  const handleGeneratePeriodicReport = async (overridePeriod?: ReportPeriodType) => {
    if (chatLoading) return;
    const periodType = overridePeriod || selectedPeriod;
    const opt = PERIOD_REPORT_OPTIONS.find((o) => o.id === periodType);
    const label = opt?.fullLabel || periodType;
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    const focusClean = reportFocus.trim();
    const userPrompt = focusClean
      ? `Génère le rapport financier ${label.toLowerCase()} (date de référence : ${referenceDate}) — Axe particulier : ${focusClean}`
      : `Génère le rapport financier ${label.toLowerCase()} complet au format cabinet d'expertise (référence : ${referenceDate}).`;

    const userMsg: AiChatMessage = {
      id: createMessageId(),
      role: 'user',
      content: userPrompt,
      mode: copiloteMode,
      timestamp: nowTime,
    };

    upsertActiveConversation((prev) => [...prev, userMsg], `Rapport ${label}`);
    setChatError(null);
    setChatLoading(true);
    setLoadingLabel(`Rédaction du rapport ${label.toLowerCase()} (format cabinet d'expertise avec graphiques)…`);

    try {
      const report = await api.aiGeneratePeriodicReport({
        periodType,
        referenceDate: referenceDate || undefined,
        focus: focusClean || undefined,
      });
      const replyTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const assistantMsg: AiChatMessage = {
        id: createMessageId(),
        role: 'assistant',
        content: report.markdown,
        mode: copiloteMode,
        timestamp: replyTime,
        reportMeta: {
          title: report.title,
          subtitle: report.subtitle,
          periodType: report.periodType,
          periodLabel: report.periodLabel,
          companyName: report.companyName,
        },
      };
      upsertActiveConversation((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setChatError(err instanceof ApiError ? err.message : `Erreur lors de la génération du rapport ${label.toLowerCase()}`);
    } finally {
      setChatLoading(false);
    }
  };

  const handleRegenerate = async (assistantIndex: number) => {
    if (chatLoading) return;
    const msg = messages[assistantIndex];
    if (msg?.reportMeta?.periodType) {
      await handleGeneratePeriodicReport(msg.reportMeta.periodType);
      return;
    }
    for (let j = assistantIndex - 1; j >= 0; j--) {
      if (messages[j].role === 'user') {
        await sendQuestion(messages[j].content, null);
        return;
      }
    }
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendQuestion(question);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendQuestion(question);
    }
  };

  const handleCopyMessage = async (msg: AiChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  const getExportParams = (msg: AiChatMessage, fallbackSubtitle: string) => ({
    title: msg.reportMeta?.title || extractReportTitle(msg.content, "Rapport d'Analyse IA"),
    subtitle: msg.reportMeta?.subtitle || fallbackSubtitle,
    periodLabel: msg.reportMeta?.periodLabel || `Édité le ${new Date().toLocaleDateString('fr-FR')}`,
    companyName: msg.reportMeta?.companyName,
    contentMarkdown: msg.content,
  });

  const handleDownloadPdf = async (msg: AiChatMessage, fallbackSubtitle: string) => {
    setExportingPdfId(msg.id);
    setChatError(null);
    try {
      await exportAiReportPdf(getExportParams(msg, fallbackSubtitle));
    } catch (err) {
      setChatError(err instanceof ApiError ? err.message : "Erreur lors de l'export PDF");
    } finally {
      setExportingPdfId(null);
    }
  };

  const handleAnalyzeAnomalies = async () => {
    setAnomalyLoading(true);
    setAnomalyError(null);
    try {
      setAnomalyReport(await api.aiGetAnomalies());
    } catch (err) {
      setAnomalyError(err instanceof ApiError ? err.message : "Erreur lors de la détection d'anomalies");
    } finally {
      setAnomalyLoading(false);
    }
  };

  const handleScanInvoice = async (file: File) => {
    setOcrLoading(true);
    setOcrError(null);
    setOcrDraft(null);
    try {
      const base64 = await fileToBase64(file);
      const draft = await api.aiExtractInvoice(base64, file.type);
      setOcrDraft(draft);
    } catch (err) {
      setOcrError(err instanceof ApiError ? err.message : "Erreur lors de l'extraction de la facture");
    } finally {
      setOcrLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const formatMoney = (val: number) =>
    `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(val || 0))} FCFA`;

  return (
    <div className="space-y-6 pb-10">
      {/* En-tête Executive */}
      <div className="bg-gradient-to-r from-[#1E1060] via-violet-800 to-indigo-700 rounded-2xl px-6 py-5 text-white shadow-md flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 text-white flex items-center justify-center shadow-sm flex-shrink-0">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black tracking-tight">
                Agent IA Financier &amp; Studio de Rapports SYSCOHADA
              </h2>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                <Sparkles className="w-3 h-3" /> Données temps réel 360°
              </span>
            </div>
            <p className="text-xs text-violet-100/90 font-medium mt-0.5">
              Rapports périodiques niveau cabinet d’expertise (Jour → Année), graphiques vectoriels, analyse de pièces et exports PDF, Word &amp; Excel.
            </p>
          </div>
        </div>
      </div>

      {/* Studio de Rapports Périodiques (Cabinet d'Expertise) */}
      <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
              <CalendarRange className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Studio de Rapports Périodiques (Qualité Cabinet d’Expertise)
              </h3>
              <p className="text-[11px] text-slate-500">
                Sélectionnez une périodicité pour générer instantanément un rapport structuré avec KPIs, tableaux comparatifs, graphiques et plan d’action, téléchargeable en PDF, Word ou Excel.
              </p>
            </div>
          </div>
        </div>

        {/* 6 Cartes de Périodicité */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {PERIOD_REPORT_OPTIONS.map((opt) => {
            const active = selectedPeriod === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedPeriod(opt.id)}
                className={`text-left p-3 rounded-xl border transition-all ${
                  active
                    ? 'bg-violet-600 text-white border-violet-600 shadow-md shadow-violet-600/20'
                    : 'bg-slate-50/80 hover:bg-violet-50/70 text-slate-700 border-slate-200/80 hover:border-violet-300'
                }`}
              >
                <div className="text-xs font-extrabold">{opt.fullLabel}</div>
                <div className={`text-[10px] mt-0.5 ${active ? 'text-violet-100' : 'text-slate-500'}`}>
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>

        {/* Paramètres optionnels + Bouton Générer */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-3">
            <label className="block text-[10px] font-extrabold uppercase tracking-wide text-slate-500 mb-1">
              Date de référence
            </label>
            <input
              type="date"
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400"
            />
          </div>
          <div className="sm:col-span-6">
            <label className="block text-[10px] font-extrabold uppercase tracking-wide text-slate-500 mb-1">
              Consigne ou axe prioritaire (optionnel)
            </label>
            <input
              type="text"
              value={reportFocus}
              onChange={(e) => setReportFocus(e.target.value)}
              placeholder="Ex : Mettre l'accent sur la trésorerie, les charges par poste et les créances clients…"
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="button"
              disabled={chatLoading}
              onClick={() => handleGeneratePeriodicReport()}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#1E1060] to-violet-700 hover:from-violet-700 hover:to-indigo-700 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-sm transition-all"
            >
              {chatLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Générer le rapport</span>
            </button>
          </div>
        </div>
      </div>

      {/* Grille Principale : Copilote Agent IA (7 ou 12 cols) + Trésorerie & Anomalies (5 cols) */}
      <div className={`grid grid-cols-1 ${expandedChat ? '' : 'lg:grid-cols-12'} gap-6 items-start`}>
        {/* ── Copilote Agent IA (Style Claude / ChatGPT) ─────────────────── */}
        <div
          className={`${expandedChat ? 'col-span-1 h-[800px]' : 'lg:col-span-7 h-[720px]'} bg-white rounded-2xl border border-slate-200/80 shadow-sm flex flex-col overflow-hidden`}
        >
          {/* Header du Copilote */}
          <div className="px-5 py-3.5 border-b border-slate-100 space-y-3 bg-white flex-shrink-0">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowHistory((v) => !v)}
                  className={`p-1.5 rounded-lg border transition-colors ${
                    showHistory
                      ? 'bg-violet-50 border-violet-300 text-violet-700'
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
                  }`}
                  title="Historique des conversations"
                >
                  <PanelLeft className="w-3.5 h-3.5" />
                </button>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 flex-wrap">
                    <span>Agent IA de Décision</span>
                    <span className="text-[10px] font-extrabold uppercase bg-violet-50 text-violet-700 border border-violet-200 px-2.5 py-0.5 rounded-full">
                      {currentModeConfig.roleTitle}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">{currentModeConfig.subtitle}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleNewConversation}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200 text-[11px] font-bold transition-colors"
                  title="Démarrer une nouvelle discussion"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nouveau</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedChat((v) => !v)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                  title={expandedChat ? 'Réduire la vue' : 'Mode plein écran'}
                >
                  {expandedChat ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* Sélecteur des 5 Experts */}
            <div className="grid grid-cols-5 gap-1.5 bg-slate-100/80 p-1 rounded-xl border border-slate-200/60">
              {COPILOTE_MODES.map((mode) => {
                const active = copiloteMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setCopiloteMode(mode.id);
                      setChatError(null);
                    }}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                      active
                        ? 'bg-violet-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    <span className={active ? 'text-violet-100' : 'text-slate-400'}>{mode.icon}</span>
                    <span className="truncate">{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Corps avec sidebar historique optionnelle */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {showHistory && (
              <div className="w-56 border-r border-slate-200 bg-slate-50/90 flex flex-col flex-shrink-0">
                <div className="p-2.5 border-b border-slate-200/80 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  Conversations ({conversations.length})
                </div>
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {conversations.length === 0 && (
                    <div className="text-[11px] text-slate-400 text-center py-6 px-2">
                      Aucune discussion sauvegardée.
                    </div>
                  )}
                  {conversations.map((conv) => {
                    const isActive = conv.id === activeConvId;
                    return (
                      <div
                        key={conv.id}
                        onClick={() => setActiveConvId(conv.id)}
                        className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl cursor-pointer transition-all ${
                          isActive
                            ? 'bg-violet-100 text-violet-900 font-bold border border-violet-200'
                            : 'hover:bg-white text-slate-600 border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <MessageSquare className="w-3.5 h-3.5 flex-shrink-0 opacity-70" />
                          <div className="min-w-0">
                            <div className="text-[11px] truncate">{conv.title}</div>
                            <div className="text-[9px] text-slate-400">
                              {conv.messages.length} msg · {new Date(conv.updatedAt).toLocaleDateString('fr-FR')}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => handleDeleteConversation(conv.id, e)}
                          className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-rose-100 hover:text-rose-600 text-slate-400"
                          title="Supprimer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Zone de conversation */}
            <div className="flex-1 flex flex-col min-w-0">
              <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/70">
                {messages.length === 0 && (
                  <div className="space-y-4 py-1">
                    <div className="bg-white rounded-2xl p-4 border border-violet-100 shadow-sm space-y-2.5">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900">
                        <Sparkles className="w-4 h-4 text-violet-600" />
                        <span>Analyses &amp; missions rapides — Mode {currentModeConfig.label}</span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Lancez une mission prête à l’emploi, générez un rapport périodique ci-dessus, joignez un fichier ou posez librement votre question :
                      </p>
                      <div className="space-y-2 pt-1">
                        {currentModeConfig.suggestions.map((sug, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => sendQuestion(sug)}
                            className="w-full text-left px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-violet-50 border border-slate-200/80 hover:border-violet-300 text-xs font-semibold text-slate-700 hover:text-violet-800 transition-all flex items-center justify-between gap-2 group"
                          >
                            <span>{sug}</span>
                            <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-violet-600 flex-shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {messages.map((m, i) => {
                  if (m.role === 'user') {
                    return (
                      <div key={m.id} className="flex justify-end">
                        <div className="max-w-[84%] bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-2xl rounded-br-md px-4 py-2.5 shadow-sm space-y-1">
                          {m.attachmentName && (
                            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 text-[10px] font-bold">
                              <Paperclip className="w-3 h-3" />
                              <span>{m.attachmentName}</span>
                            </div>
                          )}
                          <p className="text-xs font-medium leading-relaxed whitespace-pre-wrap">{m.content}</p>
                          <div className="text-[9px] text-violet-200 text-right">{m.timestamp}</div>
                        </div>
                      </div>
                    );
                  }

                  const msgMode = COPILOTE_MODES.find((md) => md.id === m.mode) || currentModeConfig;
                  const fallbackSubtitle = `MELO COMPTA · ${msgMode.roleTitle}`;

                  return (
                    <div
                      key={m.id}
                      className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden"
                    >
                      {/* En-tête de la note / rapport */}
                      <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-lg bg-violet-100 text-violet-700 flex items-center justify-center flex-shrink-0">
                            {msgMode.icon}
                          </span>
                          <span className="text-[11px] font-extrabold text-[#1E1060] truncate">
                            {m.reportMeta?.title || msgMode.roleTitle}
                          </span>
                          {m.reportMeta?.periodLabel && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 whitespace-nowrap">
                              {m.reportMeta.periodLabel}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 font-mono">· {m.timestamp}</span>
                        </div>
                      </div>

                      {/* Contenu Markdown + KPIs + Graphiques */}
                      <div className="p-4 sm:p-5">
                        <MarkdownMessage content={m.content} theme="light" />
                      </div>

                      {/* Barre d'exports multi-formats */}
                      <div className="px-4 py-2 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={exportingPdfId === m.id}
                            onClick={() => handleDownloadPdf(m, fallbackSubtitle)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10px] font-extrabold text-rose-700 transition-colors disabled:opacity-60"
                            title="Télécharger en PDF A4 cabinet"
                          >
                            {exportingPdfId === m.id ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <FileDown className="w-3 h-3" />
                            )}
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => exportAiReportWord(getExportParams(m, fallbackSubtitle))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[10px] font-extrabold text-blue-700 transition-colors"
                            title="Télécharger en Word (.doc)"
                          >
                            <FileText className="w-3 h-3" />
                            <span>Word</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => exportAiReportExcel(getExportParams(m, fallbackSubtitle))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-extrabold text-emerald-700 transition-colors"
                            title="Télécharger les tableaux en Excel (.xls)"
                          >
                            <FileSpreadsheet className="w-3 h-3" />
                            <span>Excel</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => exportAiReportMarkdown(getExportParams(m, fallbackSubtitle))}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600 transition-colors"
                            title="Télécharger en Markdown (.md)"
                          >
                            <span>MD</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => printAiReport(getExportParams(m, fallbackSubtitle))}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-violet-50 border border-slate-200 text-[10px] font-bold text-slate-600 hover:text-violet-700 transition-colors"
                            title="Imprimer au format A4 cabinet"
                          >
                            <Printer className="w-3 h-3" />
                            <span>Imprimer</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyMessage(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600 transition-colors"
                          >
                            {copiedId === m.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-700">Copié</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copier</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={chatLoading}
                            onClick={() => handleRegenerate(i)}
                            className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-violet-700 transition-colors disabled:opacity-40"
                            title="Régénérer"
                          >
                            <RefreshCw className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {chatLoading && (
                  <div className="bg-white rounded-2xl border border-violet-200 p-4 shadow-sm flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center flex-shrink-0">
                      <Loader2 className="w-4 h-4 animate-spin" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-slate-800">{loadingLabel}</div>
                      <div className="text-[10px] text-slate-400">
                        Consolidation du Bilan, Compte de Résultat, Journaux, Trésorerie, TVA et Tiers
                      </div>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {chatError && (
                <div className="mx-4 my-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>{chatError}</span>
                  </div>
                  <button type="button" onClick={() => setChatError(null)}>
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Zone de saisie avec pièce jointe */}
              <form onSubmit={handleAskQuestion} className="p-3.5 bg-white border-t border-slate-100 space-y-2 flex-shrink-0">
                {attachment && (
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-violet-50 border border-violet-200 text-[11px] font-semibold text-violet-800">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Paperclip className="w-3.5 h-3.5 flex-shrink-0" />
                      <span className="truncate">{attachment.name}</span>
                    </div>
                    <button type="button" onClick={() => setAttachment(null)} className="text-violet-500 hover:text-rose-600">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="flex items-end gap-2">
                  <input
                    ref={chatAttachRef}
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleChatFileAttach(file);
                    }}
                  />
                  <button
                    type="button"
                    disabled={chatLoading}
                    onClick={() => chatAttachRef.current?.click()}
                    className="p-2.5 rounded-xl bg-slate-100 hover:bg-violet-50 text-slate-600 hover:text-violet-700 border border-slate-200 transition-colors flex-shrink-0"
                    title="Joindre un fichier PDF ou image à analyser"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>
                  <textarea
                    rows={1}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={currentModeConfig.placeholder}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 transition-all resize-none max-h-28 leading-relaxed"
                  />
                  <button
                    type="submit"
                    disabled={chatLoading || (!question.trim() && !attachment)}
                    className="px-4 py-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-xl font-bold text-xs inline-flex items-center gap-1.5 shadow-sm transition-colors flex-shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Envoyer</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* ── Panneau Droit : Trésorerie + Anomalies ──────────────────────── */}
        {!expandedChat && (
          <div className="lg:col-span-5 space-y-6">
            {/* Prévision de Trésorerie */}
            <div className="bg-white rounded-2xl p-5 space-y-4 border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  Prévision de Trésorerie (30 / 60 / 90 j)
                </h3>
              </div>
              {forecastError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3">{forecastError}</div>
              )}
              {!forecast && !forecastError && <div className="text-xs text-slate-400 italic">Chargement...</div>}
              {forecast && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200/70 text-xs">
                    <span className="text-slate-500 font-semibold">Solde de trésorerie actuel</span>
                    <span className="text-slate-900 font-black font-mono tabular-nums">{formatMoney(forecast.soldeActuel)}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 font-mono text-[11px]">
                    {[
                      { label: 'Horizon 30j', h: forecast.horizon30 },
                      { label: 'Horizon 60j', h: forecast.horizon60 },
                      { label: 'Horizon 90j', h: forecast.horizon90 },
                    ].map((x) => (
                      <div key={x.label} className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 space-y-1.5">
                        <div className="text-[10px] font-sans font-extrabold uppercase text-slate-500">{x.label}</div>
                        <div className="text-emerald-700 font-bold tabular-nums">+{formatMoney(x.h.entrees)}</div>
                        <div className="text-rose-600 font-bold tabular-nums">-{formatMoney(x.h.sorties)}</div>
                        <div className="text-slate-900 font-black border-t border-slate-200 pt-1.5 tabular-nums">
                          {formatMoney(x.h.soldeProjete)}
                        </div>
                      </div>
                    ))}
                  </div>
                  {forecast.analyseIA && (
                    <div className="bg-violet-50/70 border border-violet-200/70 rounded-xl p-3.5">
                      <MarkdownMessage content={forecast.analyseIA} theme="light" />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Détection d'Anomalies */}
            <div className="bg-white rounded-2xl p-5 space-y-4 border border-slate-200/80 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  Détection d'Anomalies
                </h3>
                <button
                  type="button"
                  onClick={handleAnalyzeAnomalies}
                  disabled={anomalyLoading}
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-colors"
                >
                  {anomalyLoading ? 'Analyse…' : 'Lancer le scan'}
                </button>
              </div>
              {anomalyError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3">{anomalyError}</div>
              )}
              {!anomalyReport && !anomalyError && !anomalyLoading && (
                <p className="text-xs text-slate-400">
                  Lancez un contrôle automatique des doublons de factures, dépassements de crédit client et écarts budgétaires &gt; 20 %.
                </p>
              )}
              {anomalyReport && anomalyReport.anomalies.length === 0 && (
                <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3">
                  Aucune anomalie détectée sur vos factures, limites de crédit et budgets.
                </div>
              )}
              {anomalyReport && anomalyReport.anomalies.length > 0 && (
                <div className="space-y-2.5">
                  {anomalyReport.anomalies.map((a, i) => (
                    <div
                      key={i}
                      className={`text-xs rounded-xl p-3 border font-medium ${
                        a.severity === 'HIGH'
                          ? 'bg-rose-50 border-rose-200 text-rose-800'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      {a.message}
                    </div>
                  ))}
                  {anomalyReport.analyseIA && (
                    <div className="bg-violet-50/70 border border-violet-200/70 rounded-xl p-3.5">
                      <MarkdownMessage content={anomalyReport.analyseIA} theme="light" />
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Scanner une Facture (OCR IA) */}
      <div className="bg-white rounded-2xl p-6 space-y-4 border border-slate-200/80 shadow-sm">
        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
          <ScanLine className="w-4 h-4 text-violet-600" /> Scanner une Facture (OCR IA)
        </h3>
        <p className="text-xs text-slate-500">
          Importez une image ou un PDF de facture fournisseur : l'IA en extrait automatiquement les montants et lignes. Rien n'est enregistré sans votre validation.
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,image/jpeg,image/png,image/webp"
          disabled={ocrLoading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleScanInvoice(file);
          }}
          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700"
        />
        {ocrLoading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-600" /> Extraction OCR en cours…
          </div>
        )}
        {ocrError && <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3">{ocrError}</div>}
        {ocrDraft && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 text-xs font-mono">
            <div className="flex justify-between"><span className="text-slate-500">Fournisseur</span><span className="text-slate-900 font-bold">{ocrDraft.supplierName || '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Date facture</span><span className="text-slate-800">{ocrDraft.invoiceDate || '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Échéance</span><span className="text-slate-800">{ocrDraft.dueDate || '—'}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Total HT</span><span className="text-slate-800">{formatMoney(ocrDraft.subtotalHT)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">TVA</span><span className="text-emerald-700 font-bold">{formatMoney(ocrDraft.totalTVA)}</span></div>
            <div className="flex justify-between font-black border-t border-slate-200 pt-2"><span className="text-slate-700">Total TTC</span><span className="text-violet-700">{formatMoney(ocrDraft.totalTTC)}</span></div>
            {ocrDraft.lineItems?.length > 0 && (
              <div className="pt-2 space-y-1 border-t border-slate-200/70">
                <div className="text-slate-400 uppercase text-[10px] font-sans font-bold tracking-wider">Lignes détectées</div>
                {ocrDraft.lineItems.map((item, i) => (
                  <div key={i} className="flex justify-between text-slate-700">
                    <span>{item.description} (×{item.quantity})</span>
                    <span>{formatMoney(item.unitPrice)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
