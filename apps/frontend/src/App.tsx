import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { Sidebar, ModuleId } from './components/Sidebar';
import { AIAssistantWidget } from './components/AIAssistantWidget';
import { PosteLockModal } from './components/PosteLockModal';
import { api } from './services/api';
import {
  EMPTY_POSTE_TASKS,
  PosteDailyStateEntry,
  PosteDailyStateMap,
  PosteHoldersMap,
  PosteKeysStatusMap,
  PosteKeyStatus,
  WORK_POSTES,
  WorkPosteId,
  WorkPosteTasksMap,
  fetchWorkPosteTasks,
  getDefaultPosteHolders,
  getWorkPosteConfig,
  loadPosteHolders,
  loadSavedWorkPoste,
  loadUnlockedPosteForSession,
  mergePosteHolders,
  savePosteHolders,
  saveUnlockedPosteForSession,
  saveWorkPoste,
} from './utils/workPostes';
import { LoginScreen } from './components/LoginScreen';
import { RegisterScreen } from './components/RegisterScreen';
import { ForgotPasswordScreen } from './components/ForgotPasswordScreen';
import { ResetPasswordScreen } from './components/ResetPasswordScreen';
import { AcceptInviteScreen } from './components/AcceptInviteScreen';
import { OnboardingWizard } from './components/OnboardingWizard';
import { DashboardModule } from './components/modules/DashboardModule';
import { PosteWorkspaceModule } from './components/modules/PosteWorkspaceModule';
import { AccountingModule } from './components/modules/AccountingModule';
import { TreasuryModule } from './components/modules/TreasuryModule';
import { ClientsModule } from './components/modules/ClientsModule';
import { SuppliersModule } from './components/modules/SuppliersModule';
import { CommandesModule } from './components/modules/CommandesModule';
import { InvoicingModule } from './components/modules/InvoicingModule';
import { ReportsModule } from './components/modules/ReportsModule';
import { FinancialAnalysisModule } from './components/modules/FinancialAnalysisModule';
import { FiscaliteModule } from './components/modules/FiscaliteModule';
import { ImmobilisationsModule } from './components/modules/ImmobilisationsModule';
import { StocksModule } from './components/modules/StocksModule';
import { PaieModule } from './components/modules/PaieModule';
import { BudgetModule } from './components/modules/BudgetModule';
import { AIModule } from './components/modules/AIModule';
import { BusinessPlanModule } from './components/modules/BusinessPlanModule';
import { AdminModule } from './components/modules/AdminModule';
import { AuthModule } from './components/modules/AuthModule';
import { AuditModule } from './components/modules/AuditModule';
import DocumentsModule from './components/modules/DocumentsModule';
import { LandingPage } from './components/LandingPage';
import { useAuth } from './context/AuthContext';

const FullScreenLoader: React.FC = () => (
  <div className="flex h-screen w-screen items-center justify-center bg-[#F8F7FF]">
    <div className="flex flex-col items-center gap-3">
      <div className="w-10 h-10 rounded-full border-4 border-[#6B4EFF] border-t-transparent animate-spin" />
      <span className="text-[#6B4EFF] text-xs font-bold tracking-wider">MELO COMPTA</span>
    </div>
  </div>
);

const LandingRoute: React.FC = () => {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();

  if (isLoading) return <FullScreenLoader />;
  if (user) return <Navigate to="/app" replace />;

  return <LandingPage onLogin={() => navigate('/login')} onSignup={() => navigate('/register')} />;
};

const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading } = useAuth();
  if (isLoading) return <FullScreenLoader />;
  if (user) return <Navigate to="/app" replace />;
  return <>{children}</>;
};

interface NavHistoryEntry {
  module: ModuleId;
  subTab?: any;
}

function buildAppHistoryUrl(module: ModuleId, subTab?: any): string {
  const params = new URLSearchParams();
  params.set('m', module);
  if (subTab !== undefined && subTab !== null && subTab !== '') {
    params.set('t', String(subTab));
  }
  return `/app?${params.toString()}`;
}

const AppShell: React.FC = () => {
  const { user, company, isLoading, logout, refreshCompany, applyCompanyUpdate } = useAuth();
  const [activePoste, setActivePoste] = useState<WorkPosteId>(() => loadSavedWorkPoste());
  const [activeModule, setActiveModule] = useState<ModuleId>(() => getWorkPosteConfig(loadSavedWorkPoste()).defaultModule);
  const [activeSubTab, setActiveSubTab] = useState<any>(() => getWorkPosteConfig(loadSavedWorkPoste()).defaultSubTab);
  const [navHistory, setNavHistory] = useState<NavHistoryEntry[]>(() => {
    const cfg = getWorkPosteConfig(loadSavedWorkPoste());
    return [{ module: cfg.defaultModule, subTab: cfg.defaultSubTab }];
  });
  const [navIndex, setNavIndex] = useState<number>(0);
  const navHistoryRef = useRef<NavHistoryEntry[]>(navHistory);
  const navIndexRef = useRef<number>(navIndex);
  navHistoryRef.current = navHistory;
  navIndexRef.current = navIndex;
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [posteTasks, setPosteTasks] = useState<WorkPosteTasksMap>(EMPTY_POSTE_TASKS);
  const [posteHolders, setPosteHolders] = useState<PosteHoldersMap>(() =>
    getDefaultPosteHolders(),
  );
  const [posteDailyState, setPosteDailyState] = useState<PosteDailyStateMap>({});
  const [posteKeysStatus, setPosteKeysStatus] = useState<PosteKeysStatusMap>({});
  const [posteKeysLoaded, setPosteKeysLoaded] = useState(false);
  const [unlockedPoste, setUnlockedPoste] = useState<WorkPosteId | null>(null);
  const [pendingUnlockPoste, setPendingUnlockPoste] = useState<WorkPosteId | null>(null);
  const lastCompanyUpdatedAtRef = useRef<string | null>(null);
  const migratedHoldersCompanyRef = useRef<string | null>(null);
  const companyRef = useRef(company);
  companyRef.current = company;

  const lockedToPoste = (user?.posteScope as WorkPosteId | undefined) || null;

  useEffect(() => {
    if (!company?.id) return;
    const serverHolders = company.posteHolders;
    const hasServerHolders = Boolean(serverHolders && Object.keys(serverHolders).length > 0);
    const mergedFromServer = mergePosteHolders(serverHolders, user?.name);

    if (hasServerHolders) {
      setPosteHolders(mergedFromServer);
      savePosteHolders(company.id, mergedFromServer);
    } else {
      setPosteHolders(loadPosteHolders(company.id, user?.name));
    }

    if (company.posteDailyState) {
      setPosteDailyState(company.posteDailyState as PosteDailyStateMap);
    } else {
      setPosteDailyState({});
    }

    if (lockedToPoste) {
      const cfg = getWorkPosteConfig(lockedToPoste);
      setActivePoste(lockedToPoste);
      saveWorkPoste(lockedToPoste);
      setUnlockedPoste(lockedToPoste);
      saveUnlockedPosteForSession(company.id, user?.id, lockedToPoste);
      setActiveModule(cfg.defaultModule);
      setActiveSubTab(cfg.defaultSubTab);
    } else {
      setUnlockedPoste(loadUnlockedPosteForSession(company.id, user?.id));
    }
  }, [company?.id, user?.id, user?.name, lockedToPoste]);

  // Migration unique des noms de postes précédemment enregistrés uniquement en localStorage vers PostgreSQL
  useEffect(() => {
    if (!company?.id || !company.isOnboarded) return;
    if (migratedHoldersCompanyRef.current === company.id) return;
    migratedHoldersCompanyRef.current = company.id;

    const serverHolders = company.posteHolders || {};
    const defaults = getDefaultPosteHolders(user?.name);
    const localHolders = loadPosteHolders(company.id, user?.name);
    const toMigrate: Array<{ posteId: WorkPosteId; name: string }> = [];

    for (const p of WORK_POSTES) {
      if (lockedToPoste && p.id !== lockedToPoste) continue;
      if (serverHolders[p.id]) continue;
      const localVal = localHolders[p.id]?.trim();
      if (localVal && localVal !== defaults[p.id]) {
        toMigrate.push({ posteId: p.id, name: localVal });
      }
    }

    if (toMigrate.length === 0) return;

    Promise.allSettled(
      toMigrate.map(({ posteId, name }) => api.setPosteHolder(posteId, name)),
    )
      .then((results) => {
        for (const r of results) {
          if (r.status === 'fulfilled' && r.value) {
            const merged = mergePosteHolders(r.value, user?.name);
            setPosteHolders(merged);
            savePosteHolders(company.id, merged);
          }
        }
      })
      .catch(() => {
        // non bloquant
      });
  }, [company?.id, company?.isOnboarded, company?.posteHolders, user?.name, lockedToPoste]);

  const syncWorkspaceFromServer = useCallback(
    async (opts?: { refreshTasks?: boolean; markKeysLoaded?: boolean }) => {
      const currentCompany = companyRef.current;
      if (!currentCompany?.id || !currentCompany.isOnboarded) {
        if (opts?.markKeysLoaded) setPosteKeysLoaded(true);
        return;
      }
      try {
        const res = await api.getWorkspaceSync();
        if (!res) return;

        setPosteKeysStatus((res.posteKeys || {}) as PosteKeysStatusMap);

        const serverHolders = res.posteHolders || {};
        if (Object.keys(serverHolders).length > 0) {
          const mergedHolders = mergePosteHolders(serverHolders, user?.name);
          setPosteHolders(mergedHolders);
          savePosteHolders(currentCompany.id, mergedHolders);
        }

        if (res.posteDailyState) {
          setPosteDailyState(res.posteDailyState as PosteDailyStateMap);
        }

        const changed =
          res.companyUpdatedAt && lastCompanyUpdatedAtRef.current !== res.companyUpdatedAt;
        if (res.companyUpdatedAt) {
          lastCompanyUpdatedAtRef.current = res.companyUpdatedAt;
        }
        if (res.company && changed) {
          applyCompanyUpdate(res.company);
        }

        if (opts?.refreshTasks || changed) {
          fetchWorkPosteTasks(res.company || currentCompany)
            .then((tasks) => setPosteTasks(tasks))
            .catch(() => {
              // ignore transient errors
            });
        }
      } catch {
        // Fallback silencieux si hors-ligne temporairement
      } finally {
        if (opts?.markKeysLoaded) setPosteKeysLoaded(true);
      }
    },
    [company?.id, company?.isOnboarded, user?.name, applyCompanyUpdate],
  );

  // Chargement initial + resynchronisation lors des rafraîchissements manuels
  useEffect(() => {
    if (!company?.id || !company.isOnboarded) {
      setPosteKeysLoaded(true);
      return;
    }
    setPosteKeysLoaded(false);
    syncWorkspaceFromServer({ markKeysLoaded: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [company?.id, company?.isOnboarded, refreshNonce]);

  // Synchronisation automatique multi-appareils (retour sur l'onglet/tablette + polling 15 s)
  useEffect(() => {
    if (!company?.id || !company.isOnboarded) return;

    const handleResumeSync = () => {
      if (document.visibilityState === 'visible') {
        syncWorkspaceFromServer({ refreshTasks: true });
      }
    };
    const handleOnlineSync = () => {
      syncWorkspaceFromServer({ refreshTasks: true });
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncWorkspaceFromServer();
      }
    }, 15000);

    window.addEventListener('focus', handleResumeSync);
    document.addEventListener('visibilitychange', handleResumeSync);
    window.addEventListener('online', handleOnlineSync);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleResumeSync);
      document.removeEventListener('visibilitychange', handleResumeSync);
      window.removeEventListener('online', handleOnlineSync);
    };
  }, [company?.id, company?.isOnboarded, syncWorkspaceFromServer]);

  const handleUpdatePosteHolder = (posteId: WorkPosteId, holderName: string) => {
    const trimmed = holderName.trim();
    if (!trimmed) return;
    setPosteHolders((prev) => {
      const next = { ...prev, [posteId]: trimmed };
      savePosteHolders(company?.id, next);
      return next;
    });
    if (company?.id) {
      api
        .setPosteHolder(posteId, trimmed)
        .then((serverHolders) => {
          const merged = mergePosteHolders(serverHolders, user?.name);
          setPosteHolders(merged);
          savePosteHolders(company.id, merged);
          applyCompanyUpdate({ ...company, posteHolders: serverHolders });
        })
        .catch(() => {
          // Resynchronise depuis le serveur en cas d'échec
          syncWorkspaceFromServer();
        });
    }
  };

  const handleUpdatePosteDailyState = useCallback(
    (posteId: WorkPosteId, entry: PosteDailyStateEntry) => {
      setPosteDailyState((prev) => ({ ...prev, [posteId]: entry }));
      if (company?.id) {
        api
          .setPosteDailyState(posteId, entry)
          .then((serverState) => {
            setPosteDailyState(serverState as PosteDailyStateMap);
            applyCompanyUpdate({ ...company, posteDailyState: serverState });
          })
          .catch(() => {
            // non bloquant : la cache locale reste disponible
          });
      }
    },
    [company, applyCompanyUpdate],
  );

  const handlePosteKeyUpdated = (posteId: WorkPosteId, status: PosteKeyStatus) => {
    setPosteKeysStatus((prev) => ({ ...prev, [posteId]: status }));
    if (posteId === activePoste && status.isProtected) {
      setUnlockedPoste(activePoste);
      saveUnlockedPosteForSession(company?.id, user?.id, activePoste);
    } else if (posteId === unlockedPoste && !status.isProtected) {
      setUnlockedPoste(null);
      saveUnlockedPosteForSession(company?.id, user?.id, null);
    }
  };

  const handleLockActivePoste = () => {
    setUnlockedPoste(null);
    saveUnlockedPosteForSession(company?.id, user?.id, null);
  };

  const handleLogoutWithLockReset = async () => {
    setUnlockedPoste(null);
    saveUnlockedPosteForSession(company?.id, user?.id, null);
    await logout();
  };
  const [activeYear, setActiveYear] = useState<string>(() => {
    try {
      return localStorage.getItem('melo_active_year_v1') || '2026';
    } catch {
      return '2026';
    }
  });

  const handleSelectYear = (year: string) => {
    setActiveYear(year);
    try {
      localStorage.setItem('melo_active_year_v1', year);
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    if (!company?.id || !company.isOnboarded) return;
    let cancelled = false;
    fetchWorkPosteTasks(company)
      .then((tasks) => {
        if (!cancelled) setPosteTasks(tasks);
      })
      .catch(() => {
        // ignore transient errors
      });
    return () => {
      cancelled = true;
    };
  }, [company?.id, company?.isOnboarded, company?.rccm, company?.nif, company?.currency, company?.isExerciceClosed, activeYear, refreshNonce]);

  const navigateTo = useCallback((module: ModuleId, subTab?: any) => {
    setActiveModule(module);
    setActiveSubTab(subTab);

    const history = navHistoryRef.current;
    const idx = navIndexRef.current;
    const current = history[idx];
    if (current && current.module === module && current.subTab === subTab) {
      return;
    }

    const nextHistory = [...history.slice(0, idx + 1), { module, subTab }].slice(-50);
    const nextIdx = nextHistory.length - 1;
    navHistoryRef.current = nextHistory;
    navIndexRef.current = nextIdx;
    setNavHistory(nextHistory);
    setNavIndex(nextIdx);

    try {
      window.history.pushState(
        { meloNav: true, idx: nextIdx, module, subTab },
        '',
        buildAppHistoryUrl(module, subTab),
      );
    } catch {
      // ignore history errors
    }
  }, []);

  const handleGoBack = useCallback(() => {
    const history = navHistoryRef.current;
    const idx = navIndexRef.current;
    if (idx > 0) {
      const targetIdx = idx - 1;
      const target = history[targetIdx];
      navIndexRef.current = targetIdx;
      setNavIndex(targetIdx);
      setActiveModule(target.module);
      setActiveSubTab(target.subTab);
      try {
        window.history.replaceState(
          { meloNav: true, idx: targetIdx, module: target.module, subTab: target.subTab },
          '',
          buildAppHistoryUrl(target.module, target.subTab),
        );
      } catch {
        // ignore
      }
      return;
    }
    if (activeModule !== 'workspace') {
      navigateTo('workspace');
    }
  }, [activeModule, navigateTo]);

  const handleGoForward = useCallback(() => {
    const history = navHistoryRef.current;
    const idx = navIndexRef.current;
    if (idx < history.length - 1) {
      const targetIdx = idx + 1;
      const target = history[targetIdx];
      navIndexRef.current = targetIdx;
      setNavIndex(targetIdx);
      setActiveModule(target.module);
      setActiveSubTab(target.subTab);
      try {
        window.history.replaceState(
          { meloNav: true, idx: targetIdx, module: target.module, subTab: target.subTab },
          '',
          buildAppHistoryUrl(target.module, target.subTab),
        );
      } catch {
        // ignore
      }
    }
  }, []);

  // Synchronise le bouton Retour/Suivant du navigateur (et le geste retour sur tablette)
  useEffect(() => {
    const current = navHistoryRef.current[navIndexRef.current];
    if (current) {
      try {
        window.history.replaceState(
          { meloNav: true, idx: navIndexRef.current, module: current.module, subTab: current.subTab },
          '',
          buildAppHistoryUrl(current.module, current.subTab),
        );
      } catch {
        // ignore
      }
    }

    const handlePopState = (e: PopStateEvent) => {
      const state = e.state;
      if (state && state.meloNav && state.module) {
        const nextIdx =
          typeof state.idx === 'number' && state.idx >= 0 && state.idx < navHistoryRef.current.length
            ? state.idx
            : navIndexRef.current;
        navIndexRef.current = nextIdx;
        setNavIndex(nextIdx);
        setActiveModule(state.module as ModuleId);
        setActiveSubTab(state.subTab);
      }
    };

    const handleKeyNav = (e: KeyboardEvent) => {
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        handleGoBack();
      } else if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        handleGoForward();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyNav);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyNav);
    };
  }, [handleGoBack, handleGoForward]);

  const applyPosteSwitch = (posteId: WorkPosteId, unlockedByKey: boolean) => {
    const cfg = getWorkPosteConfig(posteId);
    setActivePoste(posteId);
    saveWorkPoste(posteId);
    if (unlockedByKey) {
      setUnlockedPoste(posteId);
      saveUnlockedPosteForSession(company?.id, user?.id, posteId);
    } else if (unlockedPoste && unlockedPoste !== posteId) {
      // Quitter un poste protégé le reverrouille automatiquement pour les autres utilisateurs
      setUnlockedPoste(null);
      saveUnlockedPosteForSession(company?.id, user?.id, null);
    }
    // Ouvre directement le module métier principal du poste sélectionné
    // (l'écran dédié « Ma Journée » reste accessible dans le menu de chaque poste)
    navigateTo(cfg.defaultModule, cfg.defaultSubTab);
  };

  const handleSelectPoste = (posteId: WorkPosteId) => {
    // Un collaborateur connecté via une clé de poste reste isolé sur son propre poste
    if (lockedToPoste && posteId !== lockedToPoste) {
      return;
    }
    const isProtected = Boolean(posteKeysStatus[posteId]?.isProtected);
    if (isProtected && unlockedPoste !== posteId) {
      setPendingUnlockPoste(posteId);
      return;
    }
    applyPosteSwitch(posteId, isProtected && unlockedPoste === posteId);
  };

  const isActivePosteLocked =
    !lockedToPoste &&
    posteKeysLoaded &&
    Boolean(posteKeysStatus[activePoste]?.isProtected) &&
    unlockedPoste !== activePoste;

  const getModuleTitle = (id: ModuleId) => {
    switch (id) {
      case 'workspace': return 'Ma Journée';
      case 'dashboard': return 'Tableau de bord financier & KPIs';
      case 'accounting': return 'Comptabilité générale SYSCOHADA';
      case 'treasury': return 'Trésorerie, Banques & Caisses';
      case 'clients': return 'Gestion des clients & créances';
      case 'suppliers': return 'Gestion des fournisseurs & dettes';
      case 'commandes': return 'Commandes & livraisons';
      case 'invoicing': return 'Facturation & retenues fiscales (TVA/AIR)';
      case 'reports': return 'États financiers OHADA (Bilan & Compte de Résultat)';
      case 'financial-analysis': return 'Cockpit d\'analyse financière & diagnostic';
      case 'fiscalite': return 'Fiscalité — Déclarations TVA & AIR';
      case 'immobilisations': return 'Immobilisations & amortissements';
      case 'stocks': return 'Stocks & inventaire — valorisation CUMP';
      case 'paie': return 'Paie — Bulletins de salaire';
      case 'budget': return 'Budget prévisionnel & suivi des écarts';
      case 'ai': return 'Assistant IA — analyses basées sur vos données réelles';
      case 'business-plan': return 'Business Plan & levée de fonds';
      case 'admin': return 'Administration & paramètres d\'entreprise';
      case 'auth': return 'Authentification JWT & sécurité RBAC';
      case 'audit': return "Piste d'audit — historique des actions sensibles";
      case 'documents': return 'GED — Gestionnaire Électronique de Documents';
    }
  };

  const canGoBack = navIndex > 0 || activeModule !== 'workspace';
  const canGoForward = navIndex < navHistory.length - 1;
  const backTargetLabel =
    navIndex > 0
      ? getModuleTitle(navHistory[navIndex - 1].module)
      : 'Ma Journée';
  const forwardTargetLabel =
    canGoForward ? getModuleTitle(navHistory[navIndex + 1].module) : undefined;

  if (isLoading) return <FullScreenLoader />;
  if (!user || !company) return <Navigate to="/login" replace />;
  if (!company.isOnboarded) return <OnboardingWizard key={company.id} />;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#F8F7FF] text-slate-900">
      <Sidebar
        activeModule={activeModule}
        activeSubTab={activeSubTab}
        onSelectModule={(module, subTab) => navigateTo(module, subTab)}
        userRole={user.role}
        activePoste={activePoste}
        onSelectPoste={handleSelectPoste}
        posteTasks={posteTasks}
        posteHolders={posteHolders}
        posteKeysStatus={posteKeysStatus}
        unlockedPoste={unlockedPoste}
        lockedToPoste={lockedToPoste}
        onLockActivePoste={handleLockActivePoste}
        onLogout={handleLogoutWithLockReset}
        activeYear={activeYear}
        onSelectYear={handleSelectYear}
      />

      <div key={company.id} className="flex-1 flex flex-col h-full overflow-hidden">
        <Navbar
          currentModule={getModuleTitle(activeModule)}
          user={user}
          company={company}
          activePoste={activePoste}
          activePosteHolderName={posteHolders[activePoste]}
          onUpdatePosteHolder={handleUpdatePosteHolder}
          activePosteTasks={posteTasks[activePoste] || []}
          activeYear={activeYear}
          hidePosteBadge={activeModule === 'workspace' || activeModule === 'admin'}
          canGoBack={canGoBack}
          canGoForward={canGoForward}
          backTargetLabel={backTargetLabel}
          forwardTargetLabel={forwardTargetLabel}
          onGoBack={handleGoBack}
          onGoForward={handleGoForward}
          onLogout={handleLogoutWithLockReset}
          onNavigate={(module, subTab) => navigateTo(module, subTab)}
          onRefresh={async () => {
            await refreshCompany();
            setRefreshNonce((n) => n + 1);
          }}
        />

        <main
          key={`${company.id}-${refreshNonce}`}
          className={`flex-1 bg-[#F8F7FF] ${
            activeModule === 'documents' && !isActivePosteLocked ? 'overflow-hidden flex flex-col' : 'overflow-y-auto p-6'
          }`}
        >
          {!posteKeysLoaded ? (
            <div className="flex items-center justify-center min-h-[60vh]">
              <Loader2 className="w-7 h-7 text-[#6B4EFF] animate-spin" />
            </div>
          ) : isActivePosteLocked ? (
            <PosteLockModal
              mode="overlay"
              posteId={activePoste}
              posteHolders={posteHolders}
              posteKeysStatus={posteKeysStatus}
              onUnlocked={(id) => applyPosteSwitch(id, true)}
              onPickOtherPoste={(id) => handleSelectPoste(id)}
            />
          ) : (
            <>
              {activeModule === 'workspace' && (
                <PosteWorkspaceModule
                  activePoste={activePoste}
                  activeYear={activeYear}
                  posteTasks={posteTasks}
                  posteHolders={posteHolders}
                  posteDailyState={posteDailyState}
                  onUpdatePosteHolder={handleUpdatePosteHolder}
                  onUpdatePosteDailyState={handleUpdatePosteDailyState}
                  onSelectPoste={handleSelectPoste}
                  onNavigate={(mod, sub) => navigateTo(mod, sub)}
                  onRefreshData={() => setRefreshNonce((n) => n + 1)}
                />
              )}
              {activeModule === 'dashboard' && <DashboardModule onNavigate={(mod) => navigateTo(mod)} />}
              {activeModule === 'accounting' && <AccountingModule initialTab={activeSubTab} />}
              {activeModule === 'treasury' && <TreasuryModule initialTab={activeSubTab} />}
              {activeModule === 'clients' && <ClientsModule />}
              {activeModule === 'suppliers' && <SuppliersModule />}
              {activeModule === 'commandes' && <CommandesModule />}
              {activeModule === 'invoicing' && <InvoicingModule />}
              {activeModule === 'reports' && <ReportsModule initialTab={activeSubTab} />}
              {activeModule === 'financial-analysis' && <FinancialAnalysisModule />}
              {activeModule === 'fiscalite' && <FiscaliteModule initialTab={activeSubTab} />}
              {activeModule === 'immobilisations' && <ImmobilisationsModule />}
              {activeModule === 'stocks' && <StocksModule />}
              {activeModule === 'paie' && <PaieModule initialTab={activeSubTab} activeYear={activeYear} />}
              {activeModule === 'budget' && <BudgetModule />}
              {activeModule === 'ai' && <AIModule />}
              {activeModule === 'business-plan' && <BusinessPlanModule />}
              {activeModule === 'admin' && <AdminModule />}
              {activeModule === 'auth' && (
                <AuthModule
                  currentUser={user}
                  posteHolders={posteHolders}
                  posteKeysStatus={posteKeysStatus}
                  onPosteKeyUpdated={handlePosteKeyUpdated}
                />
              )}
              {activeModule === 'audit' && (user.role === 'ADMIN' || user.role === 'COMPTABLE') && <AuditModule />}
              {activeModule === 'documents' && <DocumentsModule />}
            </>
          )}
        </main>
      </div>

      {pendingUnlockPoste && (
        <PosteLockModal
          mode="modal"
          posteId={pendingUnlockPoste}
          posteHolders={posteHolders}
          posteKeysStatus={posteKeysStatus}
          onCancel={() => setPendingUnlockPoste(null)}
          onUnlocked={(id) => {
            setPendingUnlockPoste(null);
            applyPosteSwitch(id, true);
          }}
        />
      )}

      {activeModule !== 'workspace' && activeModule !== 'paie' && activeModule !== 'admin' && (
        <AIAssistantWidget
          currentScreen={`${getWorkPosteConfig(activePoste).aiContextLabel} · Exercice ${activeYear} · ${getModuleTitle(activeModule) || ''}`}
        />
      )}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingRoute />} />
        <Route path="/login" element={<PublicOnlyRoute><LoginScreen /></PublicOnlyRoute>} />
        <Route path="/register" element={<PublicOnlyRoute><RegisterScreen /></PublicOnlyRoute>} />
        <Route path="/forgot-password" element={<PublicOnlyRoute><ForgotPasswordScreen /></PublicOnlyRoute>} />
        <Route path="/reset-password" element={<ResetPasswordScreen />} />
        <Route path="/accept-invite" element={<AcceptInviteScreen />} />
        <Route path="/app" element={<AppShell />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
