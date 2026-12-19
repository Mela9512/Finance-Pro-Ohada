import { ReportPeriodType } from '../services/api';

export interface AiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  mode?: string;
  attachmentName?: string;
  reportMeta?: {
    title: string;
    subtitle?: string;
    periodType?: ReportPeriodType;
    periodLabel?: string;
    companyName?: string;
  };
}

export interface AiConversation {
  id: string;
  title: string;
  updatedAt: string;
  mode?: string;
  messages: AiChatMessage[];
}

const STORAGE_KEY = 'melo_ai_agent_conversations_v1';
const MAX_CONVERSATIONS = 25;

export function createConversationId(): string {
  return `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createMessageId(): string {
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadConversations(): AiConversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveConversations(conversations: AiConversation[]): void {
  try {
    const trimmed = conversations.slice(0, MAX_CONVERSATIONS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore quota errors
  }
}

export function deriveConversationTitle(firstPrompt: string): string {
  const clean = (firstPrompt || 'Nouvelle discussion').replace(/\s+/g, ' ').trim();
  return clean.length > 48 ? `${clean.slice(0, 47)}…` : clean;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.substring(result.indexOf(',') + 1));
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const PERIOD_REPORT_OPTIONS: Array<{
  id: ReportPeriodType;
  shortLabel: string;
  fullLabel: string;
  desc: string;
}> = [
  { id: 'JOURNALIER', shortLabel: 'Jour', fullLabel: 'Journalier', desc: 'Activité & caisse du jour' },
  { id: 'HEBDOMADAIRE', shortLabel: 'Semaine', fullLabel: 'Hebdomadaire', desc: 'Synthèse de la semaine' },
  { id: 'MENSUEL', shortLabel: 'Mois', fullLabel: 'Mensuel', desc: 'Clôture & gestion du mois' },
  { id: 'TRIMESTRIEL', shortLabel: 'Trimestre', fullLabel: 'Trimestriel', desc: 'Revue financière du trimestre' },
  { id: 'SEMESTRIEL', shortLabel: 'Semestre', fullLabel: 'Semestriel', desc: 'Bilan intermédiaire 6 mois' },
  { id: 'ANNUEL', shortLabel: 'Année', fullLabel: 'Annuel', desc: 'Rapport complet de l’exercice' },
];

