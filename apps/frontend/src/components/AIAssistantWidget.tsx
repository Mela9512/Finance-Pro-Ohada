import React, { useEffect, useRef, useState } from 'react';
import {
  Bot, X, Send, Loader2, Sparkles, Maximize2, Minimize2, Paperclip,
  FileText, FileSpreadsheet, FileDown, Printer, Copy, Check, RefreshCw,
  Plus, MessageSquare, Trash2, PanelLeft, CalendarRange, ArrowUpRight,
} from 'lucide-react';
import { api, ApiError, ChatAttachmentPayload, ReportPeriodType } from '../services/api';
import { MarkdownMessage } from './MarkdownMessage';
import {
  exportAiReportExcel,
  exportAiReportMarkdown,
  exportAiReportPdf,
  exportAiReportWord,
  extractReportTitle,
  printAiReport,
} from '../utils/exportAiReport';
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
} from '../utils/aiConversations';

interface AIAssistantWidgetProps {
  currentScreen: string;
}

const QUICK_PROMPTS = [
  {
    label: 'Diagnostic santé financière',
    prompt: 'Fais-moi un diagnostic complet de la santé financière de mon entreprise avec KPIs, graphique et plan d’action.',
  },
  {
    label: 'Audit des anomalies',
    prompt: 'Audite ma balance générale et mes comptes de trésorerie, classe les anomalies par gravité et donne les écritures correctives.',
  },
  {
    label: 'Rédiger une relance client',
    prompt: 'Rédige une lettre professionnelle de relance client pour mes créances échues à partir de mes données réelles.',
  },
  {
    label: 'Calcul TVA & conformité',
    prompt: 'Analyse ma position TVA (collectée vs déductible), le solde net et les points de vigilance fiscale SYSCOHADA.',
  },
];

export const AIAssistantWidget: React.FC<AIAssistantWidgetProps> = ({ currentScreen }) => {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);

  const [conversations, setConversations] = useState<AiConversation[]>(() => loadConversations());
  const [activeConvId, setActiveConvId] = useState<string>(() => {
    const existing = loadConversations();
    return existing[0]?.id || createConversationId();
  });

  const [question, setQuestion] = useState('');
  const [attachment, setAttachment] = useState<ChatAttachmentPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('Réflexion et analyse en cours…');
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeConv = conversations.find((c) => c.id === activeConvId);
  const messages: AiChatMessage[] = activeConv?.messages || [];

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, loading, activeConvId]);

  const upsertActiveConversation = (updater: (prev: AiChatMessage[]) => AiChatMessage[], titleSeed?: string) => {
    setConversations((prevConvs) => {
      const idx = prevConvs.findIndex((c) => c.id === activeConvId);
      const nowIso = new Date().toISOString();
      if (idx === -1) {
        const nextMessages = updater([]);
        const newConv: AiConversation = {
          id: activeConvId,
          title: deriveConversationTitle(titleSeed || nextMessages[0]?.content || 'Nouvelle discussion'),
          updatedAt: nowIso,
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
        messages: nextMessages,
      };
      const others = prevConvs.filter((c) => c.id !== activeConvId);
      return [updated, ...others];
    });
  };

  const handleNewConversation = () => {
    const newId = createConversationId();
    setActiveConvId(newId);
    setError(null);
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

  const handleFileAttach = async (file: File) => {
    if (file.size > 10 * 1024 * 1024) {
      setError('Le fichier joint ne doit pas dépasser 10 Mo.');
      return;
    }
    try {
      const base64 = await fileToBase64(file);
      setAttachment({
        name: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64,
      });
      setError(null);
    } catch {
      setError('Impossible de lire le fichier sélectionné.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const sendMessage = async (rawPrompt: string, customAttachment?: ChatAttachmentPayload | null) => {
    const q = rawPrompt.trim();
    const fileToSend = customAttachment !== undefined ? customAttachment : attachment;
    if ((!q && !fileToSend) || loading) return;

    const effectiveQuestion = q || `Analyse en détail le document joint « ${fileToSend?.name} » et extrais les points clés.`;
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    const historyPayload = messages.slice(-10).map((m) => ({ role: m.role, content: m.content }));

    const userMsg: AiChatMessage = {
      id: createMessageId(),
      role: 'user',
      content: effectiveQuestion,
      timestamp: nowTime,
      attachmentName: fileToSend?.name,
    };

    upsertActiveConversation((prev) => [...prev, userMsg], effectiveQuestion);
    setQuestion('');
    setAttachment(null);
    setError(null);
    setLoading(true);
    setLoadingLabel(
      fileToSend
        ? `Analyse du document « ${fileToSend.name} » et croisement avec vos données…`
        : 'Analyse des données réelles et rédaction de la réponse…',
    );

    try {
      const { answer } = await api.aiChat(effectiveQuestion, currentScreen, historyPayload, fileToSend || undefined);
      const replyTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const assistantMsg: AiChatMessage = {
        id: createMessageId(),
        role: 'assistant',
        content: answer,
        timestamp: replyTime,
        reportMeta: {
          title: extractReportTitle(answer, effectiveQuestion.slice(0, 80)),
          subtitle: 'Agent IA Financier MELO COMPTA — SYSCOHADA Révisé',
        },
      };
      upsertActiveConversation((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de l'appel à l'assistant IA");
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePeriodicReport = async (periodType: ReportPeriodType) => {
    if (loading) return;
    const option = PERIOD_REPORT_OPTIONS.find((o) => o.id === periodType);
    const label = option?.fullLabel || periodType;
    const nowTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

    const userMsg: AiChatMessage = {
      id: createMessageId(),
      role: 'user',
      content: `Génère le rapport financier ${label.toLowerCase()} complet (format cabinet d’expertise avec KPIs, tableaux et graphiques).`,
      timestamp: nowTime,
    };

    upsertActiveConversation((prev) => [...prev, userMsg], `Rapport ${label}`);
    setError(null);
    setLoading(true);
    setLoadingLabel(`Préparation du rapport ${label.toLowerCase()} (format cabinet d'expertise)…`);

    try {
      const report = await api.aiGeneratePeriodicReport({ periodType });
      const replyTime = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
      const assistantMsg: AiChatMessage = {
        id: createMessageId(),
        role: 'assistant',
        content: report.markdown,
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
      setError(err instanceof ApiError ? err.message : `Erreur lors de la génération du rapport ${label.toLowerCase()}`);
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async (assistantIndex: number) => {
    if (loading) return;
    const msg = messages[assistantIndex];
    if (msg?.reportMeta?.periodType) {
      await handleGeneratePeriodicReport(msg.reportMeta.periodType);
      return;
    }
    // Find nearest preceding user message
    for (let j = assistantIndex - 1; j >= 0; j--) {
      if (messages[j].role === 'user') {
        await sendMessage(messages[j].content, null);
        return;
      }
    }
  };

  const handleCopy = async (msg: AiChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const getExportParams = (msg: AiChatMessage) => ({
    title: msg.reportMeta?.title || extractReportTitle(msg.content, "Rapport d'Analyse IA"),
    subtitle: msg.reportMeta?.subtitle || 'MELO COMPTA — Agent IA & Expertise SYSCOHADA Révisé',
    periodLabel: msg.reportMeta?.periodLabel || `Édité le ${new Date().toLocaleDateString('fr-FR')}`,
    companyName: msg.reportMeta?.companyName,
    contentMarkdown: msg.content,
  });

  const handleDownloadPdf = async (msg: AiChatMessage) => {
    setExportingPdfId(msg.id);
    setError(null);
    try {
      await exportAiReportPdf(getExportParams(msg));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Erreur lors de l'export PDF du rapport");
    } finally {
      setExportingPdfId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendMessage(question);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(question);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-40 flex items-center gap-2.5 px-4 py-3 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white rounded-full shadow-xl shadow-indigo-900/35 transition-all group"
        title="Ouvrir votre Agent IA SYSCOHADA"
      >
        <Bot className="w-5 h-5 group-hover:scale-110 transition-transform" />
        <span className="text-xs font-extrabold hidden sm:inline">Agent IA Expert</span>
      </button>
    );
  }

  return (
    <div
      className={`fixed z-50 bg-white border border-slate-200/90 shadow-2xl flex flex-col overflow-hidden transition-all duration-200 ${
        expanded
          ? 'inset-4 sm:inset-6 rounded-2xl'
          : 'bottom-5 right-5 w-[500px] max-w-[calc(100vw-1.5rem)] h-[660px] max-h-[calc(100vh-3.5rem)] rounded-2xl'
      }`}
    >
      {/* En-tête Executive */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#1E1060] via-violet-700 to-indigo-600 text-white flex-shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setShowSidebar((v) => !v)}
            className={`p-1.5 rounded-lg transition-colors ${showSidebar ? 'bg-white/25' : 'bg-white/10 hover:bg-white/20'}`}
            title="Historique des conversations"
          >
            <PanelLeft className="w-3.5 h-3.5" />
          </button>
          <div className="w-7 h-7 rounded-lg bg-white/15 flex items-center justify-center flex-shrink-0">
            <Bot className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold tracking-tight truncate flex items-center gap-1.5">
              <span>Agent IA Financier &amp; Expert</span>
              <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/30">
                En direct
              </span>
            </div>
            <div className="text-[10px] text-violet-200 truncate">
              Contexte : {currentScreen} · Rapports, Audit, Conseil &amp; Exports
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={handleNewConversation}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-bold transition-colors"
            title="Nouvelle discussion"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Nouveau</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setExpanded((v) => {
                const next = !v;
                if (next) setShowSidebar(true);
                return next;
              });
            }}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
            title={expanded ? 'Mode compact' : 'Mode plein écran (Studio)'}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-500/80 text-white transition-colors"
            title="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Barre 1-clic Rapports Périodiques (Cabinet d'Expertise) */}
      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200/80 flex items-center gap-1.5 overflow-x-auto flex-shrink-0">
        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wide text-violet-700 whitespace-nowrap mr-1">
          <CalendarRange className="w-3 h-3" />
          Rapports :
        </span>
        {PERIOD_REPORT_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            disabled={loading}
            onClick={() => handleGeneratePeriodicReport(opt.id)}
            className="px-2.5 py-1 rounded-lg bg-white hover:bg-violet-600 hover:text-white border border-slate-200 hover:border-violet-600 text-[10px] font-bold text-slate-700 whitespace-nowrap transition-all disabled:opacity-50 shadow-xs"
            title={`Générer le rapport ${opt.fullLabel.toLowerCase()} (${opt.desc})`}
          >
            {opt.shortLabel}
          </button>
        ))}
      </div>

      {/* Corps : Sidebar conversations + Zone de discussion */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {showSidebar && (
          <div className="w-56 sm:w-64 border-r border-slate-200 bg-slate-50/90 flex flex-col flex-shrink-0">
            <div className="p-2.5 border-b border-slate-200/80">
              <button
                type="button"
                onClick={handleNewConversation}
                className="w-full py-2 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Nouvelle conversation
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {conversations.length === 0 && (
                <div className="text-[11px] text-slate-400 text-center py-6 px-2">
                  Votre historique de discussions apparaîtra ici.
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
                        ? 'bg-violet-100/90 text-violet-900 font-bold border border-violet-200'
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
                      className="opacity-0 group-hover:opacity-100 p-1 rounded-md hover:bg-rose-100 hover:text-rose-600 text-slate-400 transition-all"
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

        {/* Zone principale de messages */}
        <div className="flex-1 flex flex-col min-w-0 bg-slate-50/50">
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 && (
              <div className="max-w-2xl mx-auto space-y-3.5 pt-2">
                <div className="bg-white border border-slate-200/90 rounded-2xl p-4 shadow-sm space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                      <Sparkles className="w-4 h-4" />
                    </span>
                    <div>
                      <h4 className="text-xs font-extrabold text-slate-900">
                        Votre Agent IA Financier &amp; Expert-Comptable
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Posez n’importe quelle question, joignez un PDF/image, ou lancez un rapport périodique exportable en PDF, Word et Excel.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {QUICK_PROMPTS.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendMessage(item.prompt)}
                      className="text-left p-3 rounded-xl bg-white hover:bg-violet-50/70 border border-slate-200/90 hover:border-violet-300 transition-all group shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold text-slate-800 group-hover:text-violet-800">
                        <span>{item.label}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-violet-600 flex-shrink-0" />
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 line-clamp-2">{item.prompt}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) =>
              m.role === 'user' ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-2xl rounded-br-md px-4 py-2.5 shadow-sm space-y-1">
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
              ) : (
                <div key={m.id} className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden">
                  {/* En-tête de la réponse / rapport */}
                  <div className="px-3.5 py-2 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded-md bg-violet-100 text-violet-700 flex items-center justify-center flex-shrink-0">
                        <Bot className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-[11px] font-extrabold text-[#1E1060] truncate">
                        {m.reportMeta?.title || 'Agent IA SYSCOHADA'}
                      </span>
                      {m.reportMeta?.periodLabel && (
                        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-violet-100 text-violet-700 whitespace-nowrap">
                          {m.reportMeta.periodLabel}
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 font-mono">· {m.timestamp}</span>
                    </div>
                  </div>

                  {/* Contenu riche Markdown + KPIs + Graphiques */}
                  <div className="p-4">
                    <MarkdownMessage content={m.content} theme="light" />
                  </div>

                  {/* Barre d'actions multi-formats (PDF, Word, Excel, MD, Imprimer, Copier, Régénérer) */}
                  <div className="px-3.5 py-2 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1 flex-wrap">
                      <button
                        type="button"
                        disabled={exportingPdfId === m.id}
                        onClick={() => handleDownloadPdf(m)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10px] font-extrabold text-rose-700 transition-colors disabled:opacity-60"
                        title="Télécharger en PDF professionnel (A4 cabinet)"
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
                        onClick={() => exportAiReportWord(getExportParams(m))}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[10px] font-extrabold text-blue-700 transition-colors"
                        title="Télécharger en document Word (.doc)"
                      >
                        <FileText className="w-3 h-3" />
                        <span>Word</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => exportAiReportExcel(getExportParams(m))}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-extrabold text-emerald-700 transition-colors"
                        title="Télécharger les tableaux en Excel (.xls)"
                      >
                        <FileSpreadsheet className="w-3 h-3" />
                        <span>Excel</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => exportAiReportMarkdown(getExportParams(m))}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600 transition-colors"
                        title="Télécharger en Markdown (.md)"
                      >
                        <span>MD</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => printAiReport(getExportParams(m))}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-violet-50 border border-slate-200 text-[10px] font-bold text-slate-600 hover:text-violet-700 transition-colors"
                        title="Imprimer (A4)"
                      >
                        <Printer className="w-3 h-3" />
                        <span className="hidden sm:inline">Imprimer</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopy(m)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600 transition-colors"
                        title="Copier le texte"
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
                        disabled={loading}
                        onClick={() => handleRegenerate(idx)}
                        className="p-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-violet-700 transition-colors disabled:opacity-40"
                        title="Régénérer la réponse"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ),
            )}

            {loading && (
              <div className="bg-white border border-violet-200/80 rounded-2xl p-3.5 shadow-sm flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center flex-shrink-0">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-800 truncate">{loadingLabel}</div>
                  <div className="text-[10px] text-slate-400">
                    Bilan, Compte de Résultat, Journaux, Trésorerie, TVA &amp; Tiers synchronisés
                  </div>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {error && (
            <div className="mx-3.5 mb-2 bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-semibold rounded-xl px-3 py-2 flex items-center justify-between gap-2">
              <span>{error}</span>
              <button type="button" onClick={() => setError(null)} className="text-rose-500 hover:text-rose-700">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Zone de saisie Claude / ChatGPT avec pièce jointe */}
          <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-slate-200/80 space-y-2 flex-shrink-0">
            {attachment && (
              <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-violet-50 border border-violet-200 text-[11px] font-semibold text-violet-800">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Paperclip className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{attachment.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="text-violet-500 hover:text-rose-600"
                  title="Retirer le fichier"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileAttach(file);
                }}
              />
              <button
                type="button"
                disabled={loading}
                onClick={() => fileInputRef.current?.click()}
                className="p-2.5 rounded-xl bg-slate-100 hover:bg-violet-50 text-slate-600 hover:text-violet-700 border border-slate-200 transition-colors flex-shrink-0"
                title="Joindre un PDF ou une image à analyser"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <textarea
                ref={textareaRef}
                rows={1}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Demandez tout : rapport, analyse, audit, écriture OHADA, email, Excel… (Entrée pour envoyer)"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-violet-500/20 focus:border-violet-400 resize-none max-h-28 leading-relaxed"
              />
              <button
                type="submit"
                disabled={loading || (!question.trim() && !attachment)}
                className="p-2.5 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white rounded-xl shadow-sm transition-colors flex-shrink-0"
                title="Envoyer"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
