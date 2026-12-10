import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Bell, Search, LogOut, Filter, RefreshCw, ChevronDown,
  X, CheckCheck, AlertTriangle, AlertCircle, Info, ArrowRight,
  Building2, ShieldCheck, Settings, Loader2,
} from 'lucide-react';
import { UserRole } from '@financepro/shared';
import { api } from '../services/api';
import { ModuleId } from './Sidebar';

interface NavbarProps {
  currentModule: string;
  user: { name: string; email: string; role: UserRole };
  company: { id?: string; name: string; rccm?: string; nif?: string; currency: string };
  onLogout: () => void;
  onNavigate: (module: ModuleId, subTab?: any) => void;
  onRefresh: () => Promise<void> | void;
}

type SearchCategory = 'ALL' | 'MODULES' | 'CLIENTS' | 'SUPPLIERS' | 'INVOICES' | 'ENTRIES' | 'ACCOUNTS';

interface SearchEntryItem {
  id: string;
  category: Exclude<SearchCategory, 'ALL'>;
  title: string;
  subtitle: string;
  module: ModuleId;
  subTab?: any;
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
  { key: 'ACCOUNTS', label: 'Comptes' },
];

const MODULE_SHORTCUTS: SearchEntryItem[] = [
  { id: 'mod-dashboard', category: 'MODULES', title: 'Tableau de bord', subtitle: 'Pilotage & KPIs financiers', module: 'dashboard' },
  { id: 'mod-analysis', category: 'MODULES', title: 'Analyse financière', subtitle: 'Ratios, SIG & diagnostic', module: 'financial-analysis' },
  { id: 'mod-budget', category: 'MODULES', title: 'Budgets & Prévisions', subtitle: 'Suivi budgétaire et écarts', module: 'budget' },
  { id: 'mod-saisie', category: 'MODULES', title: 'Saisie comptable', subtitle: 'Nouvelle écriture SYSCOHADA', module: 'accounting', subTab: 'saisie' },
  { id: 'mod-journaux', category: 'MODULES', title: 'Journaux comptables', subtitle: 'Ventes, Achats, Banque, Caisse, OD', module: 'accounting', subTab: 'journaux' },
  { id: 'mod-plan', category: 'MODULES', title: 'Plan comptable SYSCOHADA', subtitle: 'Comptes classes 1 à 8', module: 'accounting', subTab: 'plan' },
  { id: 'mod-gl', category: 'MODULES', title: 'Grand livre', subtitle: 'Mouvements par compte', module: 'accounting', subTab: 'grand-livre' },
  { id: 'mod-balance', category: 'MODULES', title: 'Balance générale', subtitle: 'Soldes débiteurs et créditeurs', module: 'accounting', subTab: 'balance' },
  { id: 'mod-lettrage', category: 'MODULES', title: 'Lettrage des tiers', subtitle: 'Rapprochement factures / règlements', module: 'accounting', subTab: 'lettrage' },
  { id: 'mod-rappro', category: 'MODULES', title: 'Rapprochement bancaire', subtitle: 'Pointage relevés bancaires', module: 'accounting', subTab: 'rapprochement-bancaire' },
  { id: 'mod-cloture', category: 'MODULES', title: "Clôture d'exercice", subtitle: 'Arrêté et A-Nouveaux', module: 'accounting', subTab: 'cloture' },
  { id: 'mod-treasury', category: 'MODULES', title: 'Trésorerie — Banques & Caisses', subtitle: 'Soldes et mouvements', module: 'treasury', subTab: 2 },
  { id: 'mod-fiscalite', category: 'MODULES', title: 'Fiscalité & TVA', subtitle: 'Déclarations TVA, AIR & calendrier', module: 'fiscalite', subTab: 1 },
  { id: 'mod-clients', category: 'MODULES', title: 'Clients & Créances', subtitle: 'Portefeuille clients', module: 'clients' },
  { id: 'mod-suppliers', category: 'MODULES', title: 'Fournisseurs & Dettes', subtitle: 'Portefeuille fournisseurs', module: 'suppliers' },
  { id: 'mod-commandes', category: 'MODULES', title: 'Commandes & Livraisons', subtitle: 'Workflow achats / ventes', module: 'commandes' },
  { id: 'mod-invoicing', category: 'MODULES', title: 'Facturation', subtitle: 'Factures clients & retenues', module: 'invoicing' },
  { id: 'mod-reports', category: 'MODULES', title: 'États financiers OHADA', subtitle: 'Bilan, Compte de Résultat & TFT', module: 'reports', subTab: 2 },
  { id: 'mod-stocks', category: 'MODULES', title: 'Stocks & Inventaire', subtitle: 'Valorisation CUMP', module: 'stocks' },
  { id: 'mod-immo', category: 'MODULES', title: 'Immobilisations', subtitle: 'Actifs & amortissements', module: 'immobilisations' },
  { id: 'mod-paie', category: 'MODULES', title: 'Paie & Bulletins', subtitle: 'Salariés & cotisations', module: 'paie' },
  { id: 'mod-ged', category: 'MODULES', title: 'GED & Justificatifs', subtitle: 'Documents archivés', module: 'documents' },
  { id: 'mod-ai', category: 'MODULES', title: 'Assistant IA', subtitle: 'Analyses financières & OCR', module: 'ai' },
  { id: 'mod-bp', category: 'MODULES', title: 'Business Plan', subtitle: 'Prévisions & levée de fonds', module: 'business-plan' },
  { id: 'mod-admin', category: 'MODULES', title: 'Administration', subtitle: 'Paramètres entreprise & exercices', module: 'admin' },
  { id: 'mod-auth', category: 'MODULES', title: 'Utilisateurs & Sécurité', subtitle: 'Rôles RBAC & invitations', module: 'auth' },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentModule,
  user,
  company,
  onLogout,
  onNavigate,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<SearchCategory>('ALL');
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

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

  const initials = user.name
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  // Close all popovers when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
        setFilterOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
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
      const [clients, suppliers, invoices, entries, accounts] = await Promise.all([
        api.getClients().catch(() => []),
        api.getSuppliers().catch(() => []),
        api.getInvoices().catch(() => []),
        api.getEntries().catch(() => []),
        api.getAccounts().catch(() => []),
      ]);

      const items: SearchEntryItem[] = [
        ...clients.map((c) => ({
          id: `cli-${c.id}`,
          category: 'CLIENTS' as const,
          title: c.name,
          subtitle: `Client${c.email ? ` · ${c.email}` : ''}${c.phone ? ` · ${c.phone}` : ''}`,
          module: 'clients' as ModuleId,
        })),
        ...suppliers.map((s) => ({
          id: `sup-${s.id}`,
          category: 'SUPPLIERS' as const,
          title: s.name,
          subtitle: `Fournisseur${s.email ? ` · ${s.email}` : ''}${s.phone ? ` · ${s.phone}` : ''}`,
          module: 'suppliers' as ModuleId,
        })),
        ...invoices.map((inv) => ({
          id: `inv-${inv.id}`,
          category: 'INVOICES' as const,
          title: `${inv.invoiceNumber || 'Facture'} — ${inv.tierName || ''}`.trim(),
          subtitle: `Facture · ${Math.round(inv.totalTTC || 0).toLocaleString('fr-FR')} ${company.currency || 'FCFA'} · ${inv.status}`,
          module: 'invoicing' as ModuleId,
        })),
        ...entries.slice(0, 100).map((e) => ({
          id: `ent-${e.id}`,
          category: 'ENTRIES' as const,
          title: `${e.entryNumber || e.pieceNumber || 'Écriture'} — ${e.wording}`,
          subtitle: `Journal ${e.journalType} · ${e.date}`,
          module: 'accounting' as ModuleId,
          subTab: 'journaux',
        })),
        ...accounts.map((acc) => ({
          id: `acc-${acc.code}`,
          category: 'ACCOUNTS' as const,
          title: `${acc.code} — ${acc.label}`,
          subtitle: `Compte SYSCOHADA · Classe ${acc.classNum}`,
          module: 'accounting' as ModuleId,
          subTab: 'plan',
        })),
      ];
      setDataItems(items);
      setSearchDataLoaded(true);
    } finally {
      setSearchLoading(false);
    }
  }, [searchDataLoaded, searchLoading, company.currency]);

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

  const filteredResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const pool = [...MODULE_SHORTCUTS, ...dataItems].filter((item) => {
      if (searchFilter !== 'ALL' && item.category !== searchFilter) return false;
      if (!q) return item.category === 'MODULES';
      return item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q);
    });
    return pool.slice(0, 12);
  }, [searchQuery, searchFilter, dataItems]);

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

  const handleSelectSearchResult = (item: SearchEntryItem) => {
    setSearchOpen(false);
    setFilterOpen(false);
    setSearchQuery('');
    onNavigate(item.module, item.subTab);
  };

  const handleSelectNotification = (notif: NotificationItem) => {
    setReadIds((prev) => new Set(prev).add(notif.id));
    setNotifOpen(false);
    onNavigate(notif.module, notif.subTab);
  };

  return (
    <header
      ref={containerRef}
      className="h-16 flex items-center justify-between px-6 sticky top-0 z-30"
      style={{
        background: '#ffffff',
        borderBottom: '1px solid #EDE9FE',
        boxShadow: '0 1px 8px rgba(107,78,255,0.06)',
      }}
    >
      {/* Gauche : Titre + fil d'Ariane */}
      <div className="flex flex-col justify-center min-w-0">
        <h1 className="text-lg font-extrabold leading-tight truncate" style={{ color: '#1E1060' }}>
          {currentModule}
        </h1>
        <div className="text-[11px] font-medium truncate" style={{ color: '#9CA3AF' }}>
          <span style={{ color: '#6B4EFF', fontWeight: 600 }}>{company.name}</span>
          {' · '}Norme SYSCOHADA Révisé
          {company.currency && (
            <span className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold" style={{ background: '#F3F0FF', color: '#6B4EFF' }}>
              {company.currency}
            </span>
          )}
        </div>
      </div>

      {/* Centre : Barre de recherche + Filtre */}
      <div className="hidden lg:flex items-center gap-2 mx-6 flex-1 max-w-md relative">
        <div className="relative w-full">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5"
            style={{ color: '#9CA3AF' }}
          />
          <input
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
              } else if (e.key === 'Enter' && filteredResults.length > 0) {
                e.preventDefault();
                handleSelectSearchResult(filteredResults[0]);
              }
            }}
            placeholder={
              searchFilter === 'ALL'
                ? 'Rechercher module, client, facture, compte...'
                : `Filtrer : ${FILTER_LABELS.find((f) => f.key === searchFilter)?.label}...`
            }
            className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border focus:outline-none transition-all"
            style={{
              background: '#F8F7FF',
              border: searchOpen ? '1.5px solid #6B4EFF' : '1.5px solid #EDE9FE',
              color: '#1E1060',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              title="Effacer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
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
          <div className="absolute top-full right-0 mt-2 w-64 bg-white rounded-2xl border border-violet-100 shadow-2xl p-3 z-50 space-y-2.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
              <span className="text-[11px] font-extrabold text-[#1E1060] uppercase tracking-wider">
                Filtrer par catégorie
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

        {/* Popover Résultats de recherche */}
        {searchOpen && (
          <div className="absolute top-full left-0 right-10 mt-2 bg-white rounded-2xl border border-violet-100 shadow-2xl overflow-hidden z-50">
            <div className="px-3.5 py-2 bg-[#F8F7FF] border-b border-violet-100 flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider">
              <span>
                {searchQuery.trim()
                  ? `Résultats (${filteredResults.length})`
                  : 'Accès rapide aux modules'}
              </span>
              {searchLoading && (
                <span className="flex items-center gap-1 text-[#6B4EFF]">
                  <Loader2 className="w-3 h-3 animate-spin" /> Chargement...
                </span>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-50">
              {filteredResults.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-400">
                  Aucun résultat pour « {searchQuery} »
                </div>
              ) : (
                filteredResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSearchResult(item)}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-[#F8F7FF] transition-colors flex items-center justify-between gap-2 group"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#1E1060] truncate group-hover:text-[#6B4EFF]">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{item.subtitle}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-violet-50 text-[#6B4EFF] uppercase">
                        {FILTER_LABELS.find((f) => f.key === item.category)?.label}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-300 group-hover:text-[#6B4EFF]" />
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Droite : Actions + Profil */}
      <div className="flex items-center gap-3 relative">
        {/* Bouton actualiser */}
        <button
          type="button"
          onClick={handleRefreshClick}
          disabled={isRefreshing}
          className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all hover:opacity-90 disabled:opacity-60"
          style={{
            background: refreshDoneFlash ? '#ECFDF5' : '#EDE9FE',
            color: refreshDoneFlash ? '#059669' : '#6B4EFF',
            border: refreshDoneFlash ? '1.5px solid #A7F3D0' : '1.5px solid #DDD6FE',
          }}
          title="Actualiser les données de l'entreprise"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="hidden md:inline">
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

        {/* Profil utilisateur */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setFilterOpen(false);
              setSearchOpen(false);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2.5 rounded-xl px-1.5 py-1 hover:bg-[#F8F7FF] transition-colors text-left"
          >
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-xs text-white shadow-md"
              style={{ background: 'linear-gradient(135deg, #6B4EFF 0%, #8B72FF 100%)' }}
            >
              {initials}
            </div>
            <div className="hidden sm:block">
              <div className="text-xs font-bold leading-tight" style={{ color: '#1E1060' }}>
                {user.name}
              </div>
              <div className="text-[10px] font-semibold" style={{ color: roleColor[user.role] }}>
                {roleLabel[user.role]}
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 hidden sm:block" style={{ color: '#9CA3AF' }} />
          </button>

          {profileOpen && (
            <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-2xl border border-violet-100 shadow-2xl overflow-hidden z-50">
              <div className="px-4 py-3 bg-[#F8F7FF] border-b border-violet-100">
                <div className="text-xs font-extrabold text-[#1E1060] truncate">{user.name}</div>
                <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[10px] font-bold text-[#6B4EFF]">
                  <Building2 className="w-3 h-3" />
                  <span className="truncate">{company.name}</span>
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
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all hover:opacity-90"
          style={{ background: '#FEF2F2', color: '#EF4444', border: '1.5px solid #FECACA' }}
          title="Se déconnecter"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden md:inline">Déconnexion</span>
        </button>
      </div>
    </header>
  );
};

export default Navbar;
