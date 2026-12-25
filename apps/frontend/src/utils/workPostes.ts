import { api } from '../services/api';
import { ModuleId } from '../components/Sidebar';

export type WorkPosteId =
  | 'dirigeant'
  | 'comptable'
  | 'tresorier'
  | 'fiscaliste'
  | 'cabinet'
  | 'commercial'
  | 'stocks'
  | 'rh'
  | 'controleur'
  | 'admin';

export interface WorkPosteTask {
  id: string;
  title: string;
  detail: string;
  severity: 'critical' | 'warning' | 'info';
  module: ModuleId;
  subTab?: any;
}

export type SidebarItemKey =
  | 'workspace'
  | 'dashboard'
  | 'financial-analysis'
  | 'budget'
  | 'business-plan'
  | 'accounting'
  | 'treasury-accounts'
  | 'treasury-reconciliation'
  | 'treasury-forecast'
  | 'fiscalite-declarations'
  | 'fiscalite-tva'
  | 'fiscalite-calendar'
  | 'clients'
  | 'suppliers'
  | 'commandes'
  | 'invoicing'
  | 'stocks'
  | 'immobilisations'
  | 'paie'
  | 'paie-employes'
  | 'paie-conges'
  | 'paie-contrats'
  | 'paie-declarations'
  | 'documents'
  | 'ai'
  | 'audit'
  | 'admin-settings'
  | 'auth-users'
  | 'auth-security';

export interface WorkPosteConfig {
  id: WorkPosteId;
  code: string;
  label: string;
  shortDesc: string;
  defaultModule: ModuleId;
  defaultSubTab?: any;
  aiContextLabel: string;
  categoryOrder: string[];
  menuItemKeys: SidebarItemKey[];
  accentBg: string;
  accentText: string;
}

export const WORK_POSTES: WorkPosteConfig[] = [
  {
    id: 'dirigeant',
    code: 'DIR',
    label: 'Dirigeant',
    shortDesc: 'Pilotage exécutif, KPIs, marges & décisions stratégiques',
    defaultModule: 'dashboard',
    aiContextLabel: 'Poste Dirigeant (CEO / DG)',
    categoryOrder: ['PILOTAGE', 'TRÉSORERIE', 'INTELLIGENCE', 'CONFORMITÉ'],
    menuItemKeys: [
      'workspace',
      'dashboard',
      'financial-analysis',
      'budget',
      'business-plan',
      'treasury-forecast',
      'ai',
      'audit',
    ],
    accentBg: 'bg-indigo-500/20',
    accentText: 'text-indigo-200',
  },
  {
    id: 'comptable',
    code: 'CPT',
    label: 'Comptable',
    shortDesc: 'Saisie SYSCOHADA, journaux, balance, lettrage & pièces',
    defaultModule: 'accounting',
    defaultSubTab: 'dashboard',
    aiContextLabel: 'Poste Comptable SYSCOHADA',
    categoryOrder: ['COMPTABILITÉ', 'GESTION', 'DOCUMENTS', 'INTELLIGENCE'],
    menuItemKeys: [
      'workspace',
      'accounting',
      'clients',
      'suppliers',
      'invoicing',
      'immobilisations',
      'documents',
      'ai',
    ],
    accentBg: 'bg-blue-500/20',
    accentText: 'text-blue-200',
  },
  {
    id: 'tresorier',
    code: 'TRS',
    label: 'Trésorier',
    shortDesc: 'Banques, caisses, cash-flow 30/60/90j & recouvrement',
    defaultModule: 'treasury',
    defaultSubTab: 2,
    aiContextLabel: 'Poste Trésorier & Cash Management',
    categoryOrder: ['TRÉSORERIE', 'GESTION', 'DOCUMENTS', 'INTELLIGENCE'],
    menuItemKeys: [
      'workspace',
      'treasury-accounts',
      'treasury-reconciliation',
      'treasury-forecast',
      'clients',
      'suppliers',
      'documents',
      'ai',
    ],
    accentBg: 'bg-emerald-500/20',
    accentText: 'text-emerald-200',
  },
  {
    id: 'fiscaliste',
    code: 'FIS',
    label: 'Fiscaliste',
    shortDesc: 'Déclarations TVA, AIR, IS/IMF, calendrier fiscal & DSF',
    defaultModule: 'fiscalite',
    defaultSubTab: 1,
    aiContextLabel: 'Poste Fiscaliste OHADA',
    categoryOrder: ['FISCALITÉ', 'COMPTABILITÉ', 'DOCUMENTS', 'INTELLIGENCE'],
    menuItemKeys: [
      'workspace',
      'fiscalite-declarations',
      'fiscalite-tva',
      'fiscalite-calendar',
      'accounting',
      'documents',
      'ai',
    ],
    accentBg: 'bg-amber-500/20',
    accentText: 'text-amber-200',
  },
  {
    id: 'cabinet',
    code: 'CAB',
    label: 'Cabinet (externe)',
    shortDesc: 'Révision comptable, piste d’audit, contrôles & états OHADA',
    defaultModule: 'audit',
    aiContextLabel: 'Poste Cabinet d’Expertise Comptable (Externe)',
    categoryOrder: ['CONFORMITÉ', 'COMPTABILITÉ', 'FISCALITÉ', 'PILOTAGE', 'DOCUMENTS', 'INTELLIGENCE'],
    menuItemKeys: [
      'workspace',
      'audit',
      'accounting',
      'fiscalite-declarations',
      'fiscalite-tva',
      'fiscalite-calendar',
      'financial-analysis',
      'documents',
      'ai',
    ],
    accentBg: 'bg-violet-500/20',
    accentText: 'text-violet-200',
  },
  {
    id: 'commercial',
    code: 'COM',
    label: 'Commercial / Facturation',
    shortDesc: 'Clients, commandes, bons de livraison, factures & relances',
    defaultModule: 'invoicing',
    aiContextLabel: 'Poste Responsable Commercial & Facturation',
    categoryOrder: ['GESTION', 'DOCUMENTS', 'INTELLIGENCE'],
    menuItemKeys: [
      'workspace',
      'clients',
      'commandes',
      'invoicing',
      'documents',
      'ai',
    ],
    accentBg: 'bg-sky-500/20',
    accentText: 'text-sky-200',
  },
  {
    id: 'stocks',
    code: 'STK',
    label: 'Achats & Stocks',
    shortDesc: 'Fournisseurs, stocks CUMP, réceptions & immobilisations',
    defaultModule: 'stocks',
    aiContextLabel: 'Poste Responsable Achats, Stocks & Actifs',
    categoryOrder: ['GESTION', 'DOCUMENTS', 'INTELLIGENCE'],
    menuItemKeys: [
      'workspace',
      'suppliers',
      'commandes',
      'stocks',
      'immobilisations',
      'documents',
      'ai',
    ],
    accentBg: 'bg-teal-500/20',
    accentText: 'text-teal-200',
  },
  {
    id: 'rh',
    code: 'RH',
    label: 'RH (Ressources Humaines)',
    shortDesc: 'Salariés, bulletins de paie, congés, contrats, CNPS & IRPP',
    defaultModule: 'paie',
    defaultSubTab: 'bulletins',
    aiContextLabel: 'Poste RH (Ressources Humaines)',
    categoryOrder: ['GESTION', 'FISCALITÉ', 'DOCUMENTS', 'INTELLIGENCE'],
    menuItemKeys: [
      'workspace',
      'paie',
      'paie-employes',
      'paie-conges',
      'paie-contrats',
      'paie-declarations',
      'fiscalite-calendar',
      'documents',
      'ai',
    ],
    accentBg: 'bg-pink-500/20',
    accentText: 'text-pink-200',
  },
  {
    id: 'controleur',
    code: 'CDG',
    label: 'Contrôleur de Gestion',
    shortDesc: 'Budgets prévisionnels, écarts > 20 %, SIG & Business Plan',
    defaultModule: 'budget',
    aiContextLabel: 'Poste Contrôleur de Gestion / DAF',
    categoryOrder: ['PILOTAGE', 'TRÉSORERIE', 'INTELLIGENCE'],
    menuItemKeys: [
      'workspace',
      'dashboard',
      'financial-analysis',
      'budget',
      'business-plan',
      'treasury-forecast',
      'ai',
    ],
    accentBg: 'bg-purple-500/20',
    accentText: 'text-purple-200',
  },
  {
    id: 'admin',
    code: 'ADM',
    label: 'Administrateur',
    shortDesc: 'Paramètres société, utilisateurs RBAC, sécurité & piste d’audit',
    defaultModule: 'admin',
    aiContextLabel: 'Poste Administrateur Système & Conformité',
    categoryOrder: ['ADMINISTRATION', 'CONFORMITÉ', 'DOCUMENTS', 'INTELLIGENCE'],
    menuItemKeys: [
      'workspace',
      'admin-settings',
      'auth-users',
      'auth-security',
      'audit',
      'documents',
      'ai',
    ],
    accentBg: 'bg-slate-500/20',
    accentText: 'text-slate-200',
  },
];

const STORAGE_KEY = 'melo_work_poste_v1';
const HOLDERS_STORAGE_PREFIX = 'melo_poste_holders_v1_';
const UNLOCKED_POSTE_SESSION_PREFIX = 'melo_unlocked_poste_v1_';

export interface PosteKeyStatus {
  posteId: string;
  isProtected: boolean;
  updatedAt?: string;
}

export type PosteKeysStatusMap = Partial<Record<WorkPosteId, PosteKeyStatus>>;

export function loadUnlockedPosteForSession(companyId?: string, userId?: string): WorkPosteId | null {
  try {
    const key = `${UNLOCKED_POSTE_SESSION_PREFIX}${companyId || 'default'}_${userId || 'anon'}`;
    const saved = sessionStorage.getItem(key) as WorkPosteId | null;
    if (saved && WORK_POSTES.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveUnlockedPosteForSession(
  companyId: string | undefined,
  userId: string | undefined,
  posteId: WorkPosteId | null,
): void {
  try {
    const key = `${UNLOCKED_POSTE_SESSION_PREFIX}${companyId || 'default'}_${userId || 'anon'}`;
    if (posteId) {
      sessionStorage.setItem(key, posteId);
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export function generateRandomPosteKey(code: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i++) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `${code.toUpperCase()}-${suffix.slice(0, 3)}-${suffix.slice(3)}`;
}

export type PosteHoldersMap = Record<WorkPosteId, string>;

export interface PosteDailyStateEntry {
  date: string;
  dismissedIds: string[];
  closedAt: string | null;
}

export type PosteDailyStateMap = Partial<Record<WorkPosteId, PosteDailyStateEntry>>;

export function getDefaultPosteHolders(connectedUserName?: string): PosteHoldersMap {
  const owner = connectedUserName?.trim() || 'Direction Générale';
  return {
    dirigeant: owner,
    comptable: 'Awa NDIAYE',
    tresorier: 'Moussa DIALLO',
    fiscaliste: 'Fatou SOW',
    cabinet: 'Cabinet KONÉ & Associés',
    commercial: 'Sébastien KAMGA',
    stocks: 'Ibrahim TOURÉ',
    rh: 'Clarisse MBARGA',
    controleur: 'Mariama NDIAYE',
    admin: owner,
  };
}

export function mergePosteHolders(
  serverHolders?: Record<string, string> | null,
  connectedUserName?: string,
): PosteHoldersMap {
  const defaults = getDefaultPosteHolders(connectedUserName);
  if (!serverHolders || typeof serverHolders !== 'object') return defaults;
  const merged: PosteHoldersMap = { ...defaults };
  for (const poste of WORK_POSTES) {
    const val = serverHolders[poste.id];
    if (typeof val === 'string' && val.trim()) {
      merged[poste.id] = val.trim();
    }
  }
  return merged;
}

export function loadPosteHolders(companyId?: string, connectedUserName?: string): PosteHoldersMap {
  const defaults = getDefaultPosteHolders(connectedUserName);
  try {
    const key = `${HOLDERS_STORAGE_PREFIX}${companyId || 'default'}`;
    const raw = localStorage.getItem(key);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      return { ...defaults, ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

export function savePosteHolders(companyId: string | undefined, holders: PosteHoldersMap): void {
  try {
    const key = `${HOLDERS_STORAGE_PREFIX}${companyId || 'default'}`;
    localStorage.setItem(key, JSON.stringify(holders));
  } catch {
    // ignore storage errors
  }
}

export function getNameInitials(fullName: string): string {
  return (
    (fullName || 'U')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'U'
  );
}

export function loadSavedWorkPoste(): WorkPosteId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as WorkPosteId | null;
    if (saved && WORK_POSTES.some((p) => p.id === saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'comptable';
}

export function saveWorkPoste(poste: WorkPosteId): void {
  try {
    localStorage.setItem(STORAGE_KEY, poste);
  } catch {
    // ignore storage errors
  }
}

export function getWorkPosteConfig(id: WorkPosteId): WorkPosteConfig {
  return WORK_POSTES.find((p) => p.id === id) || WORK_POSTES[1];
}

export type WorkPosteTasksMap = Record<WorkPosteId, WorkPosteTask[]>;

export const EMPTY_POSTE_TASKS: WorkPosteTasksMap = {
  dirigeant: [],
  comptable: [],
  tresorier: [],
  fiscaliste: [],
  cabinet: [],
  commercial: [],
  stocks: [],
  rh: [],
  controleur: [],
  admin: [],
};

/**
 * Calcule les tâches réelles « à traiter » pour chacun des 10 postes métiers
 * à partir des données actives de l'entreprise (aucune donnée fictive).
 */
export async function fetchWorkPosteTasks(company?: {
  rccm?: string;
  nif?: string;
  address?: string;
  currency?: string;
  isExerciceClosed?: boolean;
  acsStatus?: {
    reference?: string;
    cnpsEmployerNumber?: string;
    issueDate?: string;
    validUntil?: string;
    qrVerificationUrl?: string;
    notes?: string;
  } | null;
}): Promise<WorkPosteTasksMap> {
  const cur = company?.currency || 'FCFA';
  const today = new Date().toISOString().substring(0, 10);
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  const fmt = (v: number) => `${Math.round(v || 0).toLocaleString('fr-FR')} ${cur}`;

  const [
    entries,
    invoices,
    treasuryAccounts,
    anomaliesRes,
    fiscalDecl,
    documents,
    commandes,
    bonsLivraison,
    stockArticles,
    employees,
    bulletins,
    budgetRows,
    immobilisations,
  ] = await Promise.all([
    api.getEntries().catch(() => []),
    api.getInvoices().catch(() => []),
    api.getTreasuryAccounts().catch(() => []),
    api.aiGetAnomalies().catch(() => null),
    api.getFiscalDeclaration(currentYear, currentMonth).catch(() => null),
    api.getDocuments().catch(() => []),
    api.getCommandes().catch(() => []),
    api.getBonsLivraison().catch(() => []),
    api.getStockArticles().catch(() => []),
    api.getEmployees().catch(() => []),
    api.getBulletins().catch(() => []),
    api.getBudgetComparison(currentYear).catch(() => []),
    api.getImmobilisations().catch(() => []),
  ]);

  const result: WorkPosteTasksMap = {
    dirigeant: [],
    comptable: [],
    tresorier: [],
    fiscaliste: [],
    cabinet: [],
    commercial: [],
    stocks: [],
    rh: [],
    controleur: [],
    admin: [],
  };

  // ── 1. Écritures comptables ───────────────────────────────────────────────
  const draftEntries = entries.filter((e) => !e.isValidated);
  const invalidDateEntries = entries.filter(
    (e) => !e.date || e.date.startsWith('0000') || e.entryNumber?.includes('NaN'),
  );

  if (draftEntries.length > 0) {
    result.comptable.push({
      id: 'cpt-draft-entries',
      title: `${draftEntries.length} écriture(s) en brouillard à valider`,
      detail: 'Validez les écritures en attente dans les journaux auxiliaires.',
      severity: 'warning',
      module: 'accounting',
      subTab: 'journaux',
    });
  }
  if (invalidDateEntries.length > 0) {
    result.comptable.push({
      id: 'cpt-bad-dates',
      title: `${invalidDateEntries.length} écriture(s) à date ou numéro atypique`,
      detail: 'Utilisez Extourner puis ressaisissez avec une date conforme.',
      severity: 'critical',
      module: 'accounting',
      subTab: 'journaux',
    });
    result.cabinet.push({
      id: 'cab-bad-dates',
      title: `${invalidDateEntries.length} écriture(s) à régulariser (date/n°)`,
      detail: 'Point de révision avant arrêté comptable SYSCOHADA.',
      severity: 'critical',
      module: 'accounting',
      subTab: 'journaux',
    });
  }

  // ── 2. Factures, Commandes & Livraisons ───────────────────────────────────
  const draftInvoices = invoices.filter((inv) => inv.status === 'BROUILLON');
  const draftSaleInvoices = draftInvoices.filter((inv) => inv.type === 'VENTE');
  const unpaidSales = invoices.filter(
    (inv) => inv.type === 'VENTE' && inv.status !== 'PAYE' && inv.status !== 'ANNULE' && (inv.totalTTC - (inv.amountPaid || 0)) > 0,
  );
  const overdueSales = unpaidSales.filter((inv) => inv.dueDate && inv.dueDate < today);
  const unpaidPurchases = invoices.filter(
    (inv) => inv.type === 'ACHAT' && inv.status !== 'PAYE' && inv.status !== 'ANNULE' && (inv.totalTTC - (inv.amountPaid || 0)) > 0,
  );
  const overduePurchases = unpaidPurchases.filter((inv) => inv.dueDate && inv.dueDate < today);

  if (draftInvoices.length > 0) {
    result.comptable.push({
      id: 'cpt-draft-invoices',
      title: `${draftInvoices.length} facture(s) en brouillon à valider`,
      detail: 'Validez pour générer automatiquement les écritures comptables.',
      severity: 'warning',
      module: 'invoicing',
    });
  }

  if (draftSaleInvoices.length > 0) {
    result.commercial.push({
      id: 'com-draft-sales',
      title: `${draftSaleInvoices.length} facture(s) vente en brouillon`,
      detail: 'Finalisez et validez ces factures pour les envoyer aux clients.',
      severity: 'warning',
      module: 'invoicing',
    });
  }

  const pendingSaleOrders = commandes.filter(
    (c) => c.type === 'VENTE' && (c.status === 'BROUILLON' || c.status === 'CONFIRMEE'),
  );
  if (pendingSaleOrders.length > 0) {
    result.commercial.push({
      id: 'com-pending-orders',
      title: `${pendingSaleOrders.length} commande(s) client(s) à traiter/livrer`,
      detail: 'Confirmez ou générez le bon de livraison depuis Commandes.',
      severity: 'info',
      module: 'commandes',
    });
  }

  const unbilledBls = bonsLivraison.filter((bl) => bl.type === 'VENTE' && bl.status !== 'FACTURE');
  if (unbilledBls.length > 0) {
    result.commercial.push({
      id: 'com-unbilled-bls',
      title: `${unbilledBls.length} bon(s) de livraison non facturé(s)`,
      detail: 'Convertissez ces livraisons en factures clients en 1 clic.',
      severity: 'warning',
      module: 'commandes',
    });
  }

  overdueSales.slice(0, 3).forEach((inv) => {
    const rest = Math.max(0, (inv.totalTTC || 0) - (inv.amountPaid || 0));
    result.tresorier.push({
      id: `trs-sale-${inv.id}`,
      title: `Encaissement en retard — ${inv.tierName}`,
      detail: `${inv.invoiceNumber} · Reste dû : ${fmt(rest)} (éch. ${inv.dueDate})`,
      severity: 'critical',
      module: 'clients',
    });
    result.commercial.push({
      id: `com-overdue-${inv.id}`,
      title: `Relancer le client ${inv.tierName}`,
      detail: `${inv.invoiceNumber} échue le ${inv.dueDate} — Solde : ${fmt(rest)}`,
      severity: 'critical',
      module: 'clients',
    });
  });

  if (overdueSales.length > 0) {
    const totalOverdue = overdueSales.reduce((s, inv) => s + Math.max(0, (inv.totalTTC || 0) - (inv.amountPaid || 0)), 0);
    result.dirigeant.push({
      id: 'dir-overdue-sales',
      title: `${overdueSales.length} créance(s) client(s) échue(s)`,
      detail: `Encours en retard : ${fmt(totalOverdue)} à recouvrer.`,
      severity: 'warning',
      module: 'clients',
    });
  }

  overduePurchases.slice(0, 3).forEach((inv) => {
    const rest = Math.max(0, (inv.totalTTC || 0) - (inv.amountPaid || 0));
    result.tresorier.push({
      id: `trs-purch-${inv.id}`,
      title: `Échéance fournisseur dépassée — ${inv.tierName}`,
      detail: `${inv.invoiceNumber} · À régler : ${fmt(rest)} (éch. ${inv.dueDate})`,
      severity: 'warning',
      module: 'suppliers',
    });
    result.stocks.push({
      id: `stk-purch-${inv.id}`,
      title: `Facture fournisseur échue — ${inv.tierName}`,
      detail: `${inv.invoiceNumber} · Reste à payer : ${fmt(rest)}`,
      severity: 'warning',
      module: 'suppliers',
    });
  });

  if (unpaidSales.length > 0 && overdueSales.length === 0) {
    result.tresorier.push({
      id: 'trs-pending-sales',
      title: `${unpaidSales.length} facture(s) client(s) à encaisser`,
      detail: 'Suivez les encaissements à venir dans votre prévisionnel.',
      severity: 'info',
      module: 'invoicing',
    });
  }

  // ── 3. Achats, Stocks & Immobilisations ───────────────────────────────────
  const outOfStock = stockArticles.filter((a) => (Number(a.etat?.quantite) || 0) <= 0);
  const lowStock = stockArticles.filter((a) => {
    const qty = Number(a.etat?.quantite) || 0;
    return qty > 0 && qty <= 5;
  });
  if (outOfStock.length > 0) {
    result.stocks.push({
      id: 'stk-out',
      title: `${outOfStock.length} article(s) en rupture de stock`,
      detail: `${outOfStock.slice(0, 2).map((a) => a.label).join(', ')} — réapprovisionnement requis.`,
      severity: 'critical',
      module: 'stocks',
    });
  }
  if (lowStock.length > 0) {
    result.stocks.push({
      id: 'stk-low',
      title: `${lowStock.length} article(s) à stock faible (≤ 5)`,
      detail: 'Anticipez vos commandes fournisseurs pour éviter toute rupture.',
      severity: 'warning',
      module: 'stocks',
    });
  }

  const pendingPurchaseOrders = commandes.filter(
    (c) => c.type === 'ACHAT' && (c.status === 'BROUILLON' || c.status === 'CONFIRMEE'),
  );
  if (pendingPurchaseOrders.length > 0) {
    result.stocks.push({
      id: 'stk-orders',
      title: `${pendingPurchaseOrders.length} commande(s) fournisseur(s) en cours`,
      detail: 'Suivez les livraisons attendues et l’entrée en stock.',
      severity: 'info',
      module: 'commandes',
    });
  }

  const activeImmos = immobilisations.filter((im) => im.status === 'ACTIVE');
  if (activeImmos.length > 0) {
    result.stocks.push({
      id: 'stk-immo',
      title: `${activeImmos.length} immobilisation(s) active(s) à suivre`,
      detail: 'Vérifiez le plan d’amortissement et la dotation annuelle (compte 681).',
      severity: 'info',
      module: 'immobilisations',
    });
  }

  // ── 4. Paie & Ressources Humaines (RH — Code du travail Cameroun) ─────────
  const activeEmployees = employees.filter((e) => e.statut === 'ACTIF' || !e.statut);
  const draftBulletins = bulletins.filter((b) => b.status === 'BROUILLON');
  const currentMonthBulletins = bulletins.filter(
    (b) => Number(b.periodYear) === currentYear && Number(b.periodMonth) === currentMonth,
  );
  const employeesWithBulletin = new Set(currentMonthBulletins.map((b) => b.employeeId));
  const missingBulletinsCount = activeEmployees.filter((e) => !employeesWithBulletin.has(e.id)).length;
  const validatedUnpaidBulletins = currentMonthBulletins.filter((b) => b.status === 'VALIDE');

  // Urgences RH bloquantes
  const expiringSoonCdd = activeEmployees.filter((e) => {
    if (e.typeContrat !== 'CDD' || !e.dateFinContrat) return false;
    const endMs = new Date(e.dateFinContrat).getTime();
    if (Number.isNaN(endMs)) return false;
    const diffDays = Math.ceil((endMs - now.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays <= 15;
  });
  expiringSoonCdd.slice(0, 3).forEach((e) => {
    const endMs = new Date(e.dateFinContrat!).getTime();
    const diffDays = Math.ceil((endMs - now.getTime()) / (1000 * 60 * 60 * 24));
    result.rh.push({
      id: `rh-cdd-${e.id}`,
      title:
        diffDays < 0
          ? `Contrat CDD expiré — ${e.nom}`
          : `Contrat CDD expirant dans ${diffDays} j — ${e.nom}`,
      detail:
        diffDays < 0
          ? `Échéance dépassée (${e.dateFinContrat}) : renouvelez le contrat ou établissez le certificat de travail (Art. 44).`
          : `Fin prévue le ${e.dateFinContrat} — préparez le renouvellement ou le dossier de sortie.`,
      severity: 'critical',
      module: 'paie',
      subTab: 'contrats',
    });
  });

  const missingCnpsEmployees = activeEmployees.filter((e) => !e.numeroCNSS || !String(e.numeroCNSS).trim());
  if (missingCnpsEmployees.length > 0) {
    result.rh.push({
      id: 'rh-missing-cnps',
      title: `${missingCnpsEmployees.length} salarié(s) sans numéro CNPS`,
      detail: `${missingCnpsEmployees.slice(0, 2).map((e) => e.nom).join(', ')} — immatriculation CNPS obligatoire avant la déclaration mensuelle.`,
      severity: 'critical',
      module: 'paie',
      subTab: 'employes',
    });
  }

  const badBulletins = currentMonthBulletins.filter(
    (b) => Number(b.net ?? 0) < 0 || Number(b.brut ?? 0) <= 0 || Number(b.irpp ?? 0) < 0,
  );
  if (badBulletins.length > 0) {
    result.rh.push({
      id: 'rh-inconsistent-bulletins',
      title: `${badBulletins.length} bulletin(s) avec calcul ou IRPP incohérent`,
      detail: 'Vérifiez les retenues CNPS, IRPP, CAC et le net à payer avant validation.',
      severity: 'critical',
      module: 'paie',
      subTab: 'bulletins',
    });
  }

  const acsValidUntil = company?.acsStatus?.validUntil;
  const acsDaysLeft = acsValidUntil
    ? Math.ceil((new Date(acsValidUntil).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    : null;
  if (acsDaysLeft !== null && acsDaysLeft < 0) {
    result.rh.push({
      id: 'rh-acs-expired',
      title: 'Attestation de Conformité Sociale (ACS CNPS) expirée',
      detail: `Expirée le ${acsValidUntil} — renouvelez l’ACS en ligne sur le portail CNPS.`,
      severity: 'critical',
      module: 'paie',
      subTab: 'declarations',
    });
  }

  // À valider aujourd'hui (RH)
  if (draftBulletins.length > 0) {
    result.rh.push({
      id: 'rh-draft-bulletins',
      title: `${draftBulletins.length} bulletin(s) en brouillon à valider`,
      detail: 'Validez les bulletins pour finaliser la paie du mois et générer les écritures de salaires (SA).',
      severity: 'warning',
      module: 'paie',
      subTab: 'bulletins',
    });
  }
  if (missingBulletinsCount > 0) {
    result.rh.push({
      id: 'rh-missing-bulletins',
      title: `${missingBulletinsCount} salarié(s) sans bulletin ce mois`,
      detail: `Période ${now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })} — générez la paie mensuelle obligatoire (Art. 69).`,
      severity: 'warning',
      module: 'paie',
      subTab: 'bulletins',
    });
  }
  if (validatedUnpaidBulletins.length > 0) {
    result.rh.push({
      id: 'rh-unpaid-bulletins',
      title: `${validatedUnpaidBulletins.length} bulletin(s) validé(s) à marquer payés`,
      detail: 'Confirmez le règlement des salaires et imprimez le justificatif de paiement (Art. 69(1)).',
      severity: 'warning',
      module: 'paie',
      subTab: 'bulletins',
    });
  }

  if (activeEmployees.length > 0) {
    const dayOfMonth = now.getDate();
    const isCnpsUrgent = dayOfMonth >= 10 && dayOfMonth <= 15;
    const nextDueMonth = dayOfMonth <= 15 ? now : new Date(currentYear, currentMonth, 15);
    const dueLabel = `15 ${nextDueMonth.toLocaleDateString('fr-FR', { month: 'long' })}`;
    result.rh.push({
      id: 'rh-cnps-irpp-due',
      title: `Déclarations CNPS, IRPP + CAC & CFC/FNE avant le ${dueLabel}`,
      detail: 'Exportez l’état mensuel CNPS et le DIPE (IRPP, CAC, CFC 1 %+1,5 %, FNE 1 %) avant l’échéance légale du 15.',
      severity: isCnpsUrgent ? 'critical' : 'warning',
      module: 'paie',
      subTab: 'declarations',
    });

    if (!acsValidUntil) {
      result.rh.push({
        id: 'rh-acs-setup',
        title: 'Renseigner l’Attestation de Conformité Sociale (ACS CNPS)',
        detail: 'Enregistrez votre N° employeur CNPS et la date de validité de l’ACS pour suivre son renouvellement.',
        severity: 'warning',
        module: 'paie',
        subTab: 'declarations',
      });
    } else if (acsDaysLeft !== null && acsDaysLeft >= 0 && acsDaysLeft <= 10) {
      result.rh.push({
        id: 'rh-acs-soon',
        title: `ACS CNPS expire dans ${acsDaysLeft} jour(s)`,
        detail: `Valable jusqu’au ${acsValidUntil} — anticipez le renouvellement (3 000 FCFA sur télé-déclaration CNPS).`,
        severity: 'warning',
        module: 'paie',
        subTab: 'declarations',
      });
    }

    if (currentMonthBulletins.length > 0) {
      result.rh.push({
        id: 'rh-payment-proof-art69',
        title: 'Archiver le justificatif de paiement des salaires (Art. 69)',
        detail: 'Téléchargez la feuille d’émargement signée par les salariés à conserver pour l’Inspection du travail.',
        severity: 'info',
        module: 'paie',
        subTab: 'bulletins',
      });
    }

    const totalCongesRestants = activeEmployees.reduce(
      (s, e) => s + Math.max(0, Number(e.congesAcquis ?? 0) - Number(e.congesPris ?? 0)),
      0,
    );
    result.rh.push({
      id: 'rh-conges-check',
      title: `Contrôler les soldes de congés & absences (${totalCongesRestants} j acquis)`,
      detail: 'Vérifiez les départs en congés, absences et reprises d’ancienneté du personnel.',
      severity: 'info',
      module: 'paie',
      subTab: 'conges',
    });
  } else {
    result.rh.push({
      id: 'rh-no-emp',
      title: 'Configurer le registre du personnel',
      detail: 'Ajoutez vos salariés (matricule, salaire de base, CNPS, contrat) pour démarrer la paie.',
      severity: 'info',
      module: 'paie',
      subTab: 'employes',
    });
  }

  // ── 5. Contrôleur de Gestion (Budgets & Écarts) ───────────────────────────
  const overBudgetRows = budgetRows.filter((row: any) => {
    const budgeted = Number(row.amountBudgeted) || 0;
    const actual = Number(row.amountActual ?? row.realized ?? 0);
    return budgeted > 0 && ((actual - budgeted) / budgeted) * 100 > 20;
  });
  overBudgetRows.slice(0, 3).forEach((row: any, idx: number) => {
    result.controleur.push({
      id: `cdg-over-${idx}`,
      title: `Dépassement budgétaire compte ${row.accountCode}`,
      detail: `Réalisé ${fmt(row.amountActual ?? row.realized ?? 0)} vs Budget ${fmt(row.amountBudgeted)} (> +20 %).`,
      severity: 'critical',
      module: 'budget',
    });
  });
  if (budgetRows.length === 0) {
    result.controleur.push({
      id: 'cdg-setup-budget',
      title: `Définir le budget prévisionnel ${currentYear}`,
      detail: 'Renseignez les enveloppes par compte (classe 6 & 7) pour suivre vos écarts.',
      severity: 'info',
      module: 'budget',
    });
  }
  result.controleur.push({
    id: 'cdg-sig-review',
    title: 'Revue mensuelle des SIG & BFR',
    detail: 'Contrôlez la marge commerciale, la valeur ajoutée et l’EBE.',
    severity: 'info',
    module: 'financial-analysis',
  });

  // ── 6. Trésorerie ─────────────────────────────────────────────────────────
  const negativeTreasury = treasuryAccounts.filter((t) => (Number(t.balance) || 0) < 0);
  negativeTreasury.forEach((acc) => {
    result.tresorier.push({
      id: `trs-neg-${acc.id}`,
      title: `Solde négatif sur ${acc.name} (${acc.code})`,
      detail: `Solde actuel : ${fmt(acc.balance)} — régularisation ou rapprochement requis.`,
      severity: 'critical',
      module: 'treasury',
      subTab: 2,
    });
    result.comptable.push({
      id: `cpt-neg-${acc.id}`,
      title: `Compte ${acc.code} (${acc.name}) créditeur`,
      detail: `Solde de ${fmt(acc.balance)} à contrôler (anomalie de trésorerie SYSCOHADA).`,
      severity: 'critical',
      module: 'accounting',
      subTab: 'balance',
    });
  });

  if (negativeTreasury.length > 0) {
    result.dirigeant.push({
      id: 'dir-neg-treso',
      title: `${negativeTreasury.length} compte(s) de trésorerie en déficit`,
      detail: 'Vérifiez votre position de liquidité et le plan de trésorerie.',
      severity: 'critical',
      module: 'treasury',
      subTab: 9,
    });
    result.controleur.push({
      id: 'cdg-neg-treso',
      title: `Tension de trésorerie (${negativeTreasury.length} compte(s) négatif(s))`,
      detail: 'Analysez le BFR et les sorties prioritaires sur 30/60/90 jours.',
      severity: 'critical',
      module: 'financial-analysis',
    });
  }

  // ── 7. Anomalies détectées par le moteur IA / Audit ───────────────────────
  const anomalies = anomaliesRes?.anomalies || [];
  anomalies.slice(0, 4).forEach((a, idx) => {
    if (a.type === 'BUDGET_VARIANCE') {
      // Les dépassements budgétaires relèvent du Contrôleur de Gestion et du Dirigeant
      result.controleur.push({
        id: `cdg-anom-${idx}`,
        title: 'Alerte dépassement budgétaire (> +20 %)',
        detail: a.message,
        severity: a.severity === 'HIGH' ? 'critical' : 'warning',
        module: 'budget',
      });
      if (a.severity === 'HIGH') {
        result.dirigeant.push({
          id: `dir-anom-${idx}`,
          title: 'Dépassement budgétaire prioritaire',
          detail: a.message,
          severity: 'critical',
          module: 'budget',
        });
      }
      return;
    }

    result.comptable.push({
      id: `cpt-anom-${idx}`,
      title:
        a.type === 'DUPLICATE_INVOICE'
          ? 'Doublon de facture suspecté'
          : 'Plafond client dépassé',
      detail: a.message,
      severity: a.severity === 'HIGH' ? 'critical' : 'warning',
      module: a.type === 'DUPLICATE_INVOICE' ? 'invoicing' : 'clients',
    });

    if (a.severity === 'HIGH') {
      result.dirigeant.push({
        id: `dir-anom-${idx}`,
        title: 'Alerte financière prioritaire',
        detail: a.message,
        severity: 'critical',
        module: 'ai',
      });
      result.cabinet.push({
        id: `cab-anom-${idx}`,
        title: 'Anomalie de révision comptable',
        detail: a.message,
        severity: 'critical',
        module: 'audit',
      });
    }
  });

  // ── 8. Fiscalité (TVA / AIR / DSF) ────────────────────────────────────────
  if (fiscalDecl) {
    const tvaNette = Number((fiscalDecl as any).tvaNette ?? (fiscalDecl as any).netVat ?? 0);
    const tvaCollectee = Number((fiscalDecl as any).tvaCollectee ?? 0);
    const tvaDeductible = Number((fiscalDecl as any).tvaDeductible ?? 0);
    const airTotal = Number((fiscalDecl as any).totalAir ?? (fiscalDecl as any).airRetenu ?? 0);

    result.fiscaliste.push({
      id: 'fis-tva-month',
      title: `Déclaration TVA mensuelle (${now.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })})`,
      detail:
        tvaNette >= 0
          ? `TVA nette à reverser : ${fmt(tvaNette)} (Collectée ${fmt(tvaCollectee)} / Déductible ${fmt(tvaDeductible)})`
          : `Crédit de TVA reportable : ${fmt(Math.abs(tvaNette))}`,
      severity: tvaNette > 0 ? 'warning' : 'info',
      module: 'fiscalite',
      subTab: 1,
    });

    if (airTotal > 0) {
      result.fiscaliste.push({
        id: 'fis-air-month',
        title: `Retenues AIR à déclarer : ${fmt(airTotal)}`,
        detail: 'Vérifiez le bordereau AIR avant l’échéance du 15 du mois.',
        severity: 'warning',
        module: 'fiscalite',
        subTab: 1,
      });
    }
  } else {
    result.fiscaliste.push({
      id: 'fis-tva-check',
      title: 'Préparer la déclaration TVA du mois',
      detail: 'Contrôlez les comptes 443 (TVA collectée) et 445 (TVA déductible).',
      severity: 'info',
      module: 'fiscalite',
      subTab: 1,
    });
  }

  result.fiscaliste.push({
    id: 'fis-calendar',
    title: 'Vérifier le calendrier fiscal OHADA',
    detail: 'Suivez les échéances TVA, acomptes IS/IMF et dépôt DSF.',
    severity: 'info',
    module: 'fiscalite',
    subTab: 10,
  });

  // ── 9. GED & Justificatifs ────────────────────────────────────────────────
  const unlinkedDocs = documents.filter((d) => !d.linkedPieceNumber);
  if (unlinkedDocs.length > 0) {
    result.comptable.push({
      id: 'cpt-ged-unlinked',
      title: `${unlinkedDocs.length} justificatif(s) GED non rattaché(s)`,
      detail: 'Associez chaque pièce archivée à son numéro de pièce comptable.',
      severity: 'info',
      module: 'documents',
    });
  }

  // ── 10. Administration, Conformité & Cabinet ──────────────────────────────
  if (!company?.rccm || !company?.nif) {
    const missing = [!company?.rccm ? 'RCCM' : null, !company?.nif ? 'NIF/NIU' : null].filter(Boolean).join(' & ');
    result.dirigeant.push({
      id: 'dir-legal',
      title: `Compléter la fiche légale (${missing})`,
      detail: 'Indispensable pour vos factures, états financiers OHADA et DSF.',
      severity: 'info',
      module: 'admin',
    });
    result.fiscaliste.push({
      id: 'fis-legal',
      title: `Identifiant fiscal manquant (${missing})`,
      detail: 'Renseignez le NIF/NIU et le RCCM dans Administration → Paramètres.',
      severity: 'warning',
      module: 'admin',
    });
    result.admin.push({
      id: 'adm-legal',
      title: `Fiche entreprise incomplète (${missing})`,
      detail: 'Complétez le RCCM, NIU/NIF et l’adresse légale dans Paramètres.',
      severity: 'warning',
      module: 'admin',
    });
  }

  result.admin.push({
    id: 'adm-rbac',
    title: 'Contrôler les utilisateurs & rôles RBAC',
    detail: 'Vérifiez les permissions (Admin, Comptable, Gestionnaire, Lecteur) et invitations.',
    severity: 'info',
    module: 'auth',
  });
  result.admin.push({
    id: 'adm-audit',
    title: 'Consulter la piste d’audit sécurité',
    detail: 'Passez en revue les connexions, validations et extournes récentes.',
    severity: 'info',
    module: 'audit',
  });

  if (!company?.isExerciceClosed) {
    result.cabinet.push({
      id: 'cab-revision',
      title: 'Revue des états financiers & balance OHADA',
      detail: 'Contrôlez le Bilan, Compte de Résultat et la piste d’audit avant clôture.',
      severity: 'info',
      module: 'reports',
      subTab: 2,
    });
  }

  return result;
}
