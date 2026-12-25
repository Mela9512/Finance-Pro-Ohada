import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Bell, Search, LogOut, Filter, RefreshCw, ChevronDown,
  X, CheckCheck, AlertTriangle, AlertCircle, Info, ArrowLeft, ArrowRight,
  Building2, ShieldCheck, Settings, Loader2, Pencil, Check,
} from 'lucide-react';
import { UserRole } from '@financepro/shared';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { ModuleId } from './Sidebar';
import { WorkPosteId, WorkPosteTask, getNameInitials, getWorkPosteConfig } from '../utils/workPostes';

interface NavbarProps {
  currentModule: string;
  user: { name: string; email: string; role: UserRole };
  company: { id?: string; name: string; rccm?: string; nif?: string; currency: string };
  activePoste?: WorkPosteId;
  activePosteHolderName?: string;
  onUpdatePosteHolder?: (poste: WorkPosteId, name: string) => void;
  activePosteTasks?: WorkPosteTask[];
  activeYear?: string;
  hidePosteBadge?: boolean;
  canGoBack?: boolean;
  canGoForward?: boolean;
  backTargetLabel?: string;
  forwardTargetLabel?: string;
  onGoBack?: () => void;
  onGoForward?: () => void;
  onLogout: () => void;
  onNavigate: (module: ModuleId, subTab?: any) => void;
  onRefresh: () => Promise<void> | void;
}

type SearchCategory =
  | 'ALL'
  | 'MODULES'
  | 'CLIENTS'
  | 'SUPPLIERS'
  | 'INVOICES'
  | 'ENTRIES'
  | 'TREASURY'
  | 'STOCKS_IMMO'
  | 'COMMANDES'
  | 'PAIE'
  | 'DOCUMENTS'
  | 'ACCOUNTS'
  | 'ADMIN_AUDIT';

interface SearchEntryItem {
  id: string;
  category: Exclude<SearchCategory, 'ALL'>;
  title: string;
  subtitle: string;
  keywords?: string;
  module?: ModuleId;
  subTab?: any;
  switchCompanyId?: string;
}

interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  severity: 'error' | 'warning' | 'info';
  module: ModuleId;
  subTab?: any;
}

const roleLabel: Record<UserRole, string> = {
  ADMIN: 'Administrateur',
  COMPTABLE: 'Comptable',
  GESTIONNAIRE: 'Gestionnaire',
  LECTEUR: 'Lecteur',
};

const roleColor: Record<UserRole, string> = {
  ADMIN: '#6B4EFF',
  COMPTABLE: '#10B981',
  GESTIONNAIRE: '#F59E0B',
  LECTEUR: '#6B7280',
};

const FILTER_LABELS: { key: SearchCategory; label: string }[] = [
  { key: 'ALL', label: 'Tout' },
  { key: 'MODULES', label: 'Modules' },
  { key: 'CLIENTS', label: 'Clients' },
  { key: 'SUPPLIERS', label: 'Fournisseurs' },
  { key: 'INVOICES', label: 'Factures' },
  { key: 'ENTRIES', label: 'Écritures' },
  { key: 'TREASURY', label: 'Trésorerie' },
  { key: 'COMMANDES', label: 'Commandes' },
  { key: 'STOCKS_IMMO', label: 'Stocks & Immo' },
  { key: 'PAIE', label: 'Paie' },
  { key: 'DOCUMENTS', label: 'Documents' },
  { key: 'ACCOUNTS', label: 'Plan comptable' },
  { key: 'ADMIN_AUDIT', label: 'Entreprises & Audit' },
];

const CATEGORY_BADGE: Record<Exclude<SearchCategory, 'ALL'>, string> = {
  MODULES: 'Module',
  CLIENTS: 'Client',
  SUPPLIERS: 'Fournisseur',
  INVOICES: 'Facture',
  ENTRIES: 'Écriture',
  TREASURY: 'Trésorerie',
  STOCKS_IMMO: 'Stock / Immo',
  COMMANDES: 'Commande / BL',
  PAIE: 'Paie',
  DOCUMENTS: 'GED',
  ACCOUNTS: 'Compte',
  ADMIN_AUDIT: 'Admin / Audit',
};

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const MODULE_SHORTCUTS: SearchEntryItem[] = [
  { id: 'mod-dashboard', category: 'MODULES', title: 'Tableau de bord', subtitle: 'Pilotage & KPIs financiers', keywords: 'accueil kpi ca marge resultat', module: 'dashboard' },
  { id: 'mod-analysis', category: 'MODULES', title: 'Analyse financière', subtitle: 'Ratios, SIG, BFR & diagnostic', keywords: 'ratios sig ebe diagnostic rentabilite solvabilite', module: 'financial-analysis' },
  { id: 'mod-budget', category: 'MODULES', title: 'Budgets & Prévisions', subtitle: 'Suivi budgétaire et écarts', keywords: 'previsionnel ecart depenses', module: 'budget' },
  { id: 'mod-compta', category: 'MODULES', title: "Comptabilité — Vue d'ensemble", subtitle: 'Cockpit comptable SYSCOHADA', keywords: 'comptabilite syscohada', module: 'accounting', subTab: 'dashboard' },
  { id: 'mod-saisie', category: 'MODULES', title: 'Saisie comptable', subtitle: 'Nouvelle écriture débit / crédit', keywords: 'ecriture brouillard piece debit credit', module: 'accounting', subTab: 'saisie' },
  { id: 'mod-journaux', category: 'MODULES', title: 'Journaux comptables', subtitle: 'Ventes, Achats, Banque, Caisse, OD', keywords: 'journal achats ventes banque caisse od salaires', module: 'accounting', subTab: 'journaux' },
  { id: 'mod-plan', category: 'MODULES', title: 'Plan comptable SYSCOHADA', subtitle: 'Comptes classes 1 à 8', keywords: 'ohada classe compte', module: 'accounting', subTab: 'plan' },
  { id: 'mod-tiers', category: 'MODULES', title: 'Comptes tiers auxiliaires', subtitle: '411 Clients, 401 Fournisseurs, 421/422 Salariés', keywords: 'auxiliaire tiers 411 401 421 422', module: 'accounting', subTab: 'auxiliaires' },
  { id: 'mod-gl', category: 'MODULES', title: 'Grand livre', subtitle: 'Mouvements détaillés par compte', keywords: 'grand-livre mouvements solde', module: 'accounting', subTab: 'grand-livre' },
  { id: 'mod-balance', category: 'MODULES', title: 'Balance générale', subtitle: 'Soldes débiteurs et créditeurs', keywords: 'balance 6 colonnes', module: 'accounting', subTab: 'balance' },
  { id: 'mod-lettrage', category: 'MODULES', title: 'Lettrage des tiers', subtitle: 'Rapprochement factures / règlements', keywords: 'lettrer pointage', module: 'accounting', subTab: 'lettrage' },
  { id: 'mod-rappro', category: 'MODULES', title: 'Rapprochement bancaire', subtitle: 'Pointage relevés bancaires', keywords: 'banque releve rapprochement', module: 'accounting', subTab: 'rapprochement-bancaire' },
  { id: 'mod-finperiode', category: 'MODULES', title: 'Fin de période', subtitle: 'Régularisations CCA, PAR, CAP', keywords: 'regularisation dotation provision', module: 'accounting', subTab: 'fin-periode' },
  { id: 'mod-cloture', category: 'MODULES', title: "Clôture d'exercice", subtitle: 'Arrêté comptable et A-Nouveaux', keywords: 'cloturer verrouiller a-nouveaux', module: 'accounting', subTab: 'cloture' },
  { id: 'mod-controles', category: 'MODULES', title: 'Contrôles & Anomalies comptables', subtitle: 'Vérification conformité SYSCOHADA', keywords: 'anomalie verification conformite', module: 'accounting', subTab: 'controles' },
  { id: 'mod-treasury', category: 'MODULES', title: 'Trésorerie — Banques & Caisses', subtitle: 'Comptes bancaires, caisses & Mobile Money', keywords: 'tresorerie caisse banque mobile money solde', module: 'treasury', subTab: 2 },
  { id: 'mod-treasury-rappro', category: 'MODULES', title: 'Trésorerie — Rapprochements', subtitle: 'Import CSV relevés bancaires', keywords: 'import releve csv banque', module: 'treasury', subTab: 8 },
  { id: 'mod-treasury-prev', category: 'MODULES', title: 'Trésorerie — Prévisions', subtitle: 'Cashflow prévisionnel 30/60/90j', keywords: 'cashflow previsions liquidite', module: 'treasury', subTab: 9 },
  { id: 'mod-fiscalite', category: 'MODULES', title: 'Fiscalité — Déclarations TVA & AIR', subtitle: 'TVA collectée/déductible, AIR, calendrier', keywords: 'impot tva air dsf fiscal calendrier', module: 'fiscalite', subTab: 1 },
  { id: 'mod-clients', category: 'MODULES', title: 'Clients & Créances', subtitle: 'Portefeuille clients & encours', keywords: 'client creance relance', module: 'clients' },
  { id: 'mod-suppliers', category: 'MODULES', title: 'Fournisseurs & Dettes', subtitle: 'Portefeuille fournisseurs & échéances', keywords: 'fournisseur dette facture', module: 'suppliers' },
  { id: 'mod-commandes', category: 'MODULES', title: 'Commandes & Livraisons', subtitle: 'Bons de commande et bons de livraison', keywords: 'commande livraison bl bc', module: 'commandes' },
  { id: 'mod-invoicing', category: 'MODULES', title: 'Facturation', subtitle: 'Factures ventes/achats/avoirs & PDF', keywords: 'facture devis avoir tva air pdf', module: 'invoicing' },
  { id: 'mod-reports', category: 'MODULES', title: 'États financiers OHADA', subtitle: 'Bilan, Compte de Résultat, TFT & Liasse', keywords: 'bilan compte de resultat tft liasse dsf', module: 'reports', subTab: 2 },
  { id: 'mod-stocks', category: 'MODULES', title: 'Stocks & Inventaire', subtitle: 'Articles, mouvements & valorisation CUMP', keywords: 'stock article inventaire cump entree sortie', module: 'stocks' },
  { id: 'mod-immo', category: 'MODULES', title: 'Immobilisations', subtitle: 'Actifs, cessions & dotations amortissements', keywords: 'immobilisation actif amortissement dotation cession', module: 'immobilisations' },
  { id: 'mod-paie', category: 'MODULES', title: 'Paie & Bulletins', subtitle: 'Salariés, CNSS/CNPS, IRPP & bulletins', keywords: 'paie salaire bulletin employe cnss cnps irpp smig', module: 'paie' },
  { id: 'mod-ged', category: 'MODULES', title: 'GED & Justificatifs', subtitle: 'Documents archivés et pièces comptables', keywords: 'ged document fichier pdf piece justificatif', module: 'documents' },
  { id: 'mod-ai', category: 'MODULES', title: 'Assistant IA', subtitle: 'OCR factures, chat & analyses prédictives', keywords: 'ia intelligence ocr gemini assistant', module: 'ai' },
  { id: 'mod-bp', category: 'MODULES', title: 'Business Plan', subtitle: 'Projections financières, VAN & TRI', keywords: 'business plan levee fonds van tri', module: 'business-plan' },
  { id: 'mod-admin', category: 'MODULES', title: 'Administration & Paramètres', subtitle: 'Fiche entreprise, RCCM, NIF, exercices', keywords: 'parametre entreprise rccm nif capital logo', module: 'admin' },
  { id: 'mod-auth', category: 'MODULES', title: 'Utilisateurs & Sécurité RBAC', subtitle: 'Gestion des rôles, membres & invitations', keywords: 'utilisateur role securite invitation admin', module: 'auth' },
  { id: 'mod-audit', category: 'MODULES', title: "Piste d'audit", subtitle: 'Historique des actions sensibles', keywords: 'audit trace log historique', module: 'audit' },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentModule,
  user,
  company,
  activePoste = 'comptable',
  activePosteHolderName,
  onUpdatePosteHolder,
  activePosteTasks = [],
  activeYear = '2026',
  hidePosteBadge = false,
  canGoBack = false,
  canGoForward = false,
  backTargetLabel,
  forwardTargetLabel,
  onGoBack,
  onGoForward,
  onLogout,
  onNavigate,
  onRefresh,
}) => {
  const { companies, switchCompany } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<SearchCategory>('ALL');
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [posteTasksOpen, setPosteTasksOpen] = useState(false);
  const [editingHolder, setEditingHolder] = useState(false);
  const [holderDraft, setHolderDraft] = useState('');
  const [activeResultIndex, setActiveResultIndex] = useState(0);
  const currentPosteConfig = getWorkPosteConfig(activePoste);
  const displayedHolderName = activePosteHolderName?.trim() || user.name;
  const displayedInitials = getNameInitials(displayedHolderName);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshDoneFlash, setRefreshDoneFlash] = useState(false);

  const [dataItems, setDataItems] = useState<SearchEntryItem[]>([]);
  const [searchDataLoaded, setSearchDataLoaded] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifLoaded, setNotifLoaded] = useState(false);
  const [readIds, setReadIds] = useState<Set<string>>(new Set());

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  // Close popovers on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
        setFilterOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        setPosteTasksOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Load real search index on first search focus/input
  const loadSearchIndex = useCallback(async () => {
    if (searchDataLoaded || searchLoading) return;
    setSearchLoading(true);
    try {
      const currentYear = new Date().getFullYear();
      const [
        clients,
        suppliers,
        invoices,
        entries,
        accounts,
        treasuryAccounts,
        treasuryTxs,
        stockArticles,
        immobilisations,
        commandes,
        bonsLivraison,
        employees,
        bulletins,
        budgets,
        businessPlans,
        documents,
        usersList,
        auditPage,
      ] = await Promise.all([
        api.getClients().catch(() => []),
        api.getSuppliers().catch(() => []),
        api.getInvoices().catch(() => []),
        api.getEntries().catch(() => []),
        api.getAccounts().catch(() => []),
        api.getTreasuryAccounts().catch(() => []),
        api.getTreasuryTransactions().catch(() => []),
        api.getStockArticles().catch(() => []),
        api.getImmobilisations().catch(() => []),
        api.getCommandes().catch(() => []),
        api.getBonsLivraison().catch(() => []),
        api.getEmployees().catch(() => []),
        api.getBulletins().catch(() => []),
        api.getBudgets(currentYear).catch(() => []),
        api.getBusinessPlans().catch(() => []),
        api.getDocuments().catch(() => []),
        user.role === 'ADMIN' ? api.getUsers().catch(() => []) : Promise.resolve([]),
        user.role === 'ADMIN' || user.role === 'COMPTABLE'
          ? api.getAuditLog({ limit: 50 }).catch(() => null)
          : Promise.resolve(null),
      ]);

      const cur = company.currency || 'FCFA';
      const items: SearchEntryItem[] = [
        ...companies.map((c) => ({
          id: `comp-${c.id}`,
          category: 'ADMIN_AUDIT' as const,
          title: `Entreprise : ${c.name}`,
          subtitle: `${c.id === company.id ? 'Active · ' : 'Basculer vers cette entreprise · '}${c.currency || 'XAF'}${c.rccm ? ` · RCCM ${c.rccm}` : ''}`,
          keywords: `${c.name} ${c.legalName || ''} ${c.rccm || ''} ${c.nif || ''} ${c.city || ''} ${c.country || ''}`,
          switchCompanyId: c.id,
        })),
        ...clients.map((c) => ({
          id: `cli-${c.id}`,
          category: 'CLIENTS' as const,
          title: `${c.code ? `${c.code} — ` : ''}${c.name}`,
          subtitle: `Client · Solde ${Math.round(c.balance || 0).toLocaleString('fr-FR')} ${cur}${c.email ? ` · ${c.email}` : ''}${c.phone ? ` · ${c.phone}` : ''}`,
          keywords: `${c.nif || ''} ${c.address || ''} ${c.balance || 0}`,
          module: 'clients' as ModuleId,
        })),
        ...suppliers.map((s) => ({
          id: `sup-${s.id}`,
          category: 'SUPPLIERS' as const,
          title: `${s.code ? `${s.code} — ` : ''}${s.name}`,
          subtitle: `Fournisseur · Solde ${Math.round(s.balance || 0).toLocaleString('fr-FR')} ${cur}${s.email ? ` · ${s.email}` : ''}${s.phone ? ` · ${s.phone}` : ''}`,
          keywords: `${s.nif || ''} ${s.address || ''} ${s.balance || 0}`,
          module: 'suppliers' as ModuleId,
        })),
        ...invoices.map((inv) => ({
          id: `inv-${inv.id}`,
          category: 'INVOICES' as const,
          title: `${inv.invoiceNumber || 'Facture'} — ${inv.tierName || ''}`.trim(),
          subtitle: `Facture ${inv.type} · ${Math.round(inv.totalTTC || 0).toLocaleString('fr-FR')} ${cur} · ${inv.status} · ${inv.date}`,
          keywords: `${inv.totalTTC || 0} ${inv.paymentReference || ''} ${inv.notes || ''} ${(inv.items || []).map((i) => i.description).join(' ')}`,
          module: 'invoicing' as ModuleId,
        })),
        ...entries.map((e) => {
          const totalDebit = (e.lines || []).reduce((acc, l) => acc + (Number(l.debit) || 0), 0);
          return {
            id: `ent-${e.id}`,
            category: 'ENTRIES' as const,
            title: `${e.entryNumber || e.pieceNumber || 'Écriture'} — ${e.wording}`,
            subtitle: `Journal ${e.journalType} · ${e.date} · ${Math.round(totalDebit).toLocaleString('fr-FR')} ${cur}`,
            keywords: `${e.pieceNumber || ''} ${totalDebit} ${(e.lines || []).map((l) => `${l.accountCode} ${l.accountLabel} ${l.description || ''} ${l.reference || ''}`).join(' ')}`,
            module: 'accounting' as ModuleId,
            subTab: 'journaux',
          };
        }),
        ...treasuryAccounts.map((t) => ({
          id: `tacc-${t.id}`,
          category: 'TREASURY' as const,
          title: `${t.code} — ${t.name}`,
          subtitle: `${t.type} · Solde ${Math.round(t.balance || 0).toLocaleString('fr-FR')} ${t.currency || cur}${t.accountNumber ? ` · N° ${t.accountNumber}` : ''}`,
          keywords: `${t.rib || ''} ${t.accountNumber || ''} ${t.balance || 0}`,
          module: 'treasury' as ModuleId,
          subTab: 2,
        })),
        ...treasuryTxs.map((tx) => ({
          id: `ttx-${tx.id}`,
          category: 'TREASURY' as const,
          title: `${tx.reference || tx.type} — ${tx.description || tx.tierName || tx.category}`,
          subtitle: `${tx.treasuryAccountName} · ${Math.round(tx.amount || 0).toLocaleString('fr-FR')} ${cur} · ${tx.date} · ${tx.status}`,
          keywords: `${tx.tierName || ''} ${tx.category} ${tx.amount || 0}`,
          module: 'treasury' as ModuleId,
          subTab: 2,
        })),
        ...commandes.map((cmd) => ({
          id: `cmd-${cmd.id}`,
          category: 'COMMANDES' as const,
          title: `${cmd.numero} — ${cmd.tierName}`,
          subtitle: `Commande ${cmd.type} · ${Math.round(cmd.totalTTC || 0).toLocaleString('fr-FR')} ${cur} · ${cmd.status} · ${cmd.date}`,
          keywords: `${cmd.notes || ''} ${(cmd.items || []).map((i) => i.description).join(' ')}`,
          module: 'commandes' as ModuleId,
        })),
        ...bonsLivraison.map((bl) => ({
          id: `bl-${bl.id}`,
          category: 'COMMANDES' as const,
          title: `${bl.numero} — ${bl.tierName}`,
          subtitle: `Bon de livraison ${bl.type} · ${bl.status} · ${bl.date}`,
          keywords: (bl.items || []).map((i) => i.description).join(' '),
          module: 'commandes' as ModuleId,
        })),
        ...stockArticles.map((art) => ({
          id: `stk-${art.id}`,
          category: 'STOCKS_IMMO' as const,
          title: `${art.code} — ${art.label}`,
          subtitle: `Stock (${art.unite}) · Qté ${art.etat?.quantite ?? 0} · Compte ${art.accountCodeStock}`,
          keywords: `${art.accountCodeStock} ${art.unite}`,
          module: 'stocks' as ModuleId,
        })),
        ...immobilisations.map((imm) => ({
          id: `imm-${imm.id}`,
          category: 'STOCKS_IMMO' as const,
          title: `${imm.code} — ${imm.label}`,
          subtitle: `Immobilisation · ${Math.round(imm.valeurAcquisitionHT || 0).toLocaleString('fr-FR')} ${cur} · ${imm.status}`,
          keywords: `${imm.accountCode} ${imm.dateAcquisition}`,
          module: 'immobilisations' as ModuleId,
        })),
        ...employees.map((emp) => ({
          id: `emp-${emp.id}`,
          category: 'PAIE' as const,
          title: `${emp.matricule} — ${emp.nom}`,
          subtitle: `Salarié · ${emp.poste} · Salaire base ${Math.round(emp.salaireBase || 0).toLocaleString('fr-FR')} ${cur}`,
          keywords: `${emp.numeroCNSS || ''} ${emp.statut}`,
          module: 'paie' as ModuleId,
        })),
        ...bulletins.map((b) => ({
          id: `bul-${b.id}`,
          category: 'PAIE' as const,
          title: `Bulletin ${b.periodMonth}/${b.periodYear} — ${b.employeeName}`,
          subtitle: `Paie · Net ${Math.round(b.net || 0).toLocaleString('fr-FR')} ${cur} · ${b.status}`,
          keywords: `${b.periodYear} ${b.periodMonth} ${b.net || 0}`,
          module: 'paie' as ModuleId,
        })),
        ...budgets.map((bg) => ({
          id: `bdg-${bg.id}`,
          category: 'MODULES' as const,
          title: `Budget compte ${bg.accountCode} (${bg.exercice})`,
          subtitle: `Montant budgété : ${Math.round(bg.amountBudgeted || 0).toLocaleString('fr-FR')} ${cur}`,
          keywords: `budget ${bg.accountCode} ${bg.exercice} ${bg.amountBudgeted}`,
          module: 'budget' as ModuleId,
        })),
        ...businessPlans.map((bp) => ({
          id: `bp-${bp.id}`,
          category: 'MODULES' as const,
          title: `Business Plan — ${bp.title}`,
          subtitle: `Investissement ${Math.round(bp.investmentAmount || 0).toLocaleString('fr-FR')} ${cur} · Score ${bp.creditScore}/100`,
          keywords: bp.projectDescription,
          module: 'business-plan' as ModuleId,
        })),
        ...documents.map((doc) => ({
          id: `doc-${doc.id}`,
          category: 'DOCUMENTS' as const,
          title: doc.name || doc.originalName,
          subtitle: `GED · ${doc.category}${doc.linkedPieceNumber ? ` · Pièce ${doc.linkedPieceNumber}` : ''}`,
          keywords: `${doc.originalName} ${(doc.tags || []).join(' ')} ${doc.linkedPieceNumber || ''}`,
          module: 'documents' as ModuleId,
        })),
        ...accounts.map((acc) => ({
          id: `acc-${acc.code}`,
          category: 'ACCOUNTS' as const,
          title: `${acc.code} — ${acc.label}`,
          subtitle: `Compte SYSCOHADA · Classe ${acc.classNum}`,
          module: 'accounting' as ModuleId,
          subTab: 'plan',
        })),
        ...usersList.map((u) => ({
          id: `usr-${u.id}`,
          category: 'ADMIN_AUDIT' as const,
          title: `Utilisateur : ${u.name}`,
          subtitle: `${u.email} · Rôle ${roleLabel[u.role] || u.role}`,
          module: 'auth' as ModuleId,
        })),
        ...(auditPage?.items || []).map((log) => ({
          id: `aud-${log.id}`,
          category: 'ADMIN_AUDIT' as const,
          title: `Audit : ${log.action}`,
          subtitle: `${log.userName || log.userEmail} · ${log.entityType || 'Système'} · ${log.createdAt?.substring(0, 10) || ''}`,
          keywords: `${log.entityId || ''} ${log.userEmail || ''}`,
          module: 'audit' as ModuleId,
        })),
      ];
      setDataItems(items);
      setSearchDataLoaded(true);
    } finally {
      setSearchLoading(false);
    }
  }, [searchDataLoaded, searchLoading, company.currency, company.id, companies, user.role]);

  // Keyboard shortcut Ctrl+K / Cmd+K to open search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
        setFilterOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
        searchInputRef.current?.focus();
        loadSearchIndex();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loadSearchIndex]);

  // Load real alerts for notifications
  const loadNotifications = useCallback(async () => {
    setNotifLoading(true);
    try {
      const [anomaliesRes, clientsRiskRes, suppliersOverdueRes] = await Promise.all([
        api.aiGetAnomalies().catch(() => null),
        api.aiGetClientsRisk().catch(() => null),
        api.aiGetSuppliersOverdue().catch(() => null),
      ]);

      const next: NotificationItem[] = [];

      if (anomaliesRes?.anomalies?.length) {
        const typeLabel: Record<string, string> = {
          DUPLICATE_INVOICE: 'Doublon de facture détecté',
          CREDIT_LIMIT_EXCEEDED: 'Plafond de crédit dépassé',
          BUDGET_VARIANCE: 'Écart budgétaire signalé',
        };
        anomaliesRes.anomalies.slice(0, 4).forEach((a, idx) => {
          next.push({
            id: `anom-${idx}-${a.type}`,
            title: typeLabel[a.type] || 'Anomalie détectée',
            detail: a.message || 'Vérifier les écritures comptables',
            severity: a.severity === 'HIGH' ? 'error' : 'warning',
            module: 'accounting',
            subTab: 'controles',
          });
        });
      }

      if (clientsRiskRes?.clients?.length) {
        const risky = clientsRiskRes.clients.filter((c) => c.riskLevel === 'ELEVE' || c.overdueTotal > 0);
        if (risky.length > 0) {
          next.push({
            id: `cli-risk-${risky.length}`,
            title: `${risky.length} client(s) avec créance en retard`,
            detail: `${risky[0].customerName} — ${Math.round(risky[0].overdueTotal || 0).toLocaleString('fr-FR')} ${company.currency || 'FCFA'}`,
            severity: 'warning',
            module: 'clients',
          });
        }
      }

      if (suppliersOverdueRes?.suppliers?.length) {
        const overdueSuppliers = suppliersOverdueRes.suppliers.filter((s) => s.overdueTotal > 0 || s.riskLevel === 'ELEVE');
        if (overdueSuppliers.length > 0) {
          next.push({
            id: `sup-overdue-${overdueSuppliers.length}`,
            title: `${overdueSuppliers.length} échéance(s) fournisseur(s)`,
            detail: `${overdueSuppliers[0].supplierName} — ${Math.round(overdueSuppliers[0].overdueTotal || 0).toLocaleString('fr-FR')} ${company.currency || 'FCFA'}`,
            severity: 'info',
            module: 'suppliers',
          });
        }
      }

      if (!company.rccm || !company.nif) {
        next.push({
          id: 'cfg-company-legal',
          title: 'Fiche entreprise incomplète',
          detail: 'Complétez le RCCM et le NIF dans Administration → Paramètres.',
          severity: 'info',
          module: 'admin',
        });
      }

      setNotifications(next);
      setNotifLoaded(true);
    } finally {
      setNotifLoading(false);
    }
  }, [company.currency, company.nif, company.rccm]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const { filteredResults, totalMatches } = useMemo(() => {
    const tokens = normalizeText(searchQuery.trim()).split(/\s+/).filter(Boolean);
    const allPool = [...MODULE_SHORTCUTS, ...dataItems];

    const matched: { item: SearchEntryItem; score: number }[] = [];
    for (const item of allPool) {
      if (searchFilter !== 'ALL' && item.category !== searchFilter) continue;
      if (tokens.length === 0) {
        if (searchFilter === 'ALL' && item.category !== 'MODULES') continue;
        matched.push({ item, score: 1 });
        continue;
      }

      const normTitle = normalizeText(item.title);
      const normSub = normalizeText(item.subtitle);
      const normKw = normalizeText(item.keywords || '');
      const haystack = `${normTitle} ${normSub} ${normKw}`;

      if (!tokens.every((tok) => haystack.includes(tok))) continue;

      let score = 0;
      const joined = tokens.join(' ');
      if (normTitle.startsWith(joined)) score += 100;
      else if (normTitle.includes(joined)) score += 60;
      else if (tokens.every((t) => normTitle.includes(t))) score += 40;
      if (item.category !== 'MODULES') score += 10;
      matched.push({ item, score });
    }

    matched.sort((a, b) => b.score - a.score);
    return {
      filteredResults: matched.slice(0, 40).map((m) => m.item),
      totalMatches: matched.length,
    };
  }, [searchQuery, searchFilter, dataItems]);

  useEffect(() => {
    setActiveResultIndex(0);
  }, [searchQuery, searchFilter]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readIds.has(n.id)).length,
    [notifications, readIds],
  );

  const handleRefreshClick = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    setSearchDataLoaded(false);
    try {
      await onRefresh();
      await loadNotifications();
      setRefreshDoneFlash(true);
      setTimeout(() => setRefreshDoneFlash(false), 1800);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSelectSearchResult = async (item: SearchEntryItem) => {
    setSearchOpen(false);
    setFilterOpen(false);
    setSearchQuery('');
    if (item.switchCompanyId) {
      if (item.switchCompanyId !== company.id) {
        await switchCompany(item.switchCompanyId);
      }
      onNavigate('admin');
      return;
    }
    if (item.module) {
      onNavigate(item.module, item.subTab);
    }
  };

  const handleSelectNotification = (notif: NotificationItem) => {
    setReadIds((prev) => new Set(prev).add(notif.id));
    setNotifOpen(false);
    onNavigate(notif.module, notif.subTab);
  };

  return (
    <header
      ref={containerRef}
      className="h-16 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30 gap-3"
      style={{
        background: '#ffffff',
        borderBottom: '1px solid #EDE9FE',
        boxShadow: '0 1px 8px rgba(107,78,255,0.06)',
      }}
    >
      {/* Gauche : Boutons Retour / Suivant + Titre + fil d'Ariane */}
      <div className="flex items-center gap-2.5 min-w-0 shrink relative">
        {onGoBack && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onGoBack}
              disabled={!canGoBack}
              title={
                canGoBack
                  ? `Retour à : ${backTargetLabel || 'Page précédente'} (Alt+←)`
                  : 'Aucune page précédente'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-extrabold border transition-all ${
                canGoBack
                  ? 'bg-[#F8FAFF] hover:bg-[#2563EB] text-[#1E1060] hover:text-white border-slate-200 hover:border-[#2563EB] shadow-sm cursor-pointer'
                  : 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Retour</span>
            </button>
            {onGoForward && canGoForward && (
              <button
                type="button"
                onClick={onGoForward}
                title={`Avancer vers : ${forwardTargetLabel || 'Page suivante'} (Alt+→)`}
                className="p-2 rounded-xl border border-slate-200 bg-[#F8FAFF] hover:bg-[#2563EB] text-[#1E1060] hover:text-white hover:border-[#2563EB] shadow-sm transition-all"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col justify-center min-w-0 shrink overflow-hidden">
          <div className="flex items-center gap-2 min-w-0">
            <h1
              className="text-base sm:text-lg font-extrabold leading-tight truncate max-w-[230px] sm:max-w-[300px] xl:max-w-[380px]"
              style={{ color: '#1E1060' }}
              title={currentModule}
            >
              {currentModule}
            </h1>
            {!hidePosteBadge && (
              <button
                type="button"
                onClick={() => {
                  setPosteTasksOpen((v) => !v);
                  setSearchOpen(false);
                  setFilterOpen(false);
                  setNotifOpen(false);
                  setProfileOpen(false);
                }}
                className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border transition-all shrink-0 bg-[#EEF4FF] hover:bg-blue-100/80 text-[#2563EB] border-blue-200/80 whitespace-nowrap"
                title={`Poste ${currentPosteConfig.label} — Voir les tâches à traiter`}
              >
                <span className="px-1 py-0.2 rounded bg-[#2563EB] text-white text-[9px] font-black tracking-wide">
                  {currentPosteConfig.code}
                </span>
                <span className="text-slate-700 font-bold">
                  {activePoste === 'rh' && activePosteTasks.length === 0
                    ? '0 bulletin à valider'
                    : `${activePosteTasks.length} à traiter`}
                </span>
              </button>
            )}
          </div>
          <div className="text-[11px] font-semibold truncate text-slate-600">
            <span style={{ color: '#5B3DF5', fontWeight: 700 }}>{company.name}</span>
            {' · '}Exercice {activeYear} · SYSCOHADA Révisé
            {company.currency && (
              <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-extrabold" style={{ background: '#EDE9FE', color: '#5B3DF5' }}>
                {company.currency}
              </span>
            )}
          </div>
        </div>

        {/* Popover tâches « à traiter » du poste actif */}
        {posteTasksOpen && (
          <div className="absolute top-full left-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden z-50">
            <div className="px-4 py-3 bg-[#F8FAFF] border-b border-slate-100 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-[#1E1060] flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded-md bg-[#2563EB] text-white text-[9px] font-black">
                    {currentPosteConfig.code}
                  </span>
                  <span>À traiter — {currentPosteConfig.label}</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">{currentPosteConfig.shortDesc}</div>
              </div>
              <button
                type="button"
                onClick={() => setPosteTasksOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {activePosteTasks.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-emerald-700 font-semibold">
                  Aucune tâche urgente à traiter sur ce poste.
                </div>
              ) : (
                activePosteTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => {
                      setPosteTasksOpen(false);
                      onNavigate(task.module, task.subTab);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-[#F8F7FF] transition-colors flex items-start justify-between gap-2.5 group"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                          task.severity === 'critical'
                            ? 'bg-rose-500'
                            : task.severity === 'warning'
                              ? 'bg-amber-500'
                              : 'bg-blue-500'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 group-hover:text-[#2563EB] leading-snug">
                          {task.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          {task.detail}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#2563EB] shrink-0 mt-1" />
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Centre : Barre de recherche universelle élargie + Filtre */}
      <div
        className={`${
          searchOpen
            ? 'flex fixed top-16 left-0 right-0 px-4 py-3 bg-white border-b border-violet-100 shadow-lg z-40 md:static md:p-0 md:bg-transparent md:border-0 md:shadow-none'
            : 'hidden md:flex'
        } items-center gap-2 md:mx-2 flex-1 max-w-xl relative`}
      >
        <div className="relative w-full">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4"
            style={{ color: searchOpen ? '#6B4EFF' : '#9CA3AF' }}
          />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => {
              setSearchOpen(true);
              setFilterOpen(false);
              setNotifOpen(false);
              setProfileOpen(false);
              loadSearchIndex();
            }}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
              loadSearchIndex();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setSearchOpen(false);
                setFilterOpen(false);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSearchOpen(true);
                setActiveResultIndex((i) => Math.min(i + 1, Math.max(0, filteredResults.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveResultIndex((i) => Math.max(i - 1, 0));
              } else if (e.key === 'Enter' && filteredResults.length > 0) {
                e.preventDefault();
                handleSelectSearchResult(filteredResults[activeResultIndex] || filteredResults[0]);
              }
            }}
            placeholder={
              searchFilter === 'ALL'
                ? 'Rechercher un module, tiers, facture, écriture…'
                : `Rechercher dans ${FILTER_LABELS.find((f) => f.key === searchFilter)?.label}…`
            }
            className="w-full pl-10 pr-16 py-2 text-xs rounded-xl border focus:outline-none transition-all placeholder:text-slate-500 font-medium"
            style={{
              background: '#F8F7FF',
              border: searchOpen ? '1.5px solid #6B4EFF' : '1.5px solid #EDE9FE',
              color: '#1E1060',
            }}
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
            {searchQuery ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                className="text-slate-400 hover:text-slate-600 p-0.5"
                title="Effacer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="hidden xl:inline-block px-1.5 py-0.5 text-[9px] font-bold text-slate-400 bg-white border border-violet-100 rounded">
                Ctrl+K
              </span>
            )}
          </div>
        </div>

        {/* Bouton Filtrer */}
        <button
          type="button"
          onClick={() => {
            setFilterOpen((v) => !v);
            setNotifOpen(false);
            setProfileOpen(false);
            loadSearchIndex();
          }}
          className="relative p-2 rounded-xl border transition-colors shrink-0"
          style={{
            background: filterOpen || searchFilter !== 'ALL' ? '#EDE9FE' : '#F8F7FF',
            border: searchFilter !== 'ALL' ? '1.5px solid #6B4EFF' : '1.5px solid #EDE9FE',
            color: '#6B4EFF',
          }}
          title="Filtrer la recherche"
        >
          <Filter className="w-3.5 h-3.5" />
          {searchFilter !== 'ALL' && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#6B4EFF] border-2 border-white" />
          )}
        </button>

        {/* Popover Filtre */}
        {filterOpen && (
          <div className="absolute top-full right-0 mt-2 w-80 bg-white rounded-2xl border border-violet-100 shadow-2xl p-3.5 z-50 space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
              <span className="text-[11px] font-extrabold text-[#1E1060] uppercase tracking-wider">
                Filtrer par domaine
              </span>
              {searchFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setSearchFilter('ALL')}
                  className="text-[10px] font-bold text-[#6B4EFF] hover:underline"
                >
                  Réinitialiser
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FILTER_LABELS.map((f) => {
                const active = searchFilter === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => {
                      setSearchFilter(f.key);
                      setFilterOpen(false);
                      setSearchOpen(true);
                      searchInputRef.current?.focus();
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      active
                        ? 'bg-[#6B4EFF] text-white shadow-sm'
                        : 'bg-[#F8F7FF] text-slate-600 hover:bg-violet-100 hover:text-[#6B4EFF]'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Popover Résultats de recherche universelle (large) */}
        {searchOpen && (
          <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 w-[680px] max-w-[92vw] bg-white rounded-2xl border border-violet-200 shadow-2xl overflow-hidden z-50">
            {/* Barre de filtres intégrée */}
            <div className="px-3.5 py-2.5 bg-[#F8F7FF] border-b border-violet-100 space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <span>
                  {searchQuery.trim()
                    ? `${totalMatches} résultat${totalMatches > 1 ? 's' : ''} trouvé${totalMatches > 1 ? 's' : ''}${totalMatches > filteredResults.length ? ` (top ${filteredResults.length})` : ''}`
                    : searchFilter === 'ALL'
                    ? `Accès rapide · ${dataItems.length} éléments indexés`
                    : `${FILTER_LABELS.find((f) => f.key === searchFilter)?.label} (${totalMatches})`}
                </span>
                {searchLoading && (
                  <span className="flex items-center gap-1 text-[#6B4EFF]">
                    <Loader2 className="w-3 h-3 animate-spin" /> Indexation complète...
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {FILTER_LABELS.map((f) => {
                  const active = searchFilter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setSearchFilter(f.key)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-all ${
                        active
                          ? 'bg-[#6B4EFF] text-white shadow-sm'
                          : 'bg-white text-slate-600 border border-violet-100 hover:bg-violet-50 hover:text-[#6B4EFF]'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-50">
              {filteredResults.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Aucun résultat pour « {searchQuery} » dans{' '}
                  {FILTER_LABELS.find((f) => f.key === searchFilter)?.label.toLowerCase()}.
                </div>
              ) : (
                filteredResults.map((item, idx) => {
                  const isHighlighted = idx === activeResultIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveResultIndex(idx)}
                      onClick={() => handleSelectSearchResult(item)}
                      className={`w-full text-left px-4 py-2.5 transition-colors flex items-center justify-between gap-3 group ${
                        isHighlighted ? 'bg-[#F3F0FF]' : 'hover:bg-[#F8F7FF]'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs font-bold truncate ${isHighlighted ? 'text-[#6B4EFF]' : 'text-[#1E1060]'}`}>
                          {item.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">{item.subtitle}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-md bg-violet-50 text-[#6B4EFF] border border-violet-100 uppercase">
                          {CATEGORY_BADGE[item.category]}
                        </span>
                        <ArrowRight className={`w-3.5 h-3.5 ${isHighlighted ? 'text-[#6B4EFF]' : 'text-slate-300'}`} />
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-3.5 py-1.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
              <span>↑↓ naviguer · ↵ ouvrir · Échap fermer</span>
              <span>Modules, tiers, écritures, trésorerie, stocks, paie, GED & comptes</span>
            </div>
          </div>
        )}
      </div>

      {/* Droite : Actions + Profil */}
      <div className="flex items-center gap-2.5 relative shrink-0">
        {/* Bouton recherche mobile */}
        <button
          type="button"
          onClick={() => {
            setSearchOpen((v) => !v);
            loadSearchIndex();
          }}
          className="md:hidden p-2 rounded-xl border"
          style={{ background: '#F8F7FF', border: '1.5px solid #EDE9FE', color: '#6B4EFF' }}
          title="Rechercher"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Bouton actualiser */}
        <button
          type="button"
          onClick={handleRefreshClick}
          disabled={isRefreshing}
          className="hidden sm:flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs font-bold transition-all hover:opacity-90 disabled:opacity-60"
          style={{
            background: refreshDoneFlash ? '#ECFDF5' : '#EDE9FE',
            color: refreshDoneFlash ? '#059669' : '#6B4EFF',
            border: refreshDoneFlash ? '1.5px solid #A7F3D0' : '1.5px solid #DDD6FE',
          }}
          title="Actualiser les données de l'entreprise"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="hidden xl:inline">
            {refreshDoneFlash ? 'Actualisé' : 'Actualiser'}
          </span>
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              setFilterOpen(false);
              setSearchOpen(false);
              setProfileOpen(false);
              if (next && !notifLoaded) {
                loadNotifications();
              }
            }}
            className="relative p-2 rounded-xl transition-colors hover:bg-violet-50"
            style={{
              background: notifOpen ? '#EDE9FE' : '#F8F7FF',
              border: '1.5px solid #EDE9FE',
            }}
            title="Notifications & alertes"
          >
            <Bell className="w-4 h-4" style={{ color: '#6B4EFF' }} />
            {unreadCount > 0 && (
              <>
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full animate-ping"
                  style={{ background: '#EF4444' }}
                />
                <span
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                  style={{ background: '#EF4444' }}
                />
              </>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-2xl border border-violet-100 shadow-2xl overflow-hidden z-50">
              <div className="px-4 py-3 bg-[#F8F7FF] border-b border-violet-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-[#1E1060]">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setReadIds(new Set(notifications.map((n) => n.id)))}
                      className="text-[10px] font-bold text-[#6B4EFF] hover:underline flex items-center gap-1"
                    >
                      <CheckCheck className="w-3 h-3" /> Tout lire
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={loadNotifications}
                    className="text-slate-400 hover:text-[#6B4EFF]"
                    title="Recharger les alertes"
                  >
                    <RefreshCw className={`w-3 h-3 ${notifLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifLoading && notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#6B4EFF]" />
                    Analyse des alertes...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    Aucune alerte en cours pour {company.name}.
                  </div>
                ) : (
                  notifications.map((n) => {
                    const isRead = readIds.has(n.id);
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleSelectNotification(n)}
                        className={`w-full text-left px-4 py-3 hover:bg-[#F8F7FF] transition-colors flex items-start gap-2.5 ${
                          isRead ? 'opacity-60' : ''
                        }`}
                      >
                        {n.severity === 'error' ? (
                          <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                        ) : n.severity === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        ) : (
                          <Info className="w-4 h-4 text-[#6B4EFF] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-[#1E1060] leading-snug">
                            {n.title}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">
                            {n.detail}
                          </div>
                        </div>
                        {!isRead && <span className="w-2 h-2 rounded-full bg-[#6B4EFF] shrink-0 mt-1.5" />}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Séparateur */}
        <div className="h-8 w-px" style={{ background: '#EDE9FE' }} />

        {/* Profil du poste actif (ex: [AN] Awa NDIAYE / Comptable) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setEditingHolder(false);
              setFilterOpen(false);
              setSearchOpen(false);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 hover:bg-[#F8F7FF] transition-colors text-left"
          >
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-xs text-white shadow-md shrink-0"
              style={{ background: '#2563EB' }}
            >
              {displayedInitials}
            </div>
            <div className="hidden sm:block max-w-[140px]">
              <div className="text-xs font-extrabold leading-tight truncate text-slate-900">
                {displayedHolderName}
              </div>
              <div className="text-[11px] font-semibold text-slate-600 truncate mt-0.5">
                {currentPosteConfig.label}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 hidden sm:block text-slate-500" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 bg-white rounded-2xl border border-violet-100 shadow-2xl overflow-hidden z-50">
              <div className="px-4 py-3 bg-[#F8FAFF] border-b border-slate-100 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#2563EB] text-white font-extrabold text-xs flex items-center justify-center shrink-0">
                      {displayedInitials}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">{displayedHolderName}</div>
                      <div className="text-[11px] font-semibold text-[#2563EB] truncate">{currentPosteConfig.label}</div>
                    </div>
                  </div>
                  {onUpdatePosteHolder && !editingHolder && (
                    <button
                      type="button"
                      onClick={() => {
                        setHolderDraft(displayedHolderName);
                        setEditingHolder(true);
                      }}
                      className="p-1.5 rounded-lg bg-white hover:bg-blue-50 text-slate-500 hover:text-[#2563EB] border border-slate-200 transition-colors shrink-0"
                      title={`Modifier le nom du poste ${currentPosteConfig.label}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {editingHolder && onUpdatePosteHolder && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (holderDraft.trim()) {
                        onUpdatePosteHolder(activePoste, holderDraft.trim());
                      }
                      setEditingHolder(false);
                    }}
                    className="flex items-center gap-1.5 pt-1"
                  >
                    <input
                      type="text"
                      value={holderDraft}
                      onChange={(e) => setHolderDraft(e.target.value)}
                      placeholder="Nom & Prénom..."
                      autoFocus
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-blue-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="submit"
                      className="p-1.5 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white"
                      title="Enregistrer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}

                <div className="pt-1.5 border-t border-slate-200/70 text-[10px] text-slate-500 space-y-0.5">
                  <div className="truncate">Compte connecté : <strong className="text-slate-700">{user.name}</strong> ({roleLabel[user.role]})</div>
                  <div className="flex items-center gap-1 text-[#6B4EFF] font-bold truncate">
                    <Building2 className="w-3 h-3 shrink-0" />
                    <span className="truncate">{company.name}</span>
                  </div>
                </div>
              </div>
              <div className="p-1.5 space-y-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('admin');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-700 hover:bg-[#F8F7FF] hover:text-[#6B4EFF] font-semibold"
                >
                  <Settings className="w-3.5 h-3.5" /> Paramètres entreprise
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onNavigate('auth');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-slate-700 hover:bg-[#F8F7FF] hover:text-[#6B4EFF] font-semibold"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Utilisateurs & Sécurité
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-red-600 hover:bg-red-50 font-bold"
                >
                  <LogOut className="w-3.5 h-3.5" /> Se déconnecter
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bouton déconnexion */}
        <button
          type="button"
          onClick={onLogout}
          className="flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs font-bold transition-all hover:opacity-90"
          style={{ background: '#FEF2F2', color: '#EF4444', border: '1.5px solid #FECACA' }}
          title="Se déconnecter"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">Déconnexion</span>
        </button>
      </div>
    </header>
  );
};

export default Navbar;
