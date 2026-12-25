import React, { useEffect, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, AlertTriangle, CheckCircle2, Sparkles,
  BookOpenCheck, Landmark, FileClock, ShieldCheck,
  TrendingUp, FileSpreadsheet, Users, Truck, FolderOpen,
  Scale, Building2, Calendar, BarChart3, Bot, RefreshCw, Loader2,
  Package, Users2, Target, Settings, Briefcase, ShoppingCart, Pencil, Check,
  RotateCcw, Upload, Lock, Clock, UserPlus, FileBadge, Award, ClipboardCheck, FileText,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { ModuleId } from '../Sidebar';
import {
  WORK_POSTES,
  WorkPosteId,
  WorkPosteTask,
  WorkPosteTasksMap,
  PosteDailyStateEntry,
  PosteDailyStateMap,
  PosteHoldersMap,
  getWorkPosteConfig,
} from '../../utils/workPostes';

interface PosteWorkspaceModuleProps {
  activePoste: WorkPosteId;
  activeYear: string;
  posteTasks: WorkPosteTasksMap;
  posteHolders: PosteHoldersMap;
  posteDailyState?: PosteDailyStateMap;
  onUpdatePosteHolder: (poste: WorkPosteId, name: string) => void;
  onUpdatePosteDailyState?: (poste: WorkPosteId, state: PosteDailyStateEntry) => void;
  onSelectPoste: (poste: WorkPosteId) => void;
  onNavigate: (module: ModuleId, subTab?: any) => void;
  onRefreshData?: () => void;
}

interface WorkspaceStats {
  ca: number;
  resultatNet: number;
  margePct: number;
  totalTreso: number;
  banqueSolde: number;
  caisseSolde: number;
  entriesCountYear: number;
  entriesTodayCount: number;
  validatedEntriesYear: number;
  draftEntriesYear: number;
  entriesCountAll: number;
  activeAccountsCount: number;
  totalBalDebit: number;
  totalBalCredit: number;
  balanceBalanced: boolean;
  balanceGap: number;
  draftInvoiceIds: string[];
  draftInvoicesCount: number;
  validatedInvoicesCount: number;
  validatedSalesTotal: number;
  clientsCount: number;
  pendingOrdersCount: number;
  overdueSalesTotal: number;
  overdueSalesCount: number;
  overduePurchasesTotal: number;
  overduePurchasesCount: number;
  gedCount: number;
  linkedGedCount: number;
  unlinkedGedCount: number;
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
  rhDraftBulletinIds: string[];
  rhCdiCount: number;
  rhCddCount: number;
  rhOtherContractCount: number;
  rhEntriesThisMonth: number;
  rhExitsThisMonth: number;
  rhExpiringContractsCount: number;
  rhMonthBulletinsCount: number;
  rhValidatedBulletinsCount: number;
  rhPaidBulletinsCount: number;
  rhPayrollStatus: 'CLOTUREE' | 'PRETE' | 'A_VALIDER' | 'EN_PREPARATION';
  rhCnpsDueDays: number;
  rhCnpsDueLabel: string;
  rhMissingCnpsCount: number;
  rhTotalCongesRestants: number;
  rhAcsState: 'VALIDE' | 'BIENTOT_EXPIREE' | 'EXPIREE' | 'NON_RENSEIGNEE';
  rhSocialAlertsCount: number;
  rhRecentActivities: Array<{
    id: string;
    date: string;
    badge: string;
    label: string;
    meta?: string;
    status: string;
    statusTone: 'green' | 'amber' | 'blue' | 'rose';
    module: ModuleId;
    subTab?: any;
  }>;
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

interface ToolLink {
  label: string;
  hint?: string;
  icon: React.ReactNode;
  module: ModuleId;
  subTab?: any;
  statusDot?: 'green' | 'red' | 'amber';
  badge?: string;
}

interface ToolGroup {
  number: string;
  title: string;
  items: ToolLink[];
}

interface CapIndicator {
  label: string;
  value: string;
  detail: string;
  tone: 'neutral' | 'red' | 'amber' | 'green' | 'blue';
  badgeLabel?: string;
  module: ModuleId;
  subTab?: any;
}

const POSTE_PRIMARY_CONFIG: Record<
  WorkPosteId,
  {
    primaryCta: { label: string; module: ModuleId; subTab?: any };
    productionPrimary: { label: string; module: ModuleId; subTab?: any };
    productionSecondary: { label: string; module: ModuleId; subTab?: any };
    productionHint: string;
  }
> = {
  comptable: {
    primaryCta: { label: 'Saisir une écriture', module: 'accounting', subTab: 'saisie' },
    productionPrimary: { label: 'Saisir une écriture SYSCOHADA', module: 'accounting', subTab: 'saisie' },
    productionSecondary: { label: 'Scanner / Importer une facture (IA OCR)', module: 'ai' },
    productionHint: 'Saisie assistée conforme AUDCIF · Journaux VT, AC, BQ, CA, OD',
  },
  dirigeant: {
    primaryCta: { label: 'Tableau de bord KPIs', module: 'dashboard' },
    productionPrimary: { label: 'Ouvrir l’analyse financière & SIG', module: 'financial-analysis' },
    productionSecondary: { label: 'Générer un rapport de direction IA', module: 'ai' },
    productionHint: 'Pilotage exécutif, marges, BFR & arbitrages stratégiques',
  },
  tresorier: {
    primaryCta: { label: 'Banques & Caisses', module: 'treasury', subTab: 2 },
    productionPrimary: { label: 'Saisir un mouvement de trésorerie', module: 'treasury', subTab: 2 },
    productionSecondary: { label: 'Importer un relevé bancaire (CSV)', module: 'treasury', subTab: 8 },
    productionHint: 'Positions bancaires, rapprochements et prévisions 30/60/90j',
  },
  fiscaliste: {
    primaryCta: { label: 'Déclarations TVA & AIR', module: 'fiscalite', subTab: 1 },
    productionPrimary: { label: 'Préparer la déclaration mensuelle', module: 'fiscalite', subTab: 1 },
    productionSecondary: { label: 'Vérifier les comptes TVA 443 / 445', module: 'fiscalite', subTab: 3 },
    productionHint: 'Conformité TVA, AIR, IS/IMF, calendrier fiscal & DSF',
  },
  cabinet: {
    primaryCta: { label: 'Contrôles & Audit', module: 'audit' },
    productionPrimary: { label: 'Lancer la révision & balance OHADA', module: 'accounting', subTab: 'balance' },
    productionSecondary: { label: 'Exporter les états financiers PDF', module: 'reports', subTab: 2 },
    productionHint: 'Révision comptable, piste d’audit et arrêté SYSCOHADA',
  },
  commercial: {
    primaryCta: { label: 'Créer une facture', module: 'invoicing' },
    productionPrimary: { label: 'Émettre une facture client', module: 'invoicing' },
    productionSecondary: { label: 'Créer une commande / bon de livraison', module: 'commandes' },
    productionHint: 'Devis, commandes, facturation et recouvrement clients',
  },
  stocks: {
    primaryCta: { label: 'Ouvrir Stocks', module: 'stocks' },
    productionPrimary: { label: 'Enregistrer une entrée / sortie stock', module: 'stocks' },
    productionSecondary: { label: 'Scanner une facture fournisseur (OCR)', module: 'ai' },
    productionHint: 'Valorisation CUMP, réceptions fournisseurs et actifs',
  },
  rh: {
    primaryCta: { label: 'Gérer la Paie & RH', module: 'paie', subTab: 'bulletins' },
    productionPrimary: { label: 'Générer les bulletins du mois', module: 'paie', subTab: 'bulletins' },
    productionSecondary: { label: 'Contrôler la paie & l’export comptable', module: 'paie', subTab: 'declarations' },
    productionHint: 'Registre du personnel, CNPS, IRPP, CFC/FNE, congés, contrats et bulletins de paie',
  },
  controleur: {
    primaryCta: { label: 'Budgets & Écarts', module: 'budget' },
    productionPrimary: { label: 'Mettre à jour le budget prévisionnel', module: 'budget' },
    productionSecondary: { label: 'Simuler le Business Plan (VAN / TRI)', module: 'business-plan' },
    productionHint: 'Suivi budget vs réalisé, SIG et prévisions de cash-flow',
  },
  admin: {
    primaryCta: { label: 'Paramètres & Sécurité', module: 'auth', subTab: 'security' },
    productionPrimary: { label: 'Gérer les clés de sécurité des postes', module: 'auth', subTab: 'security' },
    productionSecondary: { label: 'Configurer la fiche entreprise', module: 'admin' },
    productionHint: 'Gouvernance, clés de postes, rôles RBAC et piste d’audit',
  },
};

export const PosteWorkspaceModule: React.FC<PosteWorkspaceModuleProps> = ({
  activePoste,
  activeYear,
  posteTasks,
  posteHolders,
  posteDailyState,
  onUpdatePosteHolder,
  onUpdatePosteDailyState,
  onNavigate,
  onRefreshData,
}) => {
  const { company, companies, switchCompany, user } = useAuth();
  const [stats, setStats] = useState<WorkspaceStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastSyncedTime, setLastSyncedTime] = useState<string>(() =>
    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
  );
  const [switchingCompanyId, setSwitchingCompanyId] = useState<string | null>(null);
  const [editingHolder, setEditingHolder] = useState(false);
  const [holderDraft, setHolderDraft] = useState('');
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [showDismissed, setShowDismissed] = useState(false);
  const [validatingAllInvoices, setValidatingAllInvoices] = useState(false);
  const [validatingAllBulletins, setValidatingAllBulletins] = useState(false);
  const [actionBanner, setActionBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [dayClosedAt, setDayClosedAt] = useState<string | null>(null);

  const cfg = getWorkPosteConfig(activePoste);
  const primaryCfg = POSTE_PRIMARY_CONFIG[activePoste];
  const tasks = posteTasks[activePoste] || [];
  const holderName = posteHolders[activePoste] || user?.name || cfg.label;
  const cur = company?.currency || 'FCFA';

  const now = new Date();
  const todayKey = now.toISOString().substring(0, 10);
  const formattedToday = now.toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const dismissStorageKey = `melo_dismissed_tasks_v1_${company?.id || 'default'}_${activePoste}_${todayKey}`;
  const closeDayStorageKey = `melo_closed_day_v1_${company?.id || 'default'}_${activePoste}_${todayKey}`;

  useEffect(() => {
    setEditingHolder(false);
    setSelectedTaskIds([]);
    setShowDismissed(false);
    setActionBanner(null);
  }, [activePoste]);

  // Synchronise les tâches traitées et la clôture du jour depuis le serveur (multi-appareils)
  const serverDailyEntry = posteDailyState?.[activePoste];
  const serverDailyMatch = serverDailyEntry && serverDailyEntry.date === todayKey ? serverDailyEntry : null;

  useEffect(() => {
    if (serverDailyMatch) {
      setDismissedIds(Array.isArray(serverDailyMatch.dismissedIds) ? serverDailyMatch.dismissedIds : []);
      setDayClosedAt(serverDailyMatch.closedAt || null);
      try {
        localStorage.setItem(dismissStorageKey, JSON.stringify(serverDailyMatch.dismissedIds || []));
        if (serverDailyMatch.closedAt) {
          localStorage.setItem(closeDayStorageKey, serverDailyMatch.closedAt);
        } else {
          localStorage.removeItem(closeDayStorageKey);
        }
      } catch {
        // ignore
      }
      return;
    }
    try {
      const raw = localStorage.getItem(dismissStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setDismissedIds(Array.isArray(parsed) ? parsed : []);
      setDayClosedAt(localStorage.getItem(closeDayStorageKey));
    } catch {
      setDismissedIds([]);
      setDayClosedAt(null);
    }
  }, [activePoste, dismissStorageKey, closeDayStorageKey, serverDailyMatch]);

  const persistDailyState = (nextDismissed: string[], nextClosedAt: string | null) => {
    try {
      localStorage.setItem(dismissStorageKey, JSON.stringify(nextDismissed));
      if (nextClosedAt) {
        localStorage.setItem(closeDayStorageKey, nextClosedAt);
      } else {
        localStorage.removeItem(closeDayStorageKey);
      }
    } catch {
      // ignore
    }
    onUpdatePosteDailyState?.(activePoste, {
      date: todayKey,
      dismissedIds: nextDismissed,
      closedAt: nextClosedAt,
    });
  };

  const toggleDismissTask = (taskId: string) => {
    setDismissedIds((prev) => {
      const next = prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId];
      persistDailyState(next, dayClosedAt);
      return next;
    });
  };

  const toggleSelectTask = (taskId: string) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId],
    );
  };

  const handleBulkDismiss = (markDone: boolean) => {
    if (selectedTaskIds.length === 0) return;
    setDismissedIds((prev) => {
      const set = new Set(prev);
      for (const id of selectedTaskIds) {
        if (markDone) set.add(id);
        else set.delete(id);
      }
      const next = Array.from(set);
      persistDailyState(next, dayClosedAt);
      return next;
    });
    setSelectedTaskIds([]);
  };

  const fmt = (v: number) =>
    `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(Math.round(v || 0))} ${cur}`;

  const loadWorkspaceStats = async (silent = false) => {
    if (!silent) setLoading(true);
    const currentNow = new Date();
    const targetYear = Number(activeYear) || currentNow.getFullYear();
    const currentMonth = currentNow.getMonth() + 1;
    const today = currentNow.toISOString().substring(0, 10);

    try {
      const [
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
      ] = await Promise.all([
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
      ]);

      const yearEntries = entries.filter((e) => String(e.date || '').startsWith(String(targetYear)));
      const entriesTodayCount = entries.filter(
        (e) =>
          String(e.date || '').startsWith(today) ||
          String((e as any).createdAt || '').startsWith(today),
      ).length;
      const validatedEntriesYear = yearEntries.filter((e) => e.isValidated).length;
      const draftEntriesYear = yearEntries.length - validatedEntriesYear;

      let banqueSolde = 0;
      let caisseSolde = 0;
      let totalTreso = 0;
      for (const a of tresoAccounts) {
        const bal = Number(a.balance) || 0;
        totalTreso += bal;
        if (a.type === 'BANQUE' || a.type === 'MOBILE_MONEY') banqueSolde += bal;
        else if (a.type === 'CAISSE') caisseSolde += bal;
      }

      const draftInvoices = invoices.filter((i) => i.status === 'BROUILLON');
      const validatedInvoicesCount = invoices.filter(
        (i) => i.status !== 'BROUILLON' && i.status !== 'ANNULE',
      ).length;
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
      const balanceGap = Math.abs(totalBalDebit - totalBalCredit);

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

      const activeEmps = employees.filter((e) => e.statut === 'ACTIF' || !e.statut);
      const rhCdiCount = activeEmps.filter((e) => !e.typeContrat || e.typeContrat === 'CDI').length;
      const rhCddCount = activeEmps.filter((e) => e.typeContrat === 'CDD').length;
      const rhOtherContractCount = Math.max(0, activeEmps.length - rhCdiCount - rhCddCount);
      const ymPrefix = `${targetYear}-${String(currentMonth).padStart(2, '0')}`;
      const rhEntriesThisMonth = employees.filter((e) => String(e.dateEmbauche || '').startsWith(ymPrefix)).length;
      const rhExitsThisMonth = employees.filter(
        (e) =>
          (e.statut === 'INACTIF' || e.statut === 'SORTI') &&
          String(e.dateFinContrat || '').startsWith(ymPrefix),
      ).length;
      const rhExpiringContractsCount = activeEmps.filter((e) => {
        if (e.typeContrat !== 'CDD' || !e.dateFinContrat) return false;
        const endMs = new Date(e.dateFinContrat).getTime();
        if (Number.isNaN(endMs)) return false;
        return Math.ceil((endMs - currentNow.getTime()) / (1000 * 60 * 60 * 24)) <= 30;
      }).length;
      const rhDraftBulletins = bulletins.filter((b) => b.status === 'BROUILLON');
      const rhMonthDrafts = monthBulletins.filter((b) => b.status === 'BROUILLON').length;
      const rhValidatedBulletinsCount = monthBulletins.filter((b) => b.status === 'VALIDE').length;
      const rhPaidBulletinsCount = monthBulletins.filter((b) => b.status === 'PAYE').length;
      const rhPayrollStatus: WorkspaceStats['rhPayrollStatus'] =
        activeEmps.length > 0 && monthBulletins.length >= activeEmps.length && rhMonthDrafts === 0
          ? rhPaidBulletinsCount === monthBulletins.length
            ? 'CLOTUREE'
            : 'PRETE'
          : rhMonthDrafts > 0
            ? 'A_VALIDER'
            : 'EN_PREPARATION';

      const dayOfMonth = currentNow.getDate();
      const cnpsTargetDate =
        dayOfMonth <= 15
          ? new Date(currentNow.getFullYear(), currentNow.getMonth(), 15)
          : new Date(currentNow.getFullYear(), currentNow.getMonth() + 1, 15);
      const rhCnpsDueDays = Math.max(
        0,
        Math.ceil((cnpsTargetDate.getTime() - currentNow.getTime()) / (1000 * 60 * 60 * 24)),
      );
      const rhCnpsDueLabel = `15 ${cnpsTargetDate.toLocaleDateString('fr-FR', { month: 'long' })}`;
      const rhMissingCnpsCount = activeEmps.filter((e) => !e.numeroCNSS || !String(e.numeroCNSS).trim()).length;
      const rhTotalCongesRestants = activeEmps.reduce(
        (s, e) => s + Math.max(0, Number(e.congesAcquis ?? 0) - Number(e.congesPris ?? 0)),
        0,
      );
      const acsValidUntil = company?.acsStatus?.validUntil;
      const acsDaysLeft = acsValidUntil
        ? Math.ceil((new Date(acsValidUntil).getTime() - currentNow.getTime()) / (1000 * 60 * 60 * 24))
        : null;
      const rhAcsState: WorkspaceStats['rhAcsState'] = !acsValidUntil
        ? 'NON_RENSEIGNEE'
        : acsDaysLeft !== null && acsDaysLeft < 0
          ? 'EXPIREE'
          : acsDaysLeft !== null && acsDaysLeft <= 10
            ? 'BIENTOT_EXPIREE'
            : 'VALIDE';
      const rhSocialAlertsCount =
        (activeEmps.length > 0 ? 1 : 0) + // Déclaration CNPS / IRPP du 15
        rhMissingCnpsCount +
        rhExpiringContractsCount +
        (rhAcsState === 'EXPIREE' || rhAcsState === 'NON_RENSEIGNEE' ? 1 : 0);

      const empById = new Map<string, (typeof employees)[number]>(
        employees.map((e) => [e.id, e] as const),
      );
      const monthNamesShort = [
        'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
        'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
      ];
      const rhRecentActivities: WorkspaceStats['rhRecentActivities'] = [
        ...bulletins.slice(0, 4).map((b: any) => {
          const emp = empById.get(b.employeeId);
          const empLabel = emp?.nom || b.employeeName || 'Salarié';
          const mLabel = monthNamesShort[Math.max(0, (Number(b.periodMonth) || 1) - 1)] || '';
          const statusLabel =
            b.status === 'PAYE' ? 'Payé' : b.status === 'VALIDE' ? 'Validé' : 'Brouillon';
          return {
            id: `rh-bul-${b.id}`,
            date: String(b.updatedAt || b.createdAt || `${b.periodYear}-${String(b.periodMonth).padStart(2, '0')}-01`).slice(0, 10),
            badge: 'PAIE',
            label: `Bulletin ${empLabel} — ${mLabel} ${b.periodYear}`,
            meta: fmt(Number(b.brut ?? b.net ?? 0)),
            status: statusLabel,
            statusTone: (b.status === 'BROUILLON' ? 'amber' : 'green') as 'green' | 'amber',
            module: 'paie' as ModuleId,
            subTab: 'bulletins',
          };
        }),
        ...activeEmps.slice(0, 2).map((e) => ({
          id: `rh-emp-${e.id}`,
          date: String(e.dateEmbauche || today).slice(0, 10),
          badge: e.typeContrat || 'CDI',
          label: `Dossier ${e.nom} (${e.poste})`,
          meta: e.numeroCNSS ? `CNPS ${e.numeroCNSS}` : 'CNPS à compléter',
          status: e.numeroCNSS ? 'Actif' : 'CNPS manquante',
          statusTone: (e.numeroCNSS ? 'blue' : 'rose') as 'blue' | 'rose',
          module: 'paie' as ModuleId,
          subTab: 'employes',
        })),
        ...(company?.acsStatus?.validUntil
          ? [
              {
                id: 'rh-acs-status',
                date: String(company.acsStatus.issueDate || today).slice(0, 10),
                badge: 'CNPS',
                label: `Attestation de Conformité Sociale (ACS${company.acsStatus.reference ? ` #${company.acsStatus.reference}` : ''})`,
                meta: `Valable jusqu’au ${company.acsStatus.validUntil}`,
                status: rhAcsState === 'EXPIREE' ? 'Expirée' : 'Conforme',
                statusTone: (rhAcsState === 'EXPIREE' ? 'rose' : 'green') as 'rose' | 'green',
                module: 'paie' as ModuleId,
                subTab: 'declarations',
              },
            ]
          : []),
      ]
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 5);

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

      const linkedGedCount = docs.filter((d) => Boolean(d.linkedPieceNumber)).length;
      const unlinkedGedCount = docs.length - linkedGedCount;

      const recentOps = [
        ...entries.slice(0, 4).map((e: any) => ({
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
        ...invoices.slice(0, 2).map((inv: any) => ({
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
        .slice(0, 4);

      setStats({
        ca,
        resultatNet,
        margePct,
        totalTreso,
        banqueSolde,
        caisseSolde,
        entriesCountYear: yearEntries.length,
        entriesTodayCount,
        validatedEntriesYear,
        draftEntriesYear,
        entriesCountAll: entries.length,
        activeAccountsCount: balance.length,
        totalBalDebit,
        totalBalCredit,
        balanceBalanced: balanceGap < 1,
        balanceGap,
        draftInvoiceIds: draftInvoices.map((i) => i.id),
        draftInvoicesCount: draftInvoices.length,
        validatedInvoicesCount,
        validatedSalesTotal,
        clientsCount: clients.length,
        pendingOrdersCount: commandes.filter((c) => c.status === 'BROUILLON' || c.status === 'CONFIRMEE').length,
        overdueSalesTotal: unpaidSales.reduce((s, i) => s + Math.max(0, (i.totalTTC || 0) - (i.amountPaid || 0)), 0),
        overdueSalesCount: unpaidSales.length,
        overduePurchasesTotal: unpaidPurchases.reduce((s, i) => s + Math.max(0, (i.totalTTC || 0) - (i.amountPaid || 0)), 0),
        overduePurchasesCount: unpaidPurchases.length,
        gedCount: docs.length,
        linkedGedCount,
        unlinkedGedCount,
        tvaCollectee: Number((fiscalDecl as any)?.tvaCollectee ?? 0),
        tvaDeductible: Number((fiscalDecl as any)?.tvaDeductible ?? 0),
        tvaNette: Number((fiscalDecl as any)?.tvaNette ?? (fiscalDecl as any)?.netVat ?? 0),
        airTotal: Number((fiscalDecl as any)?.totalAir ?? (fiscalDecl as any)?.airRetenu ?? 0),
        anomaliesCount: anomaliesRes?.anomalies?.length ?? 0,
        stockValue: Number((stockSynthese as any)?.valeurTotale ?? (stockSynthese as any)?.totalValue ?? 0),
        outOfStockCount: stockArticles.filter((a) => (Number(a.etat?.quantite) || 0) <= 0).length,
        activeImmosCount: immobilisations.filter((im) => im.status === 'ACTIVE').length,
        activeEmployeesCount: activeEmps.length,
        payrollGrossMonth,
        payrollNetMonth,
        draftBulletinsCount: rhDraftBulletins.length,
        rhDraftBulletinIds: rhDraftBulletins.map((b) => b.id),
        rhCdiCount,
        rhCddCount,
        rhOtherContractCount,
        rhEntriesThisMonth,
        rhExitsThisMonth,
        rhExpiringContractsCount,
        rhMonthBulletinsCount: monthBulletins.length,
        rhValidatedBulletinsCount,
        rhPaidBulletinsCount,
        rhPayrollStatus,
        rhCnpsDueDays,
        rhCnpsDueLabel,
        rhMissingCnpsCount,
        rhTotalCongesRestants,
        rhAcsState,
        rhSocialAlertsCount,
        rhRecentActivities,
        budgetTotal,
        budgetRealized,
        overBudgetCount,
        businessPlansCount: businessPlans.length,
        usersCount: Math.max(usersList.length, 1),
        recentOps,
      });
      setLastSyncedTime(
        new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspaceStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePoste, activeYear, company?.id, user?.role]);

  // Rafraîchit automatiquement les chiffres « Ma Journée » quand l'utilisateur revient sur l'appareil
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadWorkspaceStats(true);
      }
    };
    window.addEventListener('focus', handleVisibility);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleVisibility);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePoste, activeYear, company?.id, user?.role]);

  const handleValidateAllDraftInvoices = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!stats || stats.draftInvoiceIds.length === 0 || validatingAllInvoices) return;
    setValidatingAllInvoices(true);
    setActionBanner(null);
    let okCount = 0;
    try {
      for (const id of stats.draftInvoiceIds) {
        await api.validateInvoice(id);
        okCount++;
      }
      setActionBanner({
        type: 'success',
        text: `${okCount} facture(s) en brouillon validée(s) et comptabilisée(s) en journal.`,
      });
      await loadWorkspaceStats();
      onRefreshData?.();
    } catch {
      setActionBanner({
        type: 'error',
        text:
          okCount > 0
            ? `${okCount} facture(s) validée(s), mais une facture restante nécessite une vérification dans Facturation.`
            : 'Impossible de valider automatiquement ces factures. Ouvrez Facturation pour vérifier les lignes.',
      });
    } finally {
      setValidatingAllInvoices(false);
    }
  };

  const handleValidateAllDraftBulletins = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!stats || stats.rhDraftBulletinIds.length === 0 || validatingAllBulletins) return;
    setValidatingAllBulletins(true);
    setActionBanner(null);
    let okCount = 0;
    try {
      for (const id of stats.rhDraftBulletinIds) {
        await api.validerBulletin(id);
        okCount++;
      }
      setActionBanner({
        type: 'success',
        text: `${okCount} bulletin(s) de paie validé(s) et prêt(s) au règlement.`,
      });
      await loadWorkspaceStats();
      onRefreshData?.();
    } catch {
      setActionBanner({
        type: 'error',
        text:
          okCount > 0
            ? `${okCount} bulletin(s) validé(s), mais un bulletin restant nécessite une vérification dans Paie.`
            : 'Impossible de valider automatiquement ces bulletins. Ouvrez Paie → Bulletins pour vérifier.',
      });
    } finally {
      setValidatingAllBulletins(false);
    }
  };

  // ── Partitionnement chronologique des tâches : 1. Urgences (critiques) / 2. À valider (warning + info)
  const visibleTasks = showDismissed ? tasks : tasks.filter((t) => !dismissedIds.includes(t.id));
  const activeTasks = tasks.filter((t) => !dismissedIds.includes(t.id));
  const urgentTasks = visibleTasks.filter((t) => t.severity === 'critical');
  const activeUrgentCount = activeTasks.filter((t) => t.severity === 'critical').length;
  const toValidateTasks = visibleTasks.filter((t) => t.severity !== 'critical');
  const doneCount = tasks.filter((t) => dismissedIds.includes(t.id)).length;
  const totalTasks = tasks.length;
  const progressPct = totalTasks > 0 ? Math.round((doneCount / totalTasks) * 100) : 100;

  const canCloseDay = activeUrgentCount === 0;

  const handleToggleCloseDay = () => {
    if (!canCloseDay && !dayClosedAt) return;
    if (dayClosedAt) {
      setDayClosedAt(null);
      persistDailyState(dismissedIds, null);
      return;
    }
    const stamp = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    setDayClosedAt(stamp);
    persistDailyState(dismissedIds, stamp);
  };

  // ── Bandeau « Cap du jour » : 3 indicateurs clés maximum (1 seule ligne) ──
  const capIndicators: CapIndicator[] = (() => {
    if (!stats) return [];
    switch (activePoste) {
      case 'comptable':
        return [
          {
            label: `Écritures ${activeYear}`,
            value: String(stats.entriesCountYear),
            detail: `${stats.validatedEntriesYear} validée(s) · ${stats.draftEntriesYear} brouillon`,
            tone: stats.draftEntriesYear > 0 ? 'blue' : 'neutral',
            module: 'accounting',
            subTab: 'journaux',
          },
          {
            label: 'À corriger',
            value: activeUrgentCount > 0 ? `${activeUrgentCount} critique${activeUrgentCount > 1 ? 's' : ''}` : 'Aucune',
            detail: activeUrgentCount > 0 ? 'Bloquantes avant clôture' : 'Aucune anomalie critique',
            tone: activeUrgentCount > 0 ? 'red' : 'green',
            module: 'accounting',
            subTab: 'controles',
          },
          {
            label: 'Balance',
            value: stats.balanceBalanced ? 'Équilibrée' : `Écart ${fmt(stats.balanceGap)}`,
            detail: stats.balanceBalanced
              ? `${stats.activeAccountsCount} comptes · D = C`
              : `Contrôler (${stats.activeAccountsCount} comptes)`,
            tone: stats.balanceBalanced ? 'green' : 'amber',
            module: 'accounting',
            subTab: 'balance',
          },
        ];
      case 'tresorier':
        return [
          {
            label: 'Trésorerie nette',
            value: fmt(stats.totalTreso),
            detail: `Banque ${fmt(stats.banqueSolde)} · Caisse ${fmt(stats.caisseSolde)}`,
            tone: stats.totalTreso >= 0 ? 'green' : 'red',
            module: 'treasury',
            subTab: 2,
          },
          {
            label: 'À corriger',
            value: activeUrgentCount > 0 ? `${activeUrgentCount} critique${activeUrgentCount > 1 ? 's' : ''}` : 'Aucune',
            detail: `${stats.overdueSalesCount} encaissement(s) en retard`,
            tone: activeUrgentCount > 0 ? 'red' : 'green',
            module: 'clients',
          },
          {
            label: 'Fournisseurs échus',
            value: fmt(stats.overduePurchasesTotal),
            detail: `${stats.overduePurchasesCount} facture(s) à régler`,
            tone: stats.overduePurchasesCount > 0 ? 'amber' : 'green',
            module: 'suppliers',
          },
        ];
      case 'fiscaliste':
        return [
          {
            label: 'TVA Nette (444)',
            value: fmt(stats.tvaNette),
            detail: `Collectée ${fmt(stats.tvaCollectee)} / Déductible ${fmt(stats.tvaDeductible)}`,
            tone: stats.tvaNette > 0 ? 'amber' : 'green',
            module: 'fiscalite',
            subTab: 1,
          },
          {
            label: 'Retenues AIR',
            value: fmt(stats.airTotal),
            detail: 'Acompte impôt sur revenu',
            tone: 'blue',
            module: 'fiscalite',
            subTab: 1,
          },
          {
            label: 'Balance',
            value: stats.balanceBalanced ? 'Équilibrée' : `Écart ${fmt(stats.balanceGap)}`,
            detail: 'Contrôle avant déclaration DSF',
            tone: stats.balanceBalanced ? 'green' : 'amber',
            module: 'accounting',
            subTab: 'balance',
          },
        ];
      case 'commercial':
        return [
          {
            label: 'Ventes validées TTC',
            value: fmt(stats.validatedSalesTotal),
            detail: `${stats.clientsCount} clients · ${stats.draftInvoicesCount} brouillon(s)`,
            tone: 'blue',
            module: 'invoicing',
          },
          {
            label: 'Créances échues',
            value: fmt(stats.overdueSalesTotal),
            detail: `${stats.overdueSalesCount} facture(s) à relancer`,
            tone: stats.overdueSalesCount > 0 ? 'red' : 'green',
            module: 'clients',
          },
          {
            label: 'Commandes en cours',
            value: String(stats.pendingOrdersCount),
            detail: 'À confirmer ou facturer',
            tone: stats.pendingOrdersCount > 0 ? 'amber' : 'green',
            module: 'commandes',
          },
        ];
      case 'stocks':
        return [
          {
            label: 'Valeur stock (CUMP)',
            value: fmt(stats.stockValue),
            detail: `${stats.activeImmosCount} immobilisation(s) active(s)`,
            tone: 'blue',
            module: 'stocks',
          },
          {
            label: 'Ruptures de stock',
            value: String(stats.outOfStockCount),
            detail: stats.outOfStockCount > 0 ? 'Réapprovisionnement urgent' : 'Aucune rupture',
            tone: stats.outOfStockCount > 0 ? 'red' : 'green',
            module: 'stocks',
          },
          {
            label: 'Dettes échues',
            value: fmt(stats.overduePurchasesTotal),
            detail: `${stats.overduePurchasesCount} facture(s) fournisseur`,
            tone: stats.overduePurchasesCount > 0 ? 'amber' : 'green',
            module: 'suppliers',
          },
        ];
      case 'rh': {
        const payrollBadgeMap: Record<WorkspaceStats['rhPayrollStatus'], { label: string; tone: CapIndicator['tone'] }> = {
          CLOTUREE: { label: 'Clôturée', tone: 'green' },
          PRETE: { label: 'Prête', tone: 'green' },
          A_VALIDER: { label: 'À valider', tone: 'amber' },
          EN_PREPARATION: { label: 'En préparation', tone: 'blue' },
        };
        const payrollBadge = payrollBadgeMap[stats.rhPayrollStatus];
        const contractBreakdown = [
          stats.rhCdiCount > 0 ? `${stats.rhCdiCount} CDI` : null,
          stats.rhCddCount > 0 ? `${stats.rhCddCount} CDD` : null,
          stats.rhOtherContractCount > 0 ? `${stats.rhOtherContractCount} autre(s)` : null,
        ]
          .filter(Boolean)
          .join(' · ');

        return [
          {
            label: 'Effectif actif',
            value: String(stats.activeEmployeesCount),
            detail: contractBreakdown || 'Aucun salarié actif enregistré',
            tone: 'blue',
            badgeLabel: stats.activeEmployeesCount > 0 ? 'Registre actif' : 'À configurer',
            module: 'paie',
            subTab: 'employes',
          },
          {
            label: 'Mouvements du mois',
            value: `${stats.rhEntriesThisMonth} entrée · ${stats.rhExitsThisMonth} sortie`,
            detail:
              stats.rhExpiringContractsCount > 0
                ? `${stats.rhExpiringContractsCount} contrat(s) CDD à renouveler`
                : 'Aucun contrat à échéance sous 30 j',
            tone: stats.rhExpiringContractsCount > 0 ? 'amber' : 'neutral',
            badgeLabel: stats.rhExpiringContractsCount > 0 ? 'À renouveler' : undefined,
            module: 'paie',
            subTab: 'contrats',
          },
          {
            label: 'Paie du mois',
            value: fmt(stats.payrollNetMonth),
            detail:
              stats.draftBulletinsCount > 0
                ? `${stats.draftBulletinsCount} bulletin(s) en brouillon · Brut ${fmt(stats.payrollGrossMonth)}`
                : `0 bulletin à valider · Brut ${fmt(stats.payrollGrossMonth)}`,
            tone: payrollBadge.tone,
            badgeLabel: payrollBadge.label,
            module: 'paie',
            subTab: 'bulletins',
          },
          {
            label: 'Alertes sociales',
            value:
              stats.activeEmployeesCount > 0
                ? `CNPS avant le ${stats.rhCnpsDueLabel}`
                : 'Aucune alerte',
            detail:
              stats.rhMissingCnpsCount > 0
                ? `${stats.rhMissingCnpsCount} N° CNPS manquant(s) · Échéance J-${stats.rhCnpsDueDays}`
                : `CNPS, IRPP + CAC & CFC/FNE (J-${stats.rhCnpsDueDays})`,
            tone: stats.rhMissingCnpsCount > 0 || stats.rhCnpsDueDays <= 5 || stats.rhAcsState === 'EXPIREE' ? 'red' : 'amber',
            badgeLabel:
              stats.rhMissingCnpsCount > 0 || stats.rhAcsState === 'EXPIREE'
                ? 'Urgent'
                : `J-${stats.rhCnpsDueDays}`,
            module: 'paie',
            subTab: 'declarations',
          },
        ];
      }
      case 'controleur':
        return [
          {
            label: `Budget ${activeYear}`,
            value: fmt(stats.budgetTotal),
            detail: `Réalisé : ${fmt(stats.budgetRealized)}`,
            tone: 'blue',
            module: 'budget',
          },
          {
            label: 'Dépassements (> 20 %)',
            value: String(stats.overBudgetCount),
            detail: stats.overBudgetCount > 0 ? 'Lignes en dérive' : 'Budget maîtrisé',
            tone: stats.overBudgetCount > 0 ? 'red' : 'green',
            module: 'budget',
          },
          {
            label: 'Résultat Net',
            value: fmt(stats.resultatNet),
            detail: `Marge nette : ${stats.margePct} %`,
            tone: stats.resultatNet >= 0 ? 'green' : 'amber',
            module: 'financial-analysis',
          },
        ];
      case 'admin':
        return [
          {
            label: 'Utilisateurs RBAC',
            value: String(stats.usersCount),
            detail: `${Math.max(companies.length, 1)} entreprise(s) gérée(s)`,
            tone: 'blue',
            module: 'auth',
            subTab: 'users',
          },
          {
            label: 'GED archivée',
            value: `${stats.gedCount} pièces`,
            detail: `${stats.linkedGedCount} rattachée(s) · ${stats.unlinkedGedCount} à classer`,
            tone: 'neutral',
            module: 'documents',
          },
          {
            label: `Exercice ${activeYear}`,
            value: company?.isExerciceClosed ? 'Clôturé' : 'Ouvert',
            detail: company?.rccm && company?.nif ? 'Fiche légale complète' : 'RCCM / NIF à compléter',
            tone: company?.rccm && company?.nif ? 'green' : 'amber',
            module: 'admin',
          },
        ];
      case 'cabinet':
        return [
          {
            label: 'Dossiers cabinet',
            value: String(Math.max(companies.length, 1)),
            detail: `${stats.validatedEntriesYear} validées · ${stats.draftEntriesYear} brouillard`,
            tone: 'blue',
            module: 'admin',
          },
          {
            label: 'Anomalies révision',
            value: String(stats.anomaliesCount),
            detail: stats.anomaliesCount > 0 ? 'Points à contrôler' : 'Aucune anomalie',
            tone: stats.anomaliesCount > 0 ? 'red' : 'green',
            module: 'accounting',
            subTab: 'controles',
          },
          {
            label: 'Balance OHADA',
            value: stats.balanceBalanced ? 'Équilibrée' : `Écart ${fmt(stats.balanceGap)}`,
            detail: `${stats.activeAccountsCount} comptes actifs`,
            tone: stats.balanceBalanced ? 'green' : 'amber',
            module: 'accounting',
            subTab: 'balance',
          },
        ];
      case 'dirigeant':
      default:
        return [
          {
            label: `Chiffre d’affaires`,
            value: fmt(stats.ca),
            detail: `Résultat net : ${fmt(stats.resultatNet)} (${stats.margePct} %)`,
            tone: stats.resultatNet >= 0 ? 'green' : 'amber',
            module: 'dashboard',
          },
          {
            label: 'Trésorerie globale',
            value: fmt(stats.totalTreso),
            detail: `Banque ${fmt(stats.banqueSolde)}`,
            tone: stats.totalTreso >= 0 ? 'blue' : 'red',
            module: 'treasury',
            subTab: 9,
          },
          {
            label: 'Alertes prioritaires',
            value: activeUrgentCount > 0 ? `${activeUrgentCount} critique${activeUrgentCount > 1 ? 's' : ''}` : 'Aucune',
            detail: `${stats.overdueSalesCount} créance(s) en retard`,
            tone: activeUrgentCount > 0 ? 'red' : 'green',
            module: 'clients',
          },
        ];
    }
  })();

  // ── Colonne droite : 4 groupes logiques métier par cycle ──────────────────
  const toolGroups: ToolGroup[] = (() => {
    const balDot: 'green' | 'red' = stats?.balanceBalanced === false ? 'red' : 'green';
    const gedBadge = stats ? `${stats.gedCount} pièce${stats.gedCount > 1 ? 's' : ''}` : undefined;
    const draftInvBadge = stats && stats.draftInvoicesCount > 0 ? `${stats.draftInvoicesCount} brouillon` : undefined;

    if (activePoste === 'comptable' || activePoste === 'cabinet') {
      return [
        {
          number: '1',
          title: 'Saisie & Journaux',
          items: [
            {
              label: 'Journaux auxiliaires',
              hint: 'Ventes, Achats, Banque, Caisse, OD',
              icon: <BookOpenCheck className="w-4 h-4 text-blue-600" />,
              module: 'accounting',
              subTab: 'journaux',
            },
            {
              label: 'Saisie & IA SYSCOHADA',
              hint: 'Écriture guidée ou scan OCR',
              icon: <Sparkles className="w-4 h-4 text-violet-600" />,
              module: 'accounting',
              subTab: 'saisie',
            },
          ],
        },
        {
          number: '2',
          title: 'Contrôles du jour',
          items: [
            {
              label: 'Balance & Grand Livre',
              hint: stats?.balanceBalanced ? 'Équilibrée' : `Écart ${fmt(stats?.balanceGap || 0)}`,
              icon: <Scale className="w-4 h-4 text-indigo-600" />,
              module: 'accounting',
              subTab: 'balance',
              statusDot: balDot,
            },
            {
              label: 'Plan comptable',
              hint: 'Référentiel SYSCOHADA Révisé',
              icon: <FileSpreadsheet className="w-4 h-4 text-emerald-600" />,
              module: 'accounting',
              subTab: 'plan',
            },
          ],
        },
        {
          number: '3',
          title: 'Facturation & GED',
          items: [
            {
              label: 'Facturation & Validation',
              hint: 'Valider les brouillons en journal',
              icon: <FileClock className="w-4 h-4 text-amber-600" />,
              module: 'invoicing',
              badge: draftInvBadge,
            },
            {
              label: 'GED & Pièces archivées',
              hint: stats && stats.unlinkedGedCount > 0 ? `${stats.unlinkedGedCount} à affecter` : 'Justificatifs classés',
              icon: <FolderOpen className="w-4 h-4 text-rose-600" />,
              module: 'documents',
              badge: gedBadge,
            },
          ],
        },
        {
          number: '4',
          title: 'Clôture & obligations OHADA',
          items: [
            {
              label: 'Échéances fiscales / sociales',
              hint: 'TVA, AIR, CNSS, DSF',
              icon: <Calendar className="w-4 h-4 text-orange-600" />,
              module: 'fiscalite',
              subTab: 10,
            },
            {
              label: 'Préparation clôture mensuelle',
              hint: 'Contrôles, états financiers & arrêté',
              icon: <ShieldCheck className="w-4 h-4 text-slate-700" />,
              module: 'accounting',
              subTab: 'cloture',
            },
          ],
        },
      ];
    }

    // 4 groupes adaptés aux autres postes
    switch (activePoste) {
      case 'tresorier':
        return [
          {
            number: '1',
            title: 'Positions bancaires',
            items: [
              { label: 'Banques & Caisses', hint: 'Comptes 521 / 552 / 571', icon: <Landmark className="w-4 h-4 text-emerald-600" />, module: 'treasury', subTab: 2 },
              { label: 'Rapprochement bancaire', hint: 'Import relevé & pointage', icon: <RefreshCw className="w-4 h-4 text-teal-600" />, module: 'treasury', subTab: 8 },
            ],
          },
          {
            number: '2',
            title: 'Prévisions Cash-Flow',
            items: [
              { label: 'Prévisions 30 / 60 / 90 jours', hint: 'Tensions & liquidité', icon: <TrendingUp className="w-4 h-4 text-blue-600" />, module: 'treasury', subTab: 9 },
            ],
          },
          {
            number: '3',
            title: 'Encaissements & Décaissements',
            items: [
              { label: 'Clients & Créances', hint: 'Relances & recouvrement', icon: <Users className="w-4 h-4 text-amber-600" />, module: 'clients' },
              { label: 'Fournisseurs & Dettes', hint: 'Échéancier paiements', icon: <Truck className="w-4 h-4 text-rose-600" />, module: 'suppliers' },
            ],
          },
          {
            number: '4',
            title: 'Justificatifs',
            items: [
              { label: 'GED & Relevés bancaires', hint: 'Pièces archivées', icon: <FolderOpen className="w-4 h-4 text-violet-600" />, module: 'documents', badge: gedBadge },
            ],
          },
        ];
      case 'fiscaliste':
        return [
          {
            number: '1',
            title: 'Déclarations TVA & AIR',
            items: [
              { label: 'Déclarations mensuelles', hint: 'TVA 443 / 445 & AIR', icon: <FileClock className="w-4 h-4 text-amber-600" />, module: 'fiscalite', subTab: 1 },
              { label: 'Contrôle TVA détaillée', hint: 'Bases taxables', icon: <FileSpreadsheet className="w-4 h-4 text-orange-600" />, module: 'fiscalite', subTab: 3 },
            ],
          },
          {
            number: '2',
            title: 'Calendrier & Échéances',
            items: [
              { label: 'Calendrier fiscal OHADA', hint: 'TVA, IS/IMF, DSF', icon: <Calendar className="w-4 h-4 text-rose-600" />, module: 'fiscalite', subTab: 10 },
            ],
          },
          {
            number: '3',
            title: 'Comptabilité & États',
            items: [
              { label: 'Balance & Grand Livre', hint: 'Comptes fiscaux classe 44', icon: <Scale className="w-4 h-4 text-indigo-600" />, module: 'accounting', subTab: 'balance', statusDot: balDot },
              { label: 'États financiers OHADA', hint: 'Liasse DSF annuelle', icon: <BarChart3 className="w-4 h-4 text-blue-600" />, module: 'reports', subTab: 2 },
            ],
          },
          {
            number: '4',
            title: 'Dossier fiscal',
            items: [
              { label: 'GED & Quittances fiscales', hint: 'Archives justificatives', icon: <FolderOpen className="w-4 h-4 text-violet-600" />, module: 'documents', badge: gedBadge },
            ],
          },
        ];
      case 'commercial':
        return [
          {
            number: '1',
            title: 'Facturation',
            items: [
              { label: 'Facturation & Avoirs', hint: 'Émettre, valider & PDF', icon: <FileSpreadsheet className="w-4 h-4 text-sky-600" />, module: 'invoicing', badge: draftInvBadge },
            ],
          },
          {
            number: '2',
            title: 'Commandes & Livraisons',
            items: [
              { label: 'Bons de commande & BL', hint: 'Suivi livraisons', icon: <ShoppingCart className="w-4 h-4 text-indigo-600" />, module: 'commandes' },
            ],
          },
          {
            number: '3',
            title: 'Portefeuille clients',
            items: [
              { label: 'Clients & Créances', hint: 'Plafonds & relances', icon: <Users className="w-4 h-4 text-blue-600" />, module: 'clients' },
            ],
          },
          {
            number: '4',
            title: 'Pièces commerciales',
            items: [
              { label: 'GED Factures & Contrats', hint: 'Archives clients', icon: <FolderOpen className="w-4 h-4 text-amber-600" />, module: 'documents', badge: gedBadge },
            ],
          },
        ];
      case 'stocks':
        return [
          {
            number: '1',
            title: 'Inventaire & CUMP',
            items: [
              { label: 'Stocks & Mouvements', hint: 'Ruptures & valorisation', icon: <Package className="w-4 h-4 text-teal-600" />, module: 'stocks' },
            ],
          },
          {
            number: '2',
            title: 'Achats & Fournisseurs',
            items: [
              { label: 'Fournisseurs & Dettes', hint: 'Soldes & échéances', icon: <Truck className="w-4 h-4 text-amber-600" />, module: 'suppliers' },
              { label: 'Commandes & Réceptions', hint: 'Suivi livraisons achats', icon: <ShoppingCart className="w-4 h-4 text-blue-600" />, module: 'commandes' },
            ],
          },
          {
            number: '3',
            title: 'Actifs & Immobilisations',
            items: [
              { label: 'Registre immobilisations', hint: 'Amortissements & cessions', icon: <Building2 className="w-4 h-4 text-indigo-600" />, module: 'immobilisations' },
            ],
          },
          {
            number: '4',
            title: 'Justificatifs achats',
            items: [
              { label: 'GED Factures fournisseurs', hint: 'Bons & pièces archivées', icon: <FolderOpen className="w-4 h-4 text-rose-600" />, module: 'documents', badge: gedBadge },
            ],
          },
        ];
      case 'rh': {
        const acsBadge =
          stats?.rhAcsState === 'VALIDE'
            ? 'Valide'
            : stats?.rhAcsState === 'EXPIREE'
              ? 'Expirée'
              : stats?.rhAcsState === 'BIENTOT_EXPIREE'
                ? 'À renouveler'
                : 'À saisir';
        const acsDot: 'green' | 'red' | 'amber' =
          stats?.rhAcsState === 'VALIDE'
            ? 'green'
            : stats?.rhAcsState === 'EXPIREE'
              ? 'red'
              : 'amber';
        return [
          {
            number: '1',
            title: 'Paie & Personnel',
            items: [
              {
                label: 'Salaires & Bulletins',
                hint: 'Brut, CNPS / CAC / IRPP, Net & Art. 69',
                icon: <Users2 className="w-4 h-4 text-pink-600" />,
                module: 'paie',
                subTab: 'bulletins',
                badge: stats && stats.draftBulletinsCount > 0 ? `${stats.draftBulletinsCount} brouillon` : undefined,
              },
              {
                label: 'Registre du personnel',
                hint: 'Entrées, sorties, matricules & N° CNPS',
                icon: <Users className="w-4 h-4 text-blue-600" />,
                module: 'paie',
                subTab: 'employes',
                badge: stats ? `${stats.activeEmployeesCount} actif${stats.activeEmployeesCount > 1 ? 's' : ''}` : undefined,
              },
              {
                label: 'Congés & Absences',
                hint: 'Soldes acquis/pris, congés & présences',
                icon: <Calendar className="w-4 h-4 text-teal-600" />,
                module: 'paie',
                subTab: 'conges',
                badge: stats && stats.rhTotalCongesRestants > 0 ? `${stats.rhTotalCongesRestants} j` : undefined,
              },
            ],
          },
          {
            number: '2',
            title: 'Obligations sociales & fiscales',
            items: [
              {
                label: 'Déclarations mensuelles',
                hint: 'Bordereaux CNPS, DGI (IRPP + CAC), CFC & FNE',
                icon: <FileSpreadsheet className="w-4 h-4 text-amber-600" />,
                module: 'paie',
                subTab: 'declarations',
                statusDot: stats && stats.rhCnpsDueDays <= 5 ? 'red' : 'amber',
                badge: stats ? `J-${stats.rhCnpsDueDays}` : undefined,
              },
              {
                label: 'Attestation de Conformité Sociale (ACS)',
                hint: 'Statut CNPS, QR code & renouvellement',
                icon: <ShieldCheck className="w-4 h-4 text-emerald-600" />,
                module: 'paie',
                subTab: 'declarations',
                statusDot: acsDot,
                badge: acsBadge,
              },
              {
                label: 'Calendrier social & fiscal',
                hint: 'Échéances CNPS, IRPP, CFC & FNE (15 du mois)',
                icon: <FileClock className="w-4 h-4 text-orange-600" />,
                module: 'fiscalite',
                subTab: 10,
              },
            ],
          },
          {
            number: '3',
            title: 'Administration RH & Archives',
            items: [
              {
                label: 'Attestations & Certificats',
                hint: 'Certificat de travail, salaire & solde tout compte',
                icon: <Award className="w-4 h-4 text-violet-600" />,
                module: 'paie',
                subTab: 'contrats',
              },
              {
                label: 'Dossiers du personnel & Contrats',
                hint: 'CDI / CDD, CNI, CNPS, avenants & échéances',
                icon: <Briefcase className="w-4 h-4 text-indigo-600" />,
                module: 'paie',
                subTab: 'contrats',
                badge: stats && stats.rhExpiringContractsCount > 0 ? `${stats.rhExpiringContractsCount} alerte` : undefined,
              },
              {
                label: 'GED Bulletins & Contrats',
                hint: 'Pièces RH & justificatifs archivés',
                icon: <FolderOpen className="w-4 h-4 text-rose-600" />,
                module: 'documents',
                badge: gedBadge,
              },
            ],
          },
          {
            number: '4',
            title: 'Contrôle & Pilotage RH',
            items: [
              {
                label: 'Vérifier les écritures SA',
                hint: 'Paie comptabilisée, contrôle comptes 661 / 421 / 431',
                icon: <BookOpenCheck className="w-4 h-4 text-indigo-600" />,
                module: 'accounting',
                subTab: 'journaux',
              },
              {
                label: 'Tableau de bord social',
                hint: 'Masse salariale, coût employeur & congés',
                icon: <BarChart3 className="w-4 h-4 text-blue-600" />,
                module: 'paie',
                subTab: 'bulletins',
              },
              {
                label: 'Audit conformité Code du travail',
                hint: 'Barèmes CNPS/IRPP, affichages & registres',
                icon: <ClipboardCheck className="w-4 h-4 text-slate-700" />,
                module: 'paie',
                subTab: 'parametres',
              },
            ],
          },
        ];
      }
      case 'admin':
        return [
          {
            number: '1',
            title: 'Clés & Sécurité',
            items: [
              { label: 'Clés de sécurité par poste', hint: 'Définir / générer les clés', icon: <Lock className="w-4 h-4 text-blue-600" />, module: 'auth', subTab: 'security' },
              { label: 'Utilisateurs & Rôles RBAC', hint: 'Permissions & accès', icon: <Users className="w-4 h-4 text-indigo-600" />, module: 'auth', subTab: 'users' },
            ],
          },
          {
            number: '2',
            title: 'Paramètres société',
            items: [
              { label: 'Fiche entreprise & Exercice', hint: 'RCCM, NIF, logo, clôture', icon: <Settings className="w-4 h-4 text-slate-700" />, module: 'admin' },
            ],
          },
          {
            number: '3',
            title: 'Conformité & Audit',
            items: [
              { label: 'Piste d’audit complète', hint: 'Connexions & actions sensibles', icon: <ShieldCheck className="w-4 h-4 text-violet-600" />, module: 'audit' },
            ],
          },
          {
            number: '4',
            title: 'Stockage GED',
            items: [
              { label: 'GED & Documents', hint: 'Justificatifs centralisés', icon: <FolderOpen className="w-4 h-4 text-emerald-600" />, module: 'documents', badge: gedBadge },
            ],
          },
        ];
      default:
        return [
          {
            number: '1',
            title: 'Pilotage & KPIs',
            items: [
              { label: 'Tableau de bord', hint: 'Vue synthétique direction', icon: <BarChart3 className="w-4 h-4 text-indigo-600" />, module: 'dashboard' },
              { label: 'Analyse financière & SIG', hint: 'EBE, CAF, BFR, ratios', icon: <TrendingUp className="w-4 h-4 text-violet-600" />, module: 'financial-analysis' },
            ],
          },
          {
            number: '2',
            title: 'Budgets & Projections',
            items: [
              { label: 'Budgets & Prévisions', hint: 'Suivi budget vs réalisé', icon: <Target className="w-4 h-4 text-purple-600" />, module: 'budget' },
              { label: 'Business Plan', hint: 'Projections pluriannuelles', icon: <Briefcase className="w-4 h-4 text-blue-600" />, module: 'business-plan' },
            ],
          },
          {
            number: '3',
            title: 'Trésorerie',
            items: [
              { label: 'Prévisions cash-flow', hint: 'Horizon 30 / 60 / 90j', icon: <Landmark className="w-4 h-4 text-emerald-600" />, module: 'treasury', subTab: 9 },
            ],
          },
          {
            number: '4',
            title: 'Contrôle & Audit',
            items: [
              { label: 'Contrôles & Audit', hint: 'Traçabilité & conformité', icon: <ShieldCheck className="w-4 h-4 text-slate-700" />, module: 'audit' },
            ],
          },
        ];
    }
  })();

  const getTaskActionMeta = (
    task: WorkPosteTask,
  ): { primaryLabel: string; canIgnore: boolean; isBulkInvoices: boolean; isBulkBulletins: boolean } => {
    if (task.id.includes('bad-dates')) return { primaryLabel: 'Corriger', canIgnore: false, isBulkInvoices: false, isBulkBulletins: false };
    if (task.id.includes('anom') && /doublon/i.test(task.title)) return { primaryLabel: 'Comparer', canIgnore: true, isBulkInvoices: false, isBulkBulletins: false };
    if (task.id === 'cpt-draft-invoices' || task.id === 'com-draft-sales') {
      return { primaryLabel: 'Voir le détail', canIgnore: false, isBulkInvoices: true, isBulkBulletins: false };
    }
    if (task.id === 'rh-draft-bulletins') {
      return { primaryLabel: 'Voir les bulletins', canIgnore: false, isBulkInvoices: false, isBulkBulletins: true };
    }
    if (task.id === 'rh-cnps-irpp-due') {
      return { primaryLabel: 'Déclarer / Exporter', canIgnore: true, isBulkInvoices: false, isBulkBulletins: false };
    }
    if (task.id === 'rh-missing-cnps' || task.id.startsWith('rh-cdd-') || task.id === 'rh-acs-expired') {
      return { primaryLabel: 'Corriger', canIgnore: false, isBulkInvoices: false, isBulkBulletins: false };
    }
    if (task.id === 'rh-payment-proof-art69') {
      return { primaryLabel: 'Télécharger PDF', canIgnore: true, isBulkInvoices: false, isBulkBulletins: false };
    }
    if (task.id === 'cpt-ged-unlinked') return { primaryLabel: 'Ranger les pièces', canIgnore: false, isBulkInvoices: false, isBulkBulletins: false };
    return { primaryLabel: 'Ouvrir', canIgnore: true, isBulkInvoices: false, isBulkBulletins: false };
  };

  const indicatorToneClasses: Record<CapIndicator['tone'], { badge: string; value: string }> = {
    neutral: { badge: 'bg-slate-100 text-slate-700', value: 'text-slate-900' },
    blue: { badge: 'bg-blue-50 text-blue-800 border border-blue-200', value: 'text-blue-800' },
    green: { badge: 'bg-emerald-50 text-emerald-800 border border-emerald-200', value: 'text-emerald-700' },
    amber: { badge: 'bg-amber-50 text-amber-900 border border-amber-300', value: 'text-amber-800' },
    red: { badge: 'bg-rose-50 text-rose-800 border border-rose-200', value: 'text-rose-700' },
  };

  const selectedHasActive = selectedTaskIds.some((id) => !dismissedIds.includes(id));
  const selectedHasDismissed = selectedTaskIds.some((id) => dismissedIds.includes(id));

  return (
    <div className="space-y-5 pb-10">
      {/* ── A. En-tête unique et sobre (1 seule bande sombre) ── */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0F0A36] via-[#1E1B5E] to-[#1D4ED8] text-white px-5 py-4 shadow-md flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-bold text-blue-200 flex-wrap">
            <span>{company?.name || 'Entreprise'}</span>
            <span>•</span>
            <span>Exercice {activeYear}</span>
            <span>•</span>
            <span>SYSCOHADA</span>
            <span>•</span>
            <span className="capitalize text-white/90">{formattedToday}</span>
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
              className="flex items-center gap-2 pt-0.5"
            >
              <input
                type="text"
                value={holderDraft}
                onChange={(e) => setHolderDraft(e.target.value)}
                placeholder="Nom du responsable…"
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
              <h2 className="text-lg sm:text-xl font-black tracking-tight">
                Ma journée — {holderName} <span className="font-semibold text-blue-200">({cfg.label})</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setHolderDraft(holderName);
                  setEditingHolder(true);
                }}
                className="p-1 rounded-lg bg-white/10 hover:bg-white/25 text-white/90 transition-colors"
                title={`Modifier le responsable du poste ${cfg.label}`}
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => {
              loadWorkspaceStats();
              onRefreshData?.();
            }}
            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-100 hover:text-white px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 transition-colors"
            title="Synchroniser les données du poste"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Synchronisé à {lastSyncedTime}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate(primaryCfg.primaryCta.module, primaryCfg.primaryCta.subTab)}
            className="px-4 py-2.5 rounded-xl bg-white text-[#1E1060] hover:bg-blue-50 font-extrabold text-xs inline-flex items-center gap-2 shadow-sm transition-all"
          >
            <span>{primaryCfg.primaryCta.label}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ── B. Bandeau « Cap du jour » (1 seule ligne de synthèse — 3 ou 4 indicateurs RH) ── */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        {loading ? (
          <div
            className={`grid grid-cols-1 ${
              activePoste === 'rh' ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3'
            } divide-y md:divide-y-0 md:divide-x divide-slate-100`}
          >
            {(activePoste === 'rh' ? [0, 1, 2, 3] : [0, 1, 2]).map((i) => (
              <div key={i} className="p-4 h-20 animate-pulse bg-slate-50/40" />
            ))}
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 ${
              capIndicators.length === 4 ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3'
            } divide-y md:divide-y-0 md:divide-x divide-slate-200/80`}
          >
            {capIndicators.map((ind, idx) => {
              const style = indicatorToneClasses[ind.tone];
              const badgeText =
                ind.badgeLabel ||
                (ind.tone === 'red' ? 'Critique' : ind.tone === 'amber' ? 'À vérifier' : ind.tone === 'green' ? 'OK' : undefined);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onNavigate(ind.module, ind.subTab)}
                  className="text-left px-5 py-3.5 hover:bg-[#F8FAFF] transition-colors flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                      {ind.label}
                    </div>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className={`text-base sm:text-lg font-black font-mono tabular-nums ${style.value}`}>
                        {ind.value}
                      </span>
                      {badgeText && (
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${style.badge}`}>
                          {badgeText}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-medium text-slate-600 mt-0.5 truncate">
                      {ind.detail}
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0 transition-colors" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {actionBanner && (
        <div
          className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs font-bold border ${
            actionBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {actionBanner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{actionBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionBanner(null)}
            className="text-[11px] underline opacity-80 hover:opacity-100"
          >
            Fermer
          </button>
        </div>
      )}

      {/* ── C. Cœur de l'écran : 2 colonnes (60 % gauche / 40 % droite) ── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Colonne gauche (60 %) — « Ce que je dois faire maintenant » */}
        <div className="lg:col-span-7 space-y-5">
          {/* Barre d'actions groupées si sélection multiple */}
          {selectedTaskIds.length > 0 && (
            <div className="flex items-center justify-between gap-2 flex-wrap px-4 py-3 rounded-2xl bg-blue-50 border border-blue-200 shadow-sm">
              <span className="text-xs font-extrabold text-blue-950">
                {selectedTaskIds.length} ligne{selectedTaskIds.length > 1 ? 's' : ''} sélectionnée{selectedTaskIds.length > 1 ? 's' : ''}
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                {selectedHasActive && (
                  <button
                    type="button"
                    onClick={() => handleBulkDismiss(true)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Marquer vérifiées</span>
                  </button>
                )}
                {selectedHasDismissed && (
                  <button
                    type="button"
                    onClick={() => handleBulkDismiss(false)}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Remettre à traiter</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedTaskIds([])}
                  className="px-3 py-1.5 rounded-xl bg-white border border-blue-200 text-slate-700 hover:bg-slate-50 text-xs font-bold"
                >
                  Annuler
                </button>
              </div>
            </div>
          )}

          {/* 1. Urgences — à corriger avant de continuer (Rouge) */}
          <section className="bg-white rounded-2xl border border-rose-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-rose-50/60 border-b border-rose-100 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  1. Urgences — à corriger avant de continuer
                </h3>
              </div>
              {doneCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowDismissed((v) => !v)}
                  className="text-[11px] font-bold text-slate-700 hover:text-blue-700 inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{showDismissed ? 'Masquer vérifiées' : `Afficher vérifiées (${doneCount})`}</span>
                </button>
              )}
            </div>

            {urgentTasks.length === 0 ? (
              <div className="px-5 py-4 flex items-center gap-3 text-xs font-semibold text-emerald-800 bg-emerald-50/40">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {activePoste === 'rh'
                    ? 'Aucune anomalie RH bloquante — vos dossiers salariés, contrats et bulletins sont conformes.'
                    : 'Aucune anomalie bloquante — votre comptabilité est sécurisée pour saisir et valider.'}
                </span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {urgentTasks.map((task) => {
                  const isDismissed = dismissedIds.includes(task.id);
                  const isSelected = selectedTaskIds.includes(task.id);
                  const meta = getTaskActionMeta(task);
                  return (
                    <div
                      key={task.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onNavigate(task.module, task.subTab)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onNavigate(task.module, task.subTab);
                        }
                      }}
                      className={`px-5 py-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors group ${
                        isSelected
                          ? 'bg-blue-50/70'
                          : isDismissed
                            ? 'opacity-60 bg-slate-50/60'
                            : 'hover:bg-rose-50/40'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleSelectTask(task.id)}
                          aria-label={`Sélectionner ${task.title}`}
                          className="mt-1 w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className={`text-xs font-extrabold text-slate-900 group-hover:text-rose-700 transition-colors ${isDismissed ? 'line-through' : ''}`}>
                            {task.title}
                          </div>
                          <p className="text-[11px] font-medium text-slate-600 mt-0.5 leading-relaxed">
                            {task.detail}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {meta.canIgnore && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleDismissTask(task.id);
                            }}
                            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-bold transition-colors"
                          >
                            {isDismissed ? 'Rétablir' : 'Ignorer'}
                          </button>
                        )}
                        <span className="px-3 py-1.5 rounded-xl bg-rose-600 group-hover:bg-rose-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors">
                          <span>{meta.primaryLabel}</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. À valider aujourd'hui (Orange / Bleu) */}
          <section className="bg-white rounded-2xl border border-amber-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-amber-50/50 border-b border-amber-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  2. À valider aujourd’hui
                </h3>
              </div>
              <span className="text-[11px] font-bold text-slate-600">
                {activePoste === 'rh'
                  ? 'Bulletins, déclarations & demandes en attente'
                  : 'Brouillons & pièces en attente'}
              </span>
            </div>

            {toValidateTasks.length === 0 ? (
              <div className="px-5 py-4 flex items-center gap-3 text-xs font-semibold text-emerald-800 bg-emerald-50/40">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {activePoste === 'rh'
                    ? 'Aucun bulletin en brouillon ni obligation RH en attente de validation.'
                    : 'Aucun brouillon ni justificatif en attente de validation.'}
                </span>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {toValidateTasks.map((task) => {
                  const isDismissed = dismissedIds.includes(task.id);
                  const isSelected = selectedTaskIds.includes(task.id);
                  const meta = getTaskActionMeta(task);
                  const isWarning = task.severity === 'warning';
                  return (
                    <div
                      key={task.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onNavigate(task.module, task.subTab)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onNavigate(task.module, task.subTab);
                        }
                      }}
                      className={`px-5 py-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors group ${
                        isSelected
                          ? 'bg-blue-50/70'
                          : isDismissed
                            ? 'opacity-60 bg-slate-50/60'
                            : 'hover:bg-[#F8FAFF]'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => toggleSelectTask(task.id)}
                          aria-label={`Sélectionner ${task.title}`}
                          className="mt-1 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded border ${
                                isWarning
                                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                                  : 'bg-blue-50 text-blue-800 border-blue-200'
                              }`}
                            >
                              {isWarning ? 'À valider' : 'À affecter'}
                            </span>
                            <span className={`text-xs font-extrabold text-slate-900 group-hover:text-blue-700 transition-colors ${isDismissed ? 'line-through' : ''}`}>
                              {task.title}
                            </span>
                          </div>
                          <p className="text-[11px] font-medium text-slate-600 mt-0.5 leading-relaxed">
                            {task.detail}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                        {meta.isBulkInvoices && stats && stats.draftInvoicesCount > 0 && (
                          <button
                            type="button"
                            disabled={validatingAllInvoices}
                            onClick={handleValidateAllDraftInvoices}
                            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                          >
                            {validatingAllInvoices ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                            <span>Tout valider</span>
                          </button>
                        )}
                        {meta.isBulkBulletins && stats && stats.rhDraftBulletinIds.length > 0 && (
                          <button
                            type="button"
                            disabled={validatingAllBulletins}
                            onClick={handleValidateAllDraftBulletins}
                            className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors disabled:opacity-60"
                          >
                            {validatingAllBulletins ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Check className="w-3 h-3" />
                            )}
                            <span>Tout valider</span>
                          </button>
                        )}
                        <span className="px-3 py-1.5 rounded-xl bg-[#EEF4FF] group-hover:bg-[#2563EB] text-[#2563EB] group-hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors">
                          <span>{meta.primaryLabel}</span>
                          <ArrowRight className="w-3 h-3" />
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. Production du jour (Bleu) */}
          <section className="bg-white rounded-2xl border border-blue-200/80 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 bg-blue-50/50 border-b border-blue-100 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 shrink-0" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  3. Production du jour
                </h3>
              </div>
              <span className="text-[11px] font-bold text-blue-900">
                {activePoste === 'rh' ? (
                  <>
                    Bulletins du mois : <strong>{stats?.rhMonthBulletinsCount ?? 0}</strong>
                  </>
                ) : (
                  <>
                    Écritures saisies aujourd’hui : <strong>{stats?.entriesTodayCount ?? 0}</strong>
                  </>
                )}
              </span>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs font-medium text-slate-600">{primaryCfg.productionHint}</p>

              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => onNavigate(primaryCfg.productionPrimary.module, primaryCfg.productionPrimary.subTab)}
                  className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors"
                >
                  <span>{primaryCfg.productionPrimary.label}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(primaryCfg.productionSecondary.module, primaryCfg.productionSecondary.subTab)}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-200 text-xs font-bold inline-flex items-center gap-2 transition-colors"
                >
                  {activePoste === 'rh' ? (
                    <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-indigo-600" />
                  )}
                  <span>{primaryCfg.productionSecondary.label}</span>
                </button>
                {activePoste === 'rh' && (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate('paie', 'employes')}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-200 text-xs font-bold inline-flex items-center gap-2 transition-colors"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-blue-600" />
                      <span>Enregistrer un nouvel employé</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('paie', 'contrats')}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-200 text-xs font-bold inline-flex items-center gap-2 transition-colors"
                    >
                      <Briefcase className="w-3.5 h-3.5 text-amber-600" />
                      <span>Traiter une entrée / sortie</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('paie', 'contrats')}
                      className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-800 border border-slate-200 text-xs font-bold inline-flex items-center gap-2 transition-colors"
                    >
                      <FileBadge className="w-3.5 h-3.5 text-violet-600" />
                      <span>Générer une attestation</span>
                    </button>
                  </>
                )}
              </div>

              {/* Dernières activités RH (poste RH) OU Dernières opérations comptables (autres postes) */}
              {activePoste === 'rh' ? (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>Dernières activités RH</span>
                  </div>
                  {stats && stats.rhRecentActivities.length > 0 ? (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 overflow-hidden">
                      {stats.rhRecentActivities.map((act) => {
                        const toneCls =
                          act.statusTone === 'green'
                            ? 'bg-emerald-50 text-emerald-700'
                            : act.statusTone === 'amber'
                              ? 'bg-amber-50 text-amber-800'
                              : act.statusTone === 'rose'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-blue-50 text-blue-700';
                        return (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() => onNavigate(act.module, act.subTab)}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-[#F8FAFF] transition-colors flex items-center justify-between gap-3 group"
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 shrink-0">
                                {act.badge}
                              </span>
                              <span className="text-xs font-bold text-slate-800 group-hover:text-blue-700 truncate">
                                {act.label}
                              </span>
                              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${toneCls}`}>
                                {act.status}
                              </span>
                            </div>
                            {act.meta && (
                              <span className="text-xs font-mono font-extrabold text-slate-700 shrink-0">
                                {act.meta}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-4 py-3 text-xs text-slate-600 flex items-center gap-2">
                      <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>Aucune activité RH récente — créez un salarié ou générez les bulletins du mois.</span>
                    </div>
                  )}
                </div>
              ) : (
                stats &&
                stats.recentOps.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      <span>Dernières opérations</span>
                    </div>
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 overflow-hidden">
                      {stats.recentOps.map((op) => {
                        const isDraft = /brouill/i.test(op.status);
                        return (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => onNavigate(op.module, op.subTab)}
                            className="w-full text-left px-3.5 py-2.5 hover:bg-[#F8FAFF] transition-colors flex items-center justify-between gap-3 group"
                          >
                            <div className="min-w-0 flex items-center gap-2">
                              <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 shrink-0">
                                {op.ref}
                              </span>
                              <span className="text-xs font-bold text-slate-800 group-hover:text-blue-700 truncate">
                                {op.label}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                                  isDraft ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {op.status}
                              </span>
                            </div>
                            <span className="text-xs font-mono font-extrabold text-slate-800 shrink-0">
                              {fmt(op.amount)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )
              )}
            </div>
          </section>

          {/* Portefeuille multi-dossiers (Cabinet / Admin uniquement) */}
          {(activePoste === 'cabinet' || activePoste === 'admin') && companies.length > 1 && (
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">Portefeuille sociétés</h3>
                <span className="text-[11px] font-bold text-violet-700">{companies.length} dossiers</span>
              </div>
              <div className="divide-y divide-slate-100">
                {companies.map((c) => {
                  const isCurrent = c.id === company?.id;
                  return (
                    <div key={c.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${isCurrent ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                          <span className="text-xs font-extrabold text-slate-900 truncate">{c.name}</span>
                        </div>
                        <div className="text-[11px] font-medium text-slate-600 pl-4">
                          {c.legalForm || 'Société'} · {c.currency || 'FCFA'}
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
                          className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-violet-600 text-slate-800 hover:text-white text-[11px] font-bold inline-flex items-center gap-1 transition-all"
                        >
                          {switchingCompanyId === c.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <ArrowUpRight className="w-3.5 h-3.5" />}
                          <span>Ouvrir</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Colonne droite (40 %) — « Mes outils métier & contrôle » (4 groupes logiques + Agent IA intégré) */}
        <aside className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Mes outils métier & contrôle</h3>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                Par cycle
              </span>
            </div>

            <div className="space-y-4">
              {toolGroups.map((group) => (
                <div key={group.title} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-slate-900 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                      {group.number}
                    </span>
                    <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wide">
                      {group.title}
                    </span>
                  </div>

                  <div className="space-y-1.5 pl-1">
                    {group.items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => {
                          if (item.module === 'audit' && user && user.role !== 'ADMIN' && user.role !== 'COMPTABLE') {
                            onNavigate('reports', 2);
                            return;
                          }
                          onNavigate(item.module, item.subTab);
                        }}
                        className="w-full text-left px-3.5 py-2.5 rounded-xl border border-slate-200/90 hover:border-blue-300 hover:bg-[#F8FAFF] transition-all flex items-center justify-between gap-3 group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200/70 flex items-center justify-center shrink-0">
                            {item.icon}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-extrabold text-slate-900 group-hover:text-blue-700 truncate">
                                {item.label}
                              </span>
                              {item.statusDot && (
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 ${
                                    item.statusDot === 'green'
                                      ? 'bg-emerald-500'
                                      : item.statusDot === 'red'
                                        ? 'bg-rose-500'
                                        : 'bg-amber-500'
                                  }`}
                                  title={item.statusDot === 'green' ? 'Équilibrée' : 'Écart détecté'}
                                />
                              )}
                            </div>
                            {item.hint && (
                              <div className="text-[11px] font-medium text-slate-600 truncate">
                                {item.hint}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {item.badge && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                              {item.badge}
                            </span>
                          )}
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Agent IA Expert intégré proprement (ne recouvre plus aucune carte) */}
          <button
            type="button"
            onClick={() => onNavigate('ai')}
            className="w-full text-left rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white px-5 py-4 shadow-md transition-all flex items-center justify-between gap-3 group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-black tracking-tight">
                  {activePoste === 'rh' ? 'Agent IA Expert RH & Paie Cameroun' : 'Agent IA Expert SYSCOHADA'}
                </div>
                <div className="text-[11px] text-violet-100 font-medium truncate">
                  {activePoste === 'rh'
                    ? 'Audit bulletins, CNPS / IRPP, contrats & Code du travail'
                    : 'Audit balance, écritures assistées & rapports PDF / Excel'}
                </div>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-white/80 group-hover:translate-x-0.5 transition-transform shrink-0" />
          </button>
        </aside>
      </div>

      {/* ── D. Pied de page « Fin de journée » (4. Je valide / clôture ma journée) ── */}
      <footer className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-5 py-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-6 flex-wrap">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
              {activePoste === 'rh' ? '4. Fin de journée RH — Avancement' : '4. Fin de journée — Avancement'}
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-black text-slate-900">
                {activePoste === 'rh'
                  ? `Tâches RH : ${doneCount} / ${totalTasks}`
                  : `${doneCount} / ${totalTasks} tâche${totalTasks > 1 ? 's' : ''}`}
              </span>
              <div className="w-28 h-2 rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="h-8 w-px bg-slate-200 hidden sm:block" />

          {activePoste === 'rh' ? (
            <div className="flex items-center gap-5 flex-wrap">
              <button
                type="button"
                onClick={() => onNavigate('paie', 'bulletins')}
                className="text-left group"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Bulletins du mois
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  {stats && stats.draftBulletinsCount === 0 && stats.rhMonthBulletinsCount > 0 ? (
                    <span className="text-xs font-extrabold text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Validés ({stats.rhMonthBulletinsCount})
                    </span>
                  ) : (
                    <span className="text-xs font-extrabold text-amber-800 group-hover:underline inline-flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />{' '}
                      {stats && stats.draftBulletinsCount > 0
                        ? `${stats.draftBulletinsCount} brouillon(s)`
                        : 'En préparation'}
                    </span>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('paie', 'declarations')}
                className="text-left group"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  CNPS &amp; IRPP du mois
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span
                    className={`text-xs font-extrabold group-hover:underline inline-flex items-center gap-1 ${
                      stats && (stats.rhCnpsDueDays <= 5 || stats.rhAcsState === 'EXPIREE')
                        ? 'text-rose-700'
                        : 'text-amber-800'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" /> À déclarer avant le {stats?.rhCnpsDueLabel || '15'} (J-{stats?.rhCnpsDueDays ?? 0})
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('paie', 'conges')}
                className="text-left group"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Congés &amp; dossiers
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  {stats && stats.rhMissingCnpsCount === 0 && stats.rhExpiringContractsCount === 0 ? (
                    <span className="text-xs font-extrabold text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> À jour ({stats.rhTotalCongesRestants} j acquis)
                    </span>
                  ) : (
                    <span className="text-xs font-extrabold text-rose-700 group-hover:underline inline-flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />{' '}
                      {stats?.rhMissingCnpsCount ? `${stats.rhMissingCnpsCount} CNPS` : ''}{' '}
                      {stats?.rhExpiringContractsCount ? `${stats.rhExpiringContractsCount} CDD` : ''}
                    </span>
                  )}
                </div>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('accounting', 'balance')}
              className="text-left group"
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Balance équilibrée
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                {stats?.balanceBalanced ? (
                  <span className="text-xs font-extrabold text-emerald-700 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Oui (Débit = Crédit)
                  </span>
                ) : (
                  <span className="text-xs font-extrabold text-rose-700 group-hover:underline inline-flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Non (écart {fmt(stats?.balanceGap || 0)})
                  </span>
                )}
              </div>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {dayClosedAt ? (
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>
                  {activePoste === 'rh' ? `Journée RH clôturée à ${dayClosedAt}` : `Journée clôturée à ${dayClosedAt}`}
                </span>
              </span>
              <button
                type="button"
                onClick={handleToggleCloseDay}
                className="px-3 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold"
              >
                Rouvrir
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={!canCloseDay}
              onClick={handleToggleCloseDay}
              title={
                canCloseDay
                  ? activePoste === 'rh'
                    ? 'Valider et clôturer votre journée RH'
                    : 'Valider et clôturer votre journée de travail'
                  : activePoste === 'rh'
                    ? 'Traitez les urgences RH bloquantes (contrat expiré, N° CNPS, ACS ou échéance) avant de clôturer'
                    : 'Corrigez ou vérifiez les anomalies critiques avant de clôturer votre journée'
              }
              className={`px-4 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-2 transition-all ${
                canCloseDay
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{activePoste === 'rh' ? 'Clôturer ma journée RH' : 'Clôturer ma journée'}</span>
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};

export default PosteWorkspaceModule;
