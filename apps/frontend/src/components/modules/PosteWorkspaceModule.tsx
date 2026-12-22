import React, { useEffect, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, AlertTriangle, CheckCircle2, Sparkles,
  LayoutDashboard, BookOpenCheck, Landmark, FileClock, ShieldCheck,
  TrendingUp, Wallet, FileSpreadsheet, Users, Truck, FolderOpen,
  Scale, Building2, Calendar, BarChart3, Bot, RefreshCw, Loader2,
  Package, Users2, Target, Settings, Briefcase, ShoppingCart, Pencil, Check, Clock, RotateCcw,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ModuleId } from '../Sidebar';
import {
  WORK_POSTES,
  WorkPosteId,
  WorkPosteTasksMap,
  PosteHoldersMap,
  getNameInitials,
  getWorkPosteConfig,
} from '../../utils/workPostes';

interface PosteWorkspaceModuleProps {
  activePoste: WorkPosteId;
  activeYear: string;
  posteTasks: WorkPosteTasksMap;
  posteHolders: PosteHoldersMap;
  onUpdatePosteHolder: (poste: WorkPosteId, name: string) => void;
  onSelectPoste: (poste: WorkPosteId) => void;
  onNavigate: (module: ModuleId, subTab?: any) => void;
}

interface WorkspaceStats {
  ca: number;
  resultatNet: number;
  margePct: number;
  totalTreso: number;
  banqueSolde: number;
  caisseSolde: number;
  entriesCountYear: number;
  entriesCountAll: number;
  activeAccountsCount: number;
  balanceBalanced: boolean;
  balanceGap: number;
  draftInvoicesCount: number;
  validatedSalesTotal: number;
  clientsCount: number;
  pendingOrdersCount: number;
  overdueSalesTotal: number;
  overdueSalesCount: number;
  overduePurchasesTotal: number;
  overduePurchasesCount: number;
  gedCount: number;
  tvaCollectee: number;
  tvaDeductible: number;
  tvaNette: number;
  airTotal: number;
  anomaliesCount: number;
  stockValue: number;
  outOfStockCount: number;
  activeImmosCount: number;
  activeEmployeesCount: number;
  payrollGrossMonth: number;
  payrollNetMonth: number;
  draftBulletinsCount: number;
  budgetTotal: number;
  budgetRealized: number;
  overBudgetCount: number;
  businessPlansCount: number;
  usersCount: number;
  recentOps: Array<{
    id: string;
    date: string;
    ref: string;
    label: string;
    amount: number;
    status: string;
    module: ModuleId;
    subTab?: any;
  }>;
}

interface KpiCardItem {
  label: string;
  value: string;
  sub: string;
  accent: string;
  module: ModuleId;
  subTab?: any;
}

interface QuickAction {
  title: string;
  desc: string;
  icon: React.ReactNode;
  module: ModuleId;
  subTab?: any;
  tone: string;
}

const POSTE_THEME: Record<
  WorkPosteId,
  {
    gradient: string;
    heroTitle: string;
    primaryCta: { label: string; module: ModuleId; subTab?: any };
    actions: QuickAction[];
  }
> = {
  dirigeant: {
    gradient: 'from-[#1E1060] via-indigo-800 to-blue-700',
    heroTitle: 'Ma Journée — Espace Dirigeant',
    primaryCta: { label: 'Générer un rapport IA', module: 'ai' },
    actions: [
      { title: 'Tableau de bord KPIs', desc: 'CA, marges & tendances globales', icon: <LayoutDashboard className="w-4 h-4" />, module: 'dashboard', tone: 'bg-indigo-50 text-indigo-700' },
      { title: 'Analyse financière & SIG', desc: 'EBE, BFR, FDR & ratios clés', icon: <BarChart3 className="w-4 h-4" />, module: 'financial-analysis', tone: 'bg-violet-50 text-violet-700' },
      { title: 'Prévision Trésorerie', desc: 'Projection cash-flow 30/60/90j', icon: <TrendingUp className="w-4 h-4" />, module: 'treasury', subTab: 9, tone: 'bg-emerald-50 text-emerald-700' },
      { title: 'Budgets & Écarts', desc: 'Suivi budgétaire de l’exercice', icon: <Target className="w-4 h-4" />, module: 'budget', tone: 'bg-amber-50 text-amber-700' },
      { title: 'États financiers OHADA', desc: 'Bilan, Compte de Résultat & TFT', icon: <FileSpreadsheet className="w-4 h-4" />, module: 'reports', subTab: 2, tone: 'bg-blue-50 text-blue-700' },
      { title: 'Agent IA Financier', desc: 'Rapports PDF, Word & Excel', icon: <Bot className="w-4 h-4" />, module: 'ai', tone: 'bg-purple-50 text-purple-700' },
    ],
  },
  comptable: {
    gradient: 'from-[#1E1060] via-blue-800 to-indigo-700',
    heroTitle: 'Ma Journée — Poste Comptable SYSCOHADA',
    primaryCta: { label: 'Saisir une écriture', module: 'accounting', subTab: 'saisie' },
    actions: [
      { title: 'Journaux auxiliaires', desc: 'Ventes, Achats, Banque, Caisse, OD', icon: <BookOpenCheck className="w-4 h-4" />, module: 'accounting', subTab: 'journaux', tone: 'bg-blue-50 text-blue-700' },
      { title: 'Saisie & IA SYSCOHADA', desc: 'Nouvelle écriture ou scan OCR', icon: <Sparkles className="w-4 h-4" />, module: 'accounting', subTab: 'saisie', tone: 'bg-violet-50 text-violet-700' },
      { title: 'Balance & Grand Livre', desc: 'Contrôle des soldes classes 1 à 9', icon: <Scale className="w-4 h-4" />, module: 'accounting', subTab: 'balance', tone: 'bg-indigo-50 text-indigo-700' },
      { title: 'Plan comptable complet', desc: 'Référentiel SYSCOHADA Révisé', icon: <FileSpreadsheet className="w-4 h-4" />, module: 'accounting', subTab: 'plan', tone: 'bg-emerald-50 text-emerald-700' },
      { title: 'Facturation & Validation', desc: 'Valider les brouillons en comptabilité', icon: <FileClock className="w-4 h-4" />, module: 'invoicing', tone: 'bg-amber-50 text-amber-700' },
      { title: 'GED & Pièces justificatives', desc: 'Consulter & classer les justificatifs', icon: <FolderOpen className="w-4 h-4" />, module: 'documents', tone: 'bg-rose-50 text-rose-700' },
    ],
  },
  tresorier: {
    gradient: 'from-emerald-900 via-teal-800 to-cyan-700',
    heroTitle: 'Ma Journée — Cockpit Trésorier',
    primaryCta: { label: 'Ouvrir Banques & Caisses', module: 'treasury', subTab: 2 },
    actions: [
      { title: 'Banques & Caisses', desc: 'Positions temps réel & Mobile Money', icon: <Landmark className="w-4 h-4" />, module: 'treasury', subTab: 2, tone: 'bg-emerald-50 text-emerald-700' },
      { title: 'Rapprochement bancaire', desc: 'Import relevé CSV & pointage', icon: <RefreshCw className="w-4 h-4" />, module: 'treasury', subTab: 8, tone: 'bg-teal-50 text-teal-700' },
      { title: 'Prévisions 30/60/90j', desc: 'Cash-flow et tension de trésorerie', icon: <TrendingUp className="w-4 h-4" />, module: 'treasury', subTab: 9, tone: 'bg-blue-50 text-blue-700' },
      { title: 'Recouvrement Clients', desc: 'Créances échues et relances', icon: <Users className="w-4 h-4" />, module: 'clients', tone: 'bg-amber-50 text-amber-700' },
      { title: 'Échéancier Fournisseurs', desc: 'Dettes à régler & priorités', icon: <Truck className="w-4 h-4" />, module: 'suppliers', tone: 'bg-rose-50 text-rose-700' },
      { title: 'Journal de Caisse & Banque', desc: 'Contrôle des écritures 521 / 571', icon: <Wallet className="w-4 h-4" />, module: 'accounting', subTab: 'journaux', tone: 'bg-indigo-50 text-indigo-700' },
    ],
  },
  fiscaliste: {
    gradient: 'from-amber-900 via-orange-800 to-amber-700',
    heroTitle: 'Ma Journée — Espace Fiscaliste OHADA',
    primaryCta: { label: 'Déclarations TVA & AIR', module: 'fiscalite', subTab: 1 },
    actions: [
      { title: 'Déclaration TVA mensuelle', desc: 'TVA collectée 443 vs récupérable 445', icon: <FileClock className="w-4 h-4" />, module: 'fiscalite', subTab: 1, tone: 'bg-amber-50 text-amber-700' },
      { title: 'Contrôle TVA détaillée', desc: 'Vérification des bases taxables', icon: <FileSpreadsheet className="w-4 h-4" />, module: 'fiscalite', subTab: 3, tone: 'bg-orange-50 text-orange-700' },
      { title: 'Calendrier fiscal OHADA', desc: 'Échéances TVA, AIR, IS/IMF & DSF', icon: <Calendar className="w-4 h-4" />, module: 'fiscalite', subTab: 10, tone: 'bg-rose-50 text-rose-700' },
      { title: 'États financiers & Liasse', desc: 'Préparation DSF annuelle', icon: <BarChart3 className="w-4 h-4" />, module: 'reports', subTab: 2, tone: 'bg-indigo-50 text-indigo-700' },
      { title: 'Copilote Fiscal IA', desc: 'Audit de conformité & risques fiscaux', icon: <Bot className="w-4 h-4" />, module: 'ai', tone: 'bg-violet-50 text-violet-700' },
      { title: 'Fiche légale (RCCM / NIF)', desc: 'Identifiants & régime fiscal', icon: <Building2 className="w-4 h-4" />, module: 'admin', tone: 'bg-slate-100 text-slate-700' },
    ],
  },
  cabinet: {
    gradient: 'from-[#1E1060] via-violet-800 to-purple-700',
    heroTitle: 'Ma Journée — Portail Cabinet (Externe)',
    primaryCta: { label: 'Contrôles & Piste d’Audit', module: 'audit' },
    actions: [
      { title: 'Piste d’audit complète', desc: 'Traçabilité des écritures et actions', icon: <ShieldCheck className="w-4 h-4" />, module: 'audit', tone: 'bg-violet-50 text-violet-700' },
      { title: 'Contrôles & Anomalies', desc: 'Révision comptable automatisée', icon: <AlertTriangle className="w-4 h-4" />, module: 'accounting', subTab: 'controles', tone: 'bg-rose-50 text-rose-700' },
      { title: 'Balance & Grand Livre', desc: 'Revue analytique des comptes', icon: <Scale className="w-4 h-4" />, module: 'accounting', subTab: 'balance', tone: 'bg-indigo-50 text-indigo-700' },
      { title: 'États financiers OHADA', desc: 'Bilan, Compte de Résultat, TFT PDF', icon: <FileSpreadsheet className="w-4 h-4" />, module: 'reports', subTab: 2, tone: 'bg-blue-50 text-blue-700' },
      { title: 'Clôture d’exercice', desc: 'Vérification avant arrêté & A-Nouveaux', icon: <FileClock className="w-4 h-4" />, module: 'accounting', subTab: 'cloture', tone: 'bg-amber-50 text-amber-700' },
      { title: 'Rapports Cabinet IA', desc: 'Rapports PDF / Word / Excel prêts client', icon: <Bot className="w-4 h-4" />, module: 'ai', tone: 'bg-emerald-50 text-emerald-700' },
    ],
  },
  commercial: {
    gradient: 'from-sky-900 via-blue-800 to-indigo-700',
    heroTitle: 'Ma Journée — Commercial & Facturation',
    primaryCta: { label: 'Créer une facture', module: 'invoicing' },
    actions: [
      { title: 'Facturation & Avoirs', desc: 'Émettre, valider & télécharger PDF', icon: <FileSpreadsheet className="w-4 h-4" />, module: 'invoicing', tone: 'bg-sky-50 text-sky-700' },
      { title: 'Clients & Encours', desc: 'Portefeuille clients, plafonds & soldes', icon: <Users className="w-4 h-4" />, module: 'clients', tone: 'bg-blue-50 text-blue-700' },
      { title: 'Commandes & Livraisons', desc: 'Bons de commande et bons de livraison', icon: <ShoppingCart className="w-4 h-4" />, module: 'commandes', tone: 'bg-indigo-50 text-indigo-700' },
      { title: 'Journal des Ventes (VT)', desc: 'Vérifier la comptabilisation ventes', icon: <BookOpenCheck className="w-4 h-4" />, module: 'accounting', subTab: 'journaux', tone: 'bg-emerald-50 text-emerald-700' },
      { title: 'GED Factures Ventes', desc: 'Pièces justificatives archivées', icon: <FolderOpen className="w-4 h-4" />, module: 'documents', tone: 'bg-amber-50 text-amber-700' },
      { title: 'Relance Client par IA', desc: 'Rédiger un email de relance ciblé', icon: <Bot className="w-4 h-4" />, module: 'ai', tone: 'bg-violet-50 text-violet-700' },
    ],
  },
  stocks: {
    gradient: 'from-teal-900 via-emerald-800 to-teal-700',
    heroTitle: 'Ma Journée — Achats, Stocks & Actifs',
    primaryCta: { label: 'Ouvrir Stocks & Inventaire', module: 'stocks' },
    actions: [
      { title: 'Stocks & Valorisation CUMP', desc: 'Articles, mouvements & ruptures', icon: <Package className="w-4 h-4" />, module: 'stocks', tone: 'bg-teal-50 text-teal-700' },
      { title: 'Fournisseurs & Dettes', desc: 'Soldes fournisseurs & échéances', icon: <Truck className="w-4 h-4" />, module: 'suppliers', tone: 'bg-amber-50 text-amber-700' },
      { title: 'Commandes & Réceptions', desc: 'Suivi commandes achats & BL', icon: <ShoppingCart className="w-4 h-4" />, module: 'commandes', tone: 'bg-blue-50 text-blue-700' },
      { title: 'Immobilisations & Actifs', desc: 'Registre actifs, cessions & dotations', icon: <Building2 className="w-4 h-4" />, module: 'immobilisations', tone: 'bg-indigo-50 text-indigo-700' },
      { title: 'Scanner une Facture Achat', desc: 'OCR IA automatique vers brouillon', icon: <Sparkles className="w-4 h-4" />, module: 'ai', tone: 'bg-violet-50 text-violet-700' },
      { title: 'GED Factures Achats', desc: 'Justificatifs fournisseurs archivés', icon: <FolderOpen className="w-4 h-4" />, module: 'documents', tone: 'bg-rose-50 text-rose-700' },
    ],
  },
  rh: {
    gradient: 'from-rose-900 via-pink-800 to-fuchsia-700',
    heroTitle: 'Ma Journée — Responsable Paie & RH',
    primaryCta: { label: 'Gérer la Paie & Bulletins', module: 'paie' },
    actions: [
      { title: 'Salariés & Bulletins de Paie', desc: 'Calcul brut, CNSS/CNPS, IRPP & net', icon: <Users2 className="w-4 h-4" />, module: 'paie', tone: 'bg-pink-50 text-pink-700' },
      { title: 'Journal des Salaires (SA)', desc: 'Écritures 661 / 422 / 431 générées', icon: <BookOpenCheck className="w-4 h-4" />, module: 'accounting', subTab: 'journaux', tone: 'bg-indigo-50 text-indigo-700' },
      { title: 'Trésorerie — Virements Paie', desc: 'Suivi des décaissements salaires', icon: <Landmark className="w-4 h-4" />, module: 'treasury', subTab: 2, tone: 'bg-emerald-50 text-emerald-700' },
      { title: 'Charges Sociales & Fiscales', desc: 'Calendrier CNSS/CNPS & retenues', icon: <Calendar className="w-4 h-4" />, module: 'fiscalite', subTab: 10, tone: 'bg-amber-50 text-amber-700' },
      { title: 'GED Bulletins & Contrats', desc: 'Archivage sécurisé des documents RH', icon: <FolderOpen className="w-4 h-4" />, module: 'documents', tone: 'bg-violet-50 text-violet-700' },
      { title: 'Assistant Paie IA', desc: 'Questions sociales & écritures paie', icon: <Bot className="w-4 h-4" />, module: 'ai', tone: 'bg-blue-50 text-blue-700' },
    ],
  },
  controleur: {
    gradient: 'from-purple-900 via-violet-800 to-indigo-700',
    heroTitle: 'Ma Journée — Contrôleur de Gestion / DAF',
    primaryCta: { label: 'Ouvrir Budgets & Écarts', module: 'budget' },
    actions: [
      { title: 'Budgets & Écarts', desc: 'Budget vs Réalisé par compte OHADA', icon: <Target className="w-4 h-4" />, module: 'budget', tone: 'bg-purple-50 text-purple-700' },
      { title: 'Analyse Financière & SIG', desc: 'Marge, VA, EBE, CAF, BFR & ratios', icon: <BarChart3 className="w-4 h-4" />, module: 'financial-analysis', tone: 'bg-indigo-50 text-indigo-700' },
      { title: 'Business Plan & VAN / TRI', desc: 'Projections pluriannuelles & levée', icon: <Briefcase className="w-4 h-4" />, module: 'business-plan', tone: 'bg-blue-50 text-blue-700' },
      { title: 'Prévisions Trésorerie', desc: 'Cash-flow 30 / 60 / 90 jours', icon: <TrendingUp className="w-4 h-4" />, module: 'treasury', subTab: 9, tone: 'bg-emerald-50 text-emerald-700' },
      { title: 'États Financiers OHADA', desc: 'Bilan, Compte de Résultat & TFT', icon: <FileSpreadsheet className="w-4 h-4" />, module: 'reports', subTab: 2, tone: 'bg-amber-50 text-amber-700' },
      { title: 'Studio Rapports IA', desc: 'Rapports mensuels & trimestriels PDF', icon: <Bot className="w-4 h-4" />, module: 'ai', tone: 'bg-violet-50 text-violet-700' },
    ],
  },
  admin: {
    gradient: 'from-slate-900 via-slate-800 to-indigo-900',
    heroTitle: 'Ma Journée — Administration & Sécurité',
    primaryCta: { label: 'Paramètres Entreprise', module: 'admin' },
    actions: [
      { title: 'Fiche Entreprise & Exercice', desc: 'RCCM, NIF, logo, clôture & réouverture', icon: <Settings className="w-4 h-4" />, module: 'admin', tone: 'bg-slate-100 text-slate-700' },
      { title: 'Utilisateurs & Rôles RBAC', desc: 'Invitations, rôles & contrôle d’accès', icon: <Users className="w-4 h-4" />, module: 'auth', tone: 'bg-indigo-50 text-indigo-700' },
      { title: 'Piste d’Audit Sécurité', desc: 'Historique complet des actions', icon: <ShieldCheck className="w-4 h-4" />, module: 'audit', tone: 'bg-violet-50 text-violet-700' },
      { title: 'GED & Stockage', desc: 'Volume utilisé & documents archivés', icon: <FolderOpen className="w-4 h-4" />, module: 'documents', tone: 'bg-blue-50 text-blue-700' },
      { title: 'Paramétrage Comptable', desc: 'Journaux, TVA & plan SYSCOHADA', icon: <BookOpenCheck className="w-4 h-4" />, module: 'accounting', subTab: 'parametrages', tone: 'bg-emerald-50 text-emerald-700' },
      { title: 'Diagnostic IA Global', desc: 'Vérification santé & conformité', icon: <Bot className="w-4 h-4" />, module: 'ai', tone: 'bg-amber-50 text-amber-700' },
    ],
  },
};

export const PosteWorkspaceModule: React.FC<PosteWorkspaceModuleProps> = ({
  activePoste,
  activeYear,
  posteTasks,
  posteHolders,
  onUpdatePosteHolder,
  onSelectPoste,
  onNavigate,
}) => {
  const { company, companies, switchCompany, user } = useAuth();
  const [stats, setStats] = useState<WorkspaceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [switchingCompanyId, setSwitchingCompanyId] = useState<string | null>(null);
  const [editingHolder, setEditingHolder] = useState(false);
  const [holderDraft, setHolderDraft] = useState('');
  const [severityFilter, setSeverityFilter] = useState<'all' | 'critical' | 'warning' | 'info'>('all');
  const [showDismissed, setShowDismissed] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  const cfg = getWorkPosteConfig(activePoste);
  const theme = POSTE_THEME[activePoste];
  const tasks = posteTasks[activePoste] || [];
  const holderName = posteHolders[activePoste] || user?.name || cfg.label;
  const cur = company?.currency || 'FCFA';
  const todayKey = new Date().toISOString().substring(0, 10);
  const dismissStorageKey = `melo_dismissed_tasks_v1_${company?.id || 'default'}_${activePoste}_${todayKey}`;

  useEffect(() => {
    setEditingHolder(false);
    setSeverityFilter('all');
    setShowDismissed(false);
    try {
      const raw = localStorage.getItem(dismissStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setDismissedIds(Array.isArray(parsed) ? parsed : []);
    } catch {
      setDismissedIds([]);
    }
  }, [activePoste, dismissStorageKey]);

  const toggleDismissTask = (taskId: string) => {
    setDismissedIds((prev) => {
      const next = prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId];
      try {
        localStorage.setItem(dismissStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const fmt = (v: number) =>
    `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(v || 0))} ${cur}`;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const now = new Date();
    const targetYear = Number(activeYear) || now.getFullYear();
    const currentMonth = now.getMonth() + 1;
    const today = now.toISOString().substring(0, 10);

    Promise.all([
      api.getMetrics().catch(() => null),
      api.getEntries().catch(() => []),
      api.getInvoices().catch(() => []),
      api.getTreasuryAccounts().catch(() => []),
      api.getBalance().catch(() => []),
      api.getFiscalDeclaration(targetYear, currentMonth).catch(() => null),
      api.getDocuments().catch(() => []),
      api.aiGetAnomalies().catch(() => null),
      api.getClients().catch(() => []),
      api.getCommandes().catch(() => []),
      api.getStockArticles().catch(() => []),
      api.getStockSynthese().catch(() => null),
      api.getImmobilisations().catch(() => []),
      api.getEmployees().catch(() => []),
      api.getBulletins().catch(() => []),
      api.getBudgetComparison(targetYear).catch(() => []),
      api.getBusinessPlans().catch(() => []),
      user?.role === 'ADMIN' ? api.getUsers().catch(() => []) : Promise.resolve([]),
    ])
      .then(
        ([
          metrics,
          entries,
          invoices,
          tresoAccounts,
          balance,
          fiscalDecl,
          docs,
          anomaliesRes,
          clients,
          commandes,
          stockArticles,
          stockSynthese,
          immobilisations,
          employees,
          bulletins,
          budgetRows,
          businessPlans,
          usersList,
        ]) => {
          if (cancelled) return;

          const yearEntries = entries.filter((e) => String(e.date || '').startsWith(String(targetYear)));
          let banqueSolde = 0;
          let caisseSolde = 0;
          let totalTreso = 0;
          for (const a of tresoAccounts) {
            const bal = Number(a.balance) || 0;
            totalTreso += bal;
            if (a.type === 'BANQUE' || a.type === 'MOBILE_MONEY') banqueSolde += bal;
            else if (a.type === 'CAISSE') caisseSolde += bal;
          }

          const validatedSalesTotal = invoices
            .filter((i) => i.type === 'VENTE' && i.status !== 'BROUILLON' && i.status !== 'ANNULE')
            .reduce((s, i) => s + (Number(i.totalTTC) || 0), 0);
          const unpaidSales = invoices.filter(
            (i) => i.type === 'VENTE' && i.status !== 'PAYE' && i.status !== 'ANNULE' && i.dueDate && i.dueDate < today,
          );
          const unpaidPurchases = invoices.filter(
            (i) => i.type === 'ACHAT' && i.status !== 'PAYE' && i.status !== 'ANNULE' && i.dueDate && i.dueDate < today,
          );

          let totalBalDebit = 0;
          let totalBalCredit = 0;
          for (const b of balance as any[]) {
            totalBalDebit += Number(b.soldeDebiteur ?? b.debit) || 0;
            totalBalCredit += Number(b.soldeCrediteur ?? b.credit) || 0;
          }

          const ca = Number((metrics as any)?.chiffreAffaires ?? (metrics as any)?.totalRevenue ?? 0);
          const resultatNet = Number((metrics as any)?.resultatNet ?? (metrics as any)?.netIncome ?? 0);
          const margePct = ca > 0 ? Number(((resultatNet / ca) * 100).toFixed(1)) : 0;

          const monthBulletins = bulletins.filter(
            (b) => Number(b.periodYear) === targetYear && Number(b.periodMonth) === currentMonth,
          );
          let payrollGrossMonth = 0;
          let payrollNetMonth = 0;
          for (const b of monthBulletins) {
            payrollGrossMonth += Number((b as any).brut ?? (b as any).grossSalary ?? 0);
            payrollNetMonth += Number(b.net ?? 0);
          }

          let budgetTotal = 0;
          let budgetRealized = 0;
          let overBudgetCount = 0;
          for (const row of budgetRows as any[]) {
            const bg = Number(row.amountBudgeted) || 0;
            const act = Number(row.amountActual ?? row.realized ?? 0);
            budgetTotal += bg;
            budgetRealized += act;
            if (bg > 0 && ((act - bg) / bg) * 100 > 20) overBudgetCount++;
          }

          const balanceGap = Math.abs(totalBalDebit - totalBalCredit);

          const recentOps = [
            ...entries.slice(0, 5).map((e: any) => ({
              id: `entry-${e.id}`,
              date: String(e.date || '').substring(0, 10),
              ref: e.entryNumber || e.journalType || 'OD',
              label: e.description || 'Écriture comptable',
              amount: Array.isArray(e.lines)
                ? e.lines.reduce((s: number, l: any) => s + (Number(l.debit) || 0), 0)
                : 0,
              status: e.isValidated ? 'Validée' : 'Brouillard',
              module: 'accounting' as ModuleId,
              subTab: 'journaux',
            })),
            ...invoices.slice(0, 3).map((inv: any) => ({
              id: `inv-${inv.id}`,
              date: String(inv.date || '').substring(0, 10),
              ref: inv.invoiceNumber || 'FAC',
              label: `${inv.type === 'ACHAT' ? 'Achat' : 'Vente'} — ${inv.tierName || 'Tiers'}`,
              amount: Number(inv.totalTTC) || 0,
              status: inv.status || 'BROUILLON',
              module: 'invoicing' as ModuleId,
            })),
          ]
            .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
            .slice(0, 5);

          setStats({
            ca,
            resultatNet,
            margePct,
            totalTreso,
            banqueSolde,
            caisseSolde,
            entriesCountYear: yearEntries.length,
            entriesCountAll: entries.length,
            activeAccountsCount: balance.length,
            balanceBalanced: balanceGap < 1,
            balanceGap,
            draftInvoicesCount: invoices.filter((i) => i.status === 'BROUILLON').length,
            validatedSalesTotal,
            clientsCount: clients.length,
            pendingOrdersCount: commandes.filter((c) => c.status === 'BROUILLON' || c.status === 'CONFIRMEE').length,
            overdueSalesTotal: unpaidSales.reduce((s, i) => s + Math.max(0, (i.totalTTC || 0) - (i.amountPaid || 0)), 0),
            overdueSalesCount: unpaidSales.length,
            overduePurchasesTotal: unpaidPurchases.reduce((s, i) => s + Math.max(0, (i.totalTTC || 0) - (i.amountPaid || 0)), 0),
            overduePurchasesCount: unpaidPurchases.length,
            gedCount: docs.length,
            tvaCollectee: Number((fiscalDecl as any)?.tvaCollectee ?? 0),
            tvaDeductible: Number((fiscalDecl as any)?.tvaDeductible ?? 0),
            tvaNette: Number((fiscalDecl as any)?.tvaNette ?? (fiscalDecl as any)?.netVat ?? 0),
            airTotal: Number((fiscalDecl as any)?.totalAir ?? (fiscalDecl as any)?.airRetenu ?? 0),
            anomaliesCount: anomaliesRes?.anomalies?.length ?? 0,
            stockValue: Number((stockSynthese as any)?.valeurTotale ?? (stockSynthese as any)?.totalValue ?? 0),
            outOfStockCount: stockArticles.filter((a) => (Number(a.etat?.quantite) || 0) <= 0).length,
            activeImmosCount: immobilisations.filter((im) => im.status === 'ACTIVE').length,
            activeEmployeesCount: employees.filter((e) => e.statut === 'ACTIF' || !e.statut).length,
            payrollGrossMonth,
            payrollNetMonth,
            draftBulletinsCount: bulletins.filter((b) => b.status === 'BROUILLON').length,
            budgetTotal,
            budgetRealized,
            overBudgetCount,
            businessPlansCount: businessPlans.length,
            usersCount: Math.max(usersList.length, 1),
            recentOps,
          });
        },
      )
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activePoste, activeYear, company?.id, user?.role]);

  const kpiCards: KpiCardItem[] = (() => {
    if (!stats) return [];
    switch (activePoste) {
      case 'dirigeant':
        return [
          { label: 'Chiffre d’affaires', value: fmt(stats.ca), sub: `Exercice ${activeYear}`, accent: 'border-t-emerald-500 text-emerald-700', module: 'dashboard' },
          { label: 'Résultat Net', value: fmt(stats.resultatNet), sub: `Marge : ${stats.margePct} %`, accent: stats.resultatNet >= 0 ? 'border-t-violet-600 text-violet-800' : 'border-t-rose-500 text-rose-700', module: 'financial-analysis' },
          { label: 'Trésorerie Globale', value: fmt(stats.totalTreso), sub: `Banque ${fmt(stats.banqueSolde)}`, accent: stats.totalTreso >= 0 ? 'border-t-blue-600 text-blue-800' : 'border-t-rose-500 text-rose-700', module: 'treasury', subTab: 9 },
          { label: 'Créances en retard', value: fmt(stats.overdueSalesTotal), sub: `${stats.overdueSalesCount} facture(s) échue(s)`, accent: stats.overdueSalesCount > 0 ? 'border-t-amber-500 text-amber-700' : 'border-t-emerald-500 text-emerald-700', module: 'clients' },
        ];
      case 'comptable':
        return [
          { label: `Écritures (${activeYear})`, value: String(stats.entriesCountYear), sub: `${stats.entriesCountAll} au total`, accent: 'border-t-blue-600 text-blue-800', module: 'accounting', subTab: 'journaux' },
          { label: 'Comptes mouvementés', value: String(stats.activeAccountsCount), sub: stats.balanceBalanced ? 'Balance équilibrée' : `Écart : ${fmt(stats.balanceGap)}`, accent: stats.balanceBalanced ? 'border-t-emerald-500 text-emerald-700' : 'border-t-rose-500 text-rose-700', module: 'accounting', subTab: 'balance' },
          { label: 'Factures brouillon', value: String(stats.draftInvoicesCount), sub: 'À valider en journal', accent: stats.draftInvoicesCount > 0 ? 'border-t-amber-500 text-amber-700' : 'border-t-emerald-500 text-emerald-700', module: 'invoicing' },
          { label: 'Pièces GED archivées', value: String(stats.gedCount), sub: 'Justificatifs numériques', accent: 'border-t-violet-600 text-violet-800', module: 'documents' },
        ];
      case 'tresorier':
        return [
          { label: 'Banques & Mobile Money', value: fmt(stats.banqueSolde), sub: 'Comptes 521 / 552', accent: stats.banqueSolde >= 0 ? 'border-t-emerald-500 text-emerald-700' : 'border-t-rose-500 text-rose-700', module: 'treasury', subTab: 2 },
          { label: 'Solde Caisse', value: fmt(stats.caisseSolde), sub: 'Compte 571', accent: stats.caisseSolde >= 0 ? 'border-t-blue-600 text-blue-800' : 'border-t-rose-500 text-rose-700', module: 'treasury', subTab: 2 },
          { label: 'Clients échus', value: fmt(stats.overdueSalesTotal), sub: `${stats.overdueSalesCount} encaissement(s)`, accent: 'border-t-amber-500 text-amber-700', module: 'clients' },
          { label: 'Fournisseurs échus', value: fmt(stats.overduePurchasesTotal), sub: `${stats.overduePurchasesCount} décaissement(s)`, accent: 'border-t-rose-500 text-rose-700', module: 'suppliers' },
        ];
      case 'fiscaliste':
        return [
          { label: 'TVA Collectée (443)', value: fmt(stats.tvaCollectee), sub: 'Sur ventes taxables', accent: 'border-t-indigo-600 text-indigo-800', module: 'fiscalite', subTab: 3 },
          { label: 'TVA Déductible (445)', value: fmt(stats.tvaDeductible), sub: 'Sur achats & frais', accent: 'border-t-emerald-500 text-emerald-700', module: 'fiscalite', subTab: 3 },
          { label: 'TVA Nette (444)', value: fmt(stats.tvaNette), sub: stats.tvaNette >= 0 ? 'À reverser' : 'Crédit reportable', accent: stats.tvaNette > 0 ? 'border-t-amber-500 text-amber-700' : 'border-t-emerald-500 text-emerald-700', module: 'fiscalite', subTab: 1 },
          { label: 'Retenues AIR', value: fmt(stats.airTotal), sub: 'Acompte impôt sur revenu', accent: 'border-t-violet-600 text-violet-800', module: 'fiscalite', subTab: 1 },
        ];
      case 'commercial':
        return [
          { label: 'Ventes Facturées TTC', value: fmt(stats.validatedSalesTotal), sub: 'Factures validées', accent: 'border-t-sky-600 text-sky-800', module: 'invoicing' },
          { label: 'Clients Actifs', value: String(stats.clientsCount), sub: 'Portefeuille commercial', accent: 'border-t-blue-600 text-blue-800', module: 'clients' },
          { label: 'Créances Échues', value: fmt(stats.overdueSalesTotal), sub: `${stats.overdueSalesCount} facture(s) à relancer`, accent: stats.overdueSalesCount > 0 ? 'border-t-rose-500 text-rose-700' : 'border-t-emerald-500 text-emerald-700', module: 'clients' },
          { label: 'Commandes en cours', value: String(stats.pendingOrdersCount), sub: `${stats.draftInvoicesCount} facture(s) brouillon`, accent: 'border-t-amber-500 text-amber-700', module: 'commandes' },
        ];
      case 'stocks':
        return [
          { label: 'Valeur Stock (CUMP)', value: fmt(stats.stockValue), sub: 'Inventaire valorisé', accent: 'border-t-teal-600 text-teal-800', module: 'stocks' },
          { label: 'Ruptures de Stock', value: String(stats.outOfStockCount), sub: 'Articles à réapprovisionner', accent: stats.outOfStockCount > 0 ? 'border-t-rose-500 text-rose-700' : 'border-t-emerald-500 text-emerald-700', module: 'stocks' },
          { label: 'Dettes Fournisseurs Échues', value: fmt(stats.overduePurchasesTotal), sub: `${stats.overduePurchasesCount} facture(s) échue(s)`, accent: stats.overduePurchasesCount > 0 ? 'border-t-amber-500 text-amber-700' : 'border-t-emerald-500 text-emerald-700', module: 'suppliers' },
          { label: 'Immobilisations Actives', value: String(stats.activeImmosCount), sub: 'Actifs amortissables', accent: 'border-t-indigo-600 text-indigo-800', module: 'immobilisations' },
        ];
      case 'rh':
        return [
          { label: 'Salariés Actifs', value: String(stats.activeEmployeesCount), sub: 'Effectif enregistré', accent: 'border-t-pink-600 text-pink-800', module: 'paie' },
          { label: 'Masse Salariale Brute', value: fmt(stats.payrollGrossMonth), sub: 'Mois en cours', accent: 'border-t-indigo-600 text-indigo-800', module: 'paie' },
          { label: 'Net à Payer (Mois)', value: fmt(stats.payrollNetMonth), sub: 'Bulletins du mois', accent: 'border-t-emerald-500 text-emerald-700', module: 'paie' },
          { label: 'Bulletins Brouillon', value: String(stats.draftBulletinsCount), sub: 'À valider en journal SA', accent: stats.draftBulletinsCount > 0 ? 'border-t-amber-500 text-amber-700' : 'border-t-emerald-500 text-emerald-700', module: 'paie' },
        ];
      case 'controleur':
        return [
          { label: `Budget Exercice ${activeYear}`, value: fmt(stats.budgetTotal), sub: 'Enveloppe prévisionnelle', accent: 'border-t-purple-600 text-purple-800', module: 'budget' },
          { label: 'Réalisé Cumulé', value: fmt(stats.budgetRealized), sub: stats.budgetTotal > 0 ? `${Math.round((stats.budgetRealized / stats.budgetTotal) * 100)} % consommé` : 'Aucun budget saisi', accent: 'border-t-blue-600 text-blue-800', module: 'budget' },
          { label: 'Dépassements (> 20 %)', value: String(stats.overBudgetCount), sub: 'Lignes en dérive', accent: stats.overBudgetCount > 0 ? 'border-t-rose-500 text-rose-700' : 'border-t-emerald-500 text-emerald-700', module: 'budget' },
          { label: 'Business Plans', value: String(stats.businessPlansCount), sub: 'Modèles financiers actifs', accent: 'border-t-indigo-600 text-indigo-800', module: 'business-plan' },
        ];
      case 'admin':
        return [
          { label: 'Utilisateurs / Accès', value: String(stats.usersCount), sub: 'Comptes RBAC actifs', accent: 'border-t-slate-700 text-slate-900', module: 'auth', subTab: 'users' },
          { label: 'Entreprises Gérées', value: String(Math.max(companies.length, 1)), sub: 'Portefeuille multi-sociétés', accent: 'border-t-indigo-600 text-indigo-800', module: 'admin' },
          { label: 'Documents GED', value: String(stats.gedCount), sub: 'Pièces stockées sécurisées', accent: 'border-t-blue-600 text-blue-800', module: 'documents' },
          { label: `Exercice ${activeYear}`, value: company?.isExerciceClosed ? 'Clôturé' : 'Ouvert', sub: company?.rccm && company?.nif ? 'Fiche légale complète' : 'RCCM / NIF à compléter', accent: company?.rccm && company?.nif ? 'border-t-emerald-500 text-emerald-700' : 'border-t-amber-500 text-amber-700', module: 'admin' },
        ];
      case 'cabinet':
      default:
        return [
          { label: 'Dossiers / Entités', value: String(Math.max(companies.length, 1)), sub: 'Portefeuille cabinet', accent: 'border-t-violet-600 text-violet-800', module: 'admin' },
          { label: 'Équilibre Balance', value: stats.balanceBalanced ? 'Équilibrée' : 'Écart détecté', sub: stats.balanceBalanced ? `${stats.activeAccountsCount} comptes actifs` : `Écart : ${fmt(stats.balanceGap)}`, accent: stats.balanceBalanced ? 'border-t-emerald-500 text-emerald-700' : 'border-t-rose-500 text-rose-700', module: 'accounting', subTab: 'balance' },
          { label: 'Anomalies détectées', value: String(stats.anomaliesCount), sub: 'Points de révision', accent: stats.anomaliesCount > 0 ? 'border-t-rose-500 text-rose-700' : 'border-t-emerald-500 text-emerald-700', module: 'accounting', subTab: 'controles' },
          { label: `Exercice ${activeYear}`, value: company?.isExerciceClosed ? 'Clôturé' : 'Ouvert', sub: 'Norme SYSCOHADA Révisé', accent: company?.isExerciceClosed ? 'border-t-slate-600 text-slate-800' : 'border-t-blue-600 text-blue-800', module: 'reports', subTab: 2 },
        ];
    }
  })();

  const activeTasks = tasks.filter((t) => !dismissedIds.includes(t.id));
  const dismissedTasks = tasks.filter((t) => dismissedIds.includes(t.id));
  const doneCount = dismissedTasks.length;
  const progressPct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 100;

  const filteredTasks = (showDismissed ? tasks : activeTasks).filter((t) =>
    severityFilter === 'all' ? true : t.severity === severityFilter,
  );
  const criticalCount = activeTasks.filter((t) => t.severity === 'critical').length;
  const warningCount = activeTasks.filter((t) => t.severity === 'warning').length;
  const infoCount = activeTasks.filter((t) => t.severity === 'info').length;

  const handlePrimaryCta = () => {
    const cta = theme.primaryCta;
    if (cta.module === 'audit' && user && user.role !== 'ADMIN' && user.role !== 'COMPTABLE') {
      onNavigate('reports', 2);
      return;
    }
    onNavigate(cta.module, cta.subTab);
  };

  return (
    <div className="space-y-5 pb-28">
      {/* Bannière Exécutive compacte du Poste (sans doublon d'avatar avec la Navbar) */}
      <div className={`rounded-2xl bg-gradient-to-r ${theme.gradient} text-white px-5 py-4 shadow-lg flex flex-col md:flex-row md:items-center md:justify-between gap-4`}>
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full bg-white/15 text-white/95">
              {cfg.code} · {cfg.label}
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/20 text-white/85">
              Exercice {activeYear} · {company?.name}
            </span>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-100 border border-emerald-300/25">
              {tasks.length === 0 ? 'Tout est à jour' : `${doneCount} / ${tasks.length} vérifiée(s) aujourd’hui`}
            </span>
          </div>
          {editingHolder ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (holderDraft.trim()) {
                  onUpdatePosteHolder(activePoste, holderDraft.trim());
                }
                setEditingHolder(false);
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={holderDraft}
                onChange={(e) => setHolderDraft(e.target.value)}
                placeholder="Nom du responsable de ce poste…"
                autoFocus
                className="px-3 py-1.5 rounded-xl bg-white text-slate-900 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" /> Enregistrer
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black tracking-tight">{theme.heroTitle}</h2>
              <span className="text-xs text-white/75 font-semibold hidden sm:inline">· {holderName}</span>
              <button
                type="button"
                onClick={() => {
                  setHolderDraft(holderName);
                  setEditingHolder(true);
                }}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/25 text-white/85 transition-colors"
                title={`Modifier le responsable assigné au poste ${cfg.label}`}
              >
                <Pencil className="w-3 h-3" />
              </button>
            </div>
          )}
          <p className="text-xs text-white/80">{cfg.shortDesc}</p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handlePrimaryCta}
            className="px-4 py-2.5 rounded-xl bg-white text-[#1E1060] hover:bg-slate-50 font-extrabold text-xs inline-flex items-center gap-2 shadow-sm transition-all"
          >
            <span>{theme.primaryCta.label}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 Cartes KPI dédiées au poste — toutes cliquables */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading
          ? Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm h-24 animate-pulse" />
            ))
          : kpiCards.map((kpi, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onNavigate(kpi.module, kpi.subTab)}
                className={`text-left bg-white rounded-2xl p-4 border border-slate-200/80 border-t-4 ${kpi.accent.split(' ')[0]} shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                    {kpi.label}
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#2563EB] transition-colors shrink-0" />
                </div>
                <div className={`text-lg font-black font-mono tabular-nums mt-1.5 ${kpi.accent.split(' ')[1]}`}>
                  {kpi.value}
                </div>
                <div className="text-[11px] text-slate-500 mt-1">{kpi.sub}</div>
              </button>
            ))}
      </div>

      {/* Corps Principal : File à traiter + Activité récente (7 cols) | Raccourcis & Postes (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <span>Actions à traiter — {cfg.label}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#EEF4FF] text-[#2563EB]">
                      {activeTasks.length} restante{activeTasks.length > 1 ? 's' : ''}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Priorités temps réel générées depuis vos écritures, factures, stocks, paie, budgets et obligations OHADA.
                  </p>
                </div>
                {doneCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowDismissed((v) => !v)}
                    className="text-[11px] font-bold text-slate-500 hover:text-blue-600 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{showDismissed ? 'Masquer vérifiées' : `Voir ${doneCount} vérifiée(s)`}</span>
                  </button>
                )}
              </div>

              {/* Jauge d'avancement du jour */}
              {tasks.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                    <span>Avancement du jour</span>
                    <span className="text-emerald-700 font-extrabold">{progressPct} % ({doneCount}/{tasks.length})</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-500 to-emerald-500 transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Filtres par gravité */}
              {tasks.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  {[
                    { key: 'all' as const, label: `Toutes (${activeTasks.length})`, cls: 'bg-slate-900 text-white' },
                    { key: 'critical' as const, label: `Critiques (${criticalCount})`, cls: 'bg-rose-600 text-white' },
                    { key: 'warning' as const, label: `Attention (${warningCount})`, cls: 'bg-amber-500 text-white' },
                    { key: 'info' as const, label: `À suivre (${infoCount})`, cls: 'bg-blue-600 text-white' },
                  ].map((pill) => {
                    const active = severityFilter === pill.key;
                    return (
                      <button
                        key={pill.key}
                        type="button"
                        onClick={() => setSeverityFilter(pill.key)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition-all ${
                          active
                            ? pill.cls
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {filteredTasks.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div className="text-sm font-extrabold text-slate-800">
                  {activeTasks.length === 0
                    ? `Tout est à jour sur le poste ${cfg.label}`
                    : 'Aucune action dans cette catégorie'}
                </div>
                <p className="text-xs text-slate-500">
                  {activeTasks.length === 0
                    ? 'Toutes les tâches et alertes prioritaires du jour ont été vérifiées.'
                    : 'Sélectionnez un autre filtre pour afficher les autres tâches.'}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredTasks.map((task) => {
                  const isDismissed = dismissedIds.includes(task.id);
                  const badgeCls =
                    task.severity === 'critical'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : task.severity === 'warning'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200';
                  const badgeLbl =
                    task.severity === 'critical' ? 'Critique' : task.severity === 'warning' ? 'Attention' : 'À suivre';

                  return (
                    <div
                      key={task.id}
                      className={`px-5 py-3.5 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3 ${
                        isDismissed ? 'opacity-55 bg-slate-50/50' : ''
                      }`}
                    >
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-md border ${badgeCls}`}>
                            {badgeLbl}
                          </span>
                          <span className={`text-xs font-extrabold text-slate-900 ${isDismissed ? 'line-through' : ''}`}>
                            {task.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">{task.detail}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleDismissTask(task.id)}
                          className={`p-1.5 rounded-xl border text-[11px] font-bold transition-colors ${
                            isDismissed
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                              : 'border-slate-200 text-slate-400 hover:text-emerald-600 hover:border-emerald-200 hover:bg-emerald-50'
                          }`}
                          title={isDismissed ? 'Remettre à traiter' : 'Marquer comme vérifié pour aujourd’hui'}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate(task.module, task.subTab)}
                          className="px-3 py-1.5 rounded-xl bg-[#EEF4FF] hover:bg-[#2563EB] text-[#2563EB] hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 transition-all"
                        >
                          <span>Traiter</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dernières opérations récentes */}
          {stats && stats.recentOps.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-500" />
                  <h3 className="text-sm font-extrabold text-slate-900">Dernières opérations enregistrées</h3>
                </div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Activité récente
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {stats.recentOps.map((op) => (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => onNavigate(op.module, op.subTab)}
                    className="w-full text-left px-5 py-3 hover:bg-slate-50/80 transition-colors flex items-center justify-between gap-3 group"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                          {op.ref}
                        </span>
                        <span className="text-xs font-bold text-slate-800 group-hover:text-[#2563EB] truncate">
                          {op.label}
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {op.date || 'Date non précisée'} · {op.status}
                      </div>
                    </div>
                    <div className="text-xs font-mono font-extrabold text-slate-700 shrink-0">
                      {fmt(op.amount)}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Vue Portefeuille Multi-Dossiers dédiée au Cabinet (externe) et Administrateur */}
          {(activePoste === 'cabinet' || activePoste === 'admin') && companies.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Portefeuille Dossiers / Sociétés</h3>
                  <p className="text-[11px] text-slate-500">
                    Basculez en 1 clic d’une entreprise à l’autre pour réviser sa comptabilité.
                  </p>
                </div>
                <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200">
                  {companies.length} dossier(s)
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {companies.map((c) => {
                  const isCurrent = c.id === company?.id;
                  return (
                    <div key={c.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${isCurrent ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                          <span className="text-xs font-extrabold text-slate-900 truncate">{c.name}</span>
                          {isCurrent && (
                            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Dossier ouvert
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5 pl-4">
                          {c.legalForm || 'Société'} · Devise {c.currency || 'FCFA'}
                          {c.rccm ? ` · RCCM ${c.rccm}` : ' · RCCM non renseigné'}
                        </div>
                      </div>
                      {!isCurrent && (
                        <button
                          type="button"
                          disabled={switchingCompanyId === c.id}
                          onClick={async () => {
                            setSwitchingCompanyId(c.id);
                            try {
                              await switchCompany(c.id);
                            } finally {
                              setSwitchingCompanyId(null);
                            }
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-violet-600 text-slate-700 hover:text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition-all"
                        >
                          {switchingCompanyId === c.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          )}
                          <span>Ouvrir</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Droite : Raccourcis métier + Bascule rapide entre les 10 postes */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3.5">
            <h3 className="text-sm font-extrabold text-slate-900">Accès rapides — {cfg.label}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {theme.actions.map((act) => (
                <button
                  key={act.title}
                  type="button"
                  onClick={() => {
                    if (act.module === 'audit' && user && user.role !== 'ADMIN' && user.role !== 'COMPTABLE') {
                      onNavigate('reports', 2);
                      return;
                    }
                    onNavigate(act.module, act.subTab);
                  }}
                  className="text-left p-3 rounded-xl border border-slate-200/80 hover:border-blue-300 hover:bg-[#F8FAFF] transition-all group space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`w-7 h-7 rounded-lg flex items-center justify-center ${act.tone}`}>
                      {act.icon}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#2563EB]" />
                  </div>
                  <div className="text-xs font-extrabold text-slate-800 group-hover:text-[#2563EB] leading-snug">
                    {act.title}
                  </div>
                  <div className="text-[10px] text-slate-500 leading-snug">{act.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {!user?.posteScope && (
            <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm space-y-3">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                CHANGER DE POSTE EN 1 CLIC ({WORK_POSTES.length} POSTES)
              </div>
              <div className="space-y-1 max-h-80 overflow-y-auto pr-1">
                {WORK_POSTES.map((p) => {
                  const isAct = p.id === activePoste;
                  const count = posteTasks[p.id]?.length || 0;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectPoste(p.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all ${
                        isAct ? 'bg-[#EEF4FF] text-[#2563EB] font-extrabold' : 'hover:bg-slate-50 text-slate-700 font-semibold'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${
                            isAct ? 'bg-[#2563EB] text-white' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {getNameInitials(posteHolders[p.id] || p.label)}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs truncate leading-tight">{posteHolders[p.id] || p.label}</div>
                          <div className="text-[10px] text-slate-400 font-medium truncate">{p.label}</div>
                        </div>
                      </div>
                      <span className={`text-[11px] tabular-nums whitespace-nowrap ${isAct ? 'font-bold text-slate-600' : 'text-slate-400'}`}>
                        {count} à traiter
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PosteWorkspaceModule;
