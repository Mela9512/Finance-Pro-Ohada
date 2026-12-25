import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle,
  CheckCircle2,
  CircleDot,
  Edit3,
  Eye,
  FileText,
  Info,
  Loader2,
  Lock,
  Palette,
  PenTool,
  Save,
  Send,
  Shield,
  Stamp,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { Company, CompanyBranding, User, UserRole } from '@financepro/shared';
import { api, ApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import {
  FORMES_JURIDIQUES,
  SECTEURS,
  REGIMES_FISCAUX,
  TAUX_TVA,
  PAYS_OHADA,
  DEVISES,
  MODULES_LISTE,
  MODES_PAIEMENT_OPTIONS,
} from '../wizard/types';

type StepStatus = 'complete' | 'partial' | 'empty';

interface StepDefinition {
  num: number;
  shortTitle: string;
  fullTitle: string;
  icon: string;
}

const BRAND_PRESETS: Array<{
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
}> = [
  { id: 'ohada-violet', name: 'Violet SYSCOHADA', primary: '#1E1060', secondary: '#6B4EFF', accent: '#059669' },
  { id: 'corporate-blue', name: 'Bleu Corporate', primary: '#0F2D5E', secondary: '#2563EB', accent: '#0284C7' },
  { id: 'emerald-finance', name: 'Émeraude Finance', primary: '#064E3B', secondary: '#10B981', accent: '#0D9488' },
  { id: 'bordeaux-exec', name: 'Bordeaux Direction', primary: '#581C2F', secondary: '#BE123C', accent: '#B45309' },
  { id: 'slate-modern', name: 'Ardoise Moderne', primary: '#0F172A', secondary: '#475569', accent: '#2563EB' },
  { id: 'gold-prestige', name: 'Nuit & Or Prestige', primary: '#1C1917', secondary: '#B45309', accent: '#D97706' },
];

const DEFAULT_BRANDING: Required<
  Pick<
    CompanyBranding,
    'primaryColor' | 'secondaryColor' | 'accentColor' | 'fontStyle' | 'headerLayout' | 'showLogoOnDocuments' | 'showStampOnDocuments'
  >
> = {
  primaryColor: '#1E1060',
  secondaryColor: '#6B4EFF',
  accentColor: '#059669',
  fontStyle: 'MODERNE',
  headerLayout: 'GAUCHE',
  showLogoOnDocuments: true,
  showStampOnDocuments: true,
};

const STEPS_LIST: StepDefinition[] = [
  { num: 1, shortTitle: 'Identité & Charte', fullTitle: 'Informations générales, identité visuelle & charte graphique', icon: '🎨' },
  { num: 2, shortTitle: 'Identification légale', fullTitle: 'Identification légale & statut juridique', icon: '📜' },
  { num: 3, shortTitle: 'Coordonnées & siège', fullTitle: 'Coordonnées officielles & siège social', icon: '📍' },
  { num: 4, shortTitle: 'Comptabilité SYSCOHADA', fullTitle: 'Paramètres comptables & exercice SYSCOHADA', icon: '📊' },
  { num: 5, shortTitle: 'Fiscalité & TVA', fullTitle: 'Fiscalité, régime d’imposition & taux de TVA', icon: '⚖️' },
  { num: 6, shortTitle: 'Banque & trésorerie', fullTitle: 'Banque, caisse & modes de paiement', icon: '🏦' },
  { num: 7, shortTitle: 'Organisation & analytique', fullTitle: 'Organisation & structures analytiques', icon: '🏗️' },
  { num: 8, shortTitle: 'Utilisateurs & RBAC', fullTitle: 'Utilisateurs & habilitations (RBAC)', icon: '👥' },
  { num: 9, shortTitle: 'Modules applicatifs', fullTitle: 'Activation des modules applicatifs SYSCOHADA', icon: '🧩' },
  { num: 10, shortTitle: 'Validation & conformité', fullTitle: 'Synthèse & validation globale SYSCOHADA', icon: '🎯' },
];

const COUNTRY_DEFAULTS: Record<string, { currency: string; vatRate: number }> = {
  Cameroun: { currency: 'XAF', vatRate: 19.25 },
  "Côte d'Ivoire": { currency: 'XOF', vatRate: 18 },
  Sénégal: { currency: 'XOF', vatRate: 18 },
  Gabon: { currency: 'XAF', vatRate: 18 },
  Congo: { currency: 'XAF', vatRate: 18.9 },
  RDC: { currency: 'CDF', vatRate: 16 },
  Togo: { currency: 'XOF', vatRate: 18 },
  Bénin: { currency: 'XOF', vatRate: 18 },
  'Burkina Faso': { currency: 'XOF', vatRate: 18 },
  Mali: { currency: 'XOF', vatRate: 18 },
  Niger: { currency: 'XOF', vatRate: 18 },
  Tchad: { currency: 'XAF', vatRate: 18 },
  Centrafrique: { currency: 'XAF', vatRate: 19 },
  Guinée: { currency: 'GNF', vatRate: 18 },
  'Guinée Bissau': { currency: 'XOF', vatRate: 15 },
  Comores: { currency: 'KMF', vatRate: 15 },
  'Guinée Équatoriale': { currency: 'XAF', vatRate: 15 },
};

function fmtFrDate(iso?: string): string {
  if (!iso) return '—';
  const clean = iso.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const AdminModule: React.FC = () => {
  const { refreshCompany, company: ctxCompany, user: ctxUser } = useAuth();
  const isAdmin = ctxUser?.role === 'ADMIN';

  const [company, setCompany] = useState<Partial<Company> | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [activeStep, setActiveStep] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'stepped' | 'full'>('stepped');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Verrouillage des changements sensibles (devise si écritures/bulletins existants)
  const [hasAccountingActivity, setHasAccountingActivity] = useState(false);
  const [currencyUnlocked, setCurrencyUnlocked] = useState(false);
  const [confirmSensitiveModal, setConfirmSensitiveModal] = useState<
    | null
    | { type: 'exercice' }
    | { type: 'country'; nextCountry: string; nextCurrency: string; nextVat: number }
    | { type: 'unlock-currency' }
  >(null);
  const [togglingExercice, setTogglingExercice] = useState(false);

  // Logo, cachet & signature uploads
  const logoInputRef = useRef<HTMLInputElement>(null);
  const stampInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  // States pour Étape 7 (Organisation)
  const [newDept, setNewDept] = useState('');
  const [newCostCenter, setNewCostCenter] = useState('');
  const [newBranch, setNewBranch] = useState('');

  // States pour Étape 8 (Invitations)
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('COMPTABLE');
  const [inviteSentMessage, setInviteSentMessage] = useState<string | null>(null);
  const [modalErrorMessage, setModalErrorMessage] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);

  const normalizeCompany = (c: Partial<Company>): Partial<Company> => ({
    ...c,
    branding: {
      ...DEFAULT_BRANDING,
      ...(c.branding || {}),
    },
    departments: c.departments || ['Comptabilité', 'Direction Générale', 'Finance', 'Ressources Humaines'],
    costCenters: c.costCenters || ['Centre Douala - Akwa', 'Siège Social'],
    branches: c.branches || ['Direction Générale Douala'],
    enabledModules:
      c.enabledModules || [
        'comptabilite',
        'tresorerie',
        'ventes',
        'facturation',
        'paie',
        'budget',
        'etats',
        'dashboard',
      ],
    paymentMethods: c.paymentMethods || ['Virement bancaire', 'Chèque', 'Espèces', 'Mobile Money'],
  });

  // Pre-fill with AuthContext company to avoid blank screen
  useEffect(() => {
    if (ctxCompany && !company) {
      setCompany(normalizeCompany(ctxCompany));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ctxCompany]);

  const load = async () => {
    try {
      const [c, entries, bulletins] = await Promise.all([
        api.getCompany().catch(() => null),
        api.getEntries().catch(() => []),
        api.getBulletins().catch(() => []),
      ]);
      if (c) {
        setCompany(normalizeCompany(c));
        setHasUnsavedChanges(false);
      }
      setHasAccountingActivity((entries?.length || 0) > 0 || (bulletins?.length || 0) > 0);
    } catch {
      // fallback already applied via ctxCompany
    }
    try {
      const u = await api.getUsers();
      setUsers(u);
    } catch {
      // Non-admin users can't see the users list
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateCompanyField = (patch: Partial<Company>) => {
    setCompany((prev) => (prev ? { ...prev, ...patch } : prev));
    setHasUnsavedChanges(true);
    setSavedBanner(null);
  };

  const updateBrandingField = (patch: Partial<CompanyBranding>) => {
    setCompany((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        branding: {
          ...DEFAULT_BRANDING,
          ...(prev.branding || {}),
          ...patch,
        },
      };
    });
    setHasUnsavedChanges(true);
    setSavedBanner(null);
  };

  const handleImageAssetUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'logo' | 'stamp' | 'signature',
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Veuillez sélectionner une image valide (PNG ou JPG recommandés pour les PDF).');
      return;
    }
    const maxBytes = target === 'logo' ? 1024 * 1024 : 600 * 1024;
    if (file.size > maxBytes) {
      setErrorMessage(
        `Le fichier dépasse ${target === 'logo' ? '1 Mo' : '600 Ko'}. Compressez l’image avant l’import.`,
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'logo') {
          updateCompanyField({ logo: reader.result });
        } else if (target === 'stamp') {
          updateBrandingField({ stampImage: reader.result, showStampOnDocuments: true });
        } else {
          updateBrandingField({ signatureImage: reader.result, showStampOnDocuments: true });
        }
        setErrorMessage(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const nameIsValid = Boolean(company?.name && company.name.trim().length > 0);

  const persistCompany = async (opts?: { advanceNext?: boolean; label?: string }) => {
    if (!company || !isAdmin) return false;
    if (!company.name || !company.name.trim()) {
      setErrorMessage("Le nom de l'entreprise / marque est obligatoire avant l'enregistrement.");
      setActiveStep(1);
      setViewMode('stepped');
      return false;
    }
    setSaving(true);
    setErrorMessage(null);
    try {
      const updated = await api.updateCompany({
        name: company.name.trim(),
        logo: company.logo,
        branding: company.branding,
        language: company.language,
        currency: company.currency,
        country: company.country,
        legalName: company.legalName,
        legalForm: company.legalForm,
        rccm: company.rccm,
        nif: company.nif,
        capital: Number(company.capital) || 0,
        sector: company.sector,
        incorporationDate: company.incorporationDate,
        address: company.address,
        city: company.city,
        region: company.region,
        phone: company.phone,
        email: company.email,
        website: company.website,
        fiscalYearStart: company.fiscalYearStart,
        fiscalYearEnd: company.fiscalYearEnd,
        accountLength: Number(company.accountLength) || 6,
        taxRegime: company.taxRegime,
        taxCenter: company.taxCenter,
        taxNumber: company.taxNumber,
        vatRate: Number(company.vatRate) || 19.25,
        vatEnabled: company.vatEnabled,
        bankName: company.bankName,
        bankAccount: company.bankAccount,
        bankCode: company.bankCode,
        cashName: company.cashName,
        paymentMethods: company.paymentMethods,
        departments: company.departments,
        costCenters: company.costCenters,
        branches: company.branches,
        enabledModules: company.enabledModules,
      });
      setCompany(normalizeCompany(updated));
      setHasUnsavedChanges(false);
      await refreshCompany();
      const msg =
        opts?.label ||
        (viewMode === 'stepped'
          ? `Étape ${activeStep}/10 enregistrée avec succès.`
          : 'Configuration globale (10 étapes) enregistrée avec succès.');
      setSavedBanner(msg);
      setTimeout(() => setSavedBanner((prev) => (prev === msg ? null : prev)), 4000);
      if (opts?.advanceNext && activeStep < 10) {
        setActiveStep((prev) => Math.min(10, prev + 1));
      }
      return true;
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Erreur lors de la mise à jour des paramètres');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCompany = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await persistCompany();
  };

  const executeToggleExercice = async () => {
    if (!company || !isAdmin) return;
    setTogglingExercice(true);
    setErrorMessage(null);
    try {
      const updated = company.isExerciceClosed ? await api.reopenExercice() : await api.closeExercice();
      setCompany(normalizeCompany(updated));
      await refreshCompany();
      setSavedBanner(
        updated.isExerciceClosed
          ? 'Exercice comptable clôturé et verrouillé.'
          : 'Exercice comptable rouvert avec succès.',
      );
      setConfirmSensitiveModal(null);
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Erreur lors du changement d'état de l'exercice");
      setConfirmSensitiveModal(null);
    } finally {
      setTogglingExercice(false);
    }
  };

  const handleCountrySelect = (nextCountry: string) => {
    if (!company || nextCountry === company.country) return;
    const defaults = COUNTRY_DEFAULTS[nextCountry] || { currency: company.currency || 'XAF', vatRate: 18 };
    const willChangeCurrencyOrVat =
      defaults.currency !== company.currency || Number(defaults.vatRate) !== Number(company.vatRate);
    if (willChangeCurrencyOrVat) {
      setConfirmSensitiveModal({
        type: 'country',
        nextCountry,
        nextCurrency: defaults.currency,
        nextVat: defaults.vatRate,
      });
    } else {
      updateCompanyField({ country: nextCountry });
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalErrorMessage(null);
    setInviteSentMessage(null);
    setIsInviting(true);
    try {
      const res = await api.inviteUser({ email: inviteEmail, role: inviteRole });
      setInviteSentMessage(res.message);
      setInviteEmail('');
      load();
    } catch (err) {
      setModalErrorMessage(err instanceof ApiError ? err.message : "Erreur lors de l'envoi de l'invitation");
    } finally {
      setIsInviting(false);
    }
  };

  const toggleModule = (modId: string) => {
    if (!company || !isAdmin) return;
    const current = company.enabledModules || [];
    const updated = current.includes(modId) ? current.filter((m) => m !== modId) : [...current, modId];
    updateCompanyField({ enabledModules: updated });
  };

  const togglePaymentMethod = (method: string) => {
    if (!company || !isAdmin) return;
    const current = company.paymentMethods || [];
    const updated = current.includes(method) ? current.filter((m) => m !== method) : [...current, method];
    updateCompanyField({ paymentMethods: updated });
  };

  const addDepartment = () => {
    if (!newDept.trim() || !company) return;
    updateCompanyField({ departments: [...(company.departments || []), newDept.trim()] });
    setNewDept('');
  };

  const removeDepartment = (idx: number) => {
    if (!company) return;
    updateCompanyField({ departments: (company.departments || []).filter((_, i) => i !== idx) });
  };

  const addCostCenter = () => {
    if (!newCostCenter.trim() || !company) return;
    updateCompanyField({ costCenters: [...(company.costCenters || []), newCostCenter.trim()] });
    setNewCostCenter('');
  };

  const removeCostCenter = (idx: number) => {
    if (!company) return;
    updateCompanyField({ costCenters: (company.costCenters || []).filter((_, i) => i !== idx) });
  };

  const addBranch = () => {
    if (!newBranch.trim() || !company) return;
    updateCompanyField({ branches: [...(company.branches || []), newBranch.trim()] });
    setNewBranch('');
  };

  const removeBranch = (idx: number) => {
    if (!company) return;
    updateCompanyField({ branches: (company.branches || []).filter((_, i) => i !== idx) });
  };

  // ── Calcul dynamique de l'état de complétion par étape (1 à 10) ───────────
  const stepEvaluations = useMemo(() => {
    const map: Record<number, { status: StepStatus; missing: string[] }> = {};
    if (!company) return map;

    // 1. Informations générales
    const m1: string[] = [];
    if (!company.name?.trim()) m1.push('Nom entreprise');
    if (!company.currency) m1.push('Devise');
    if (!company.legalForm) m1.push('Forme juridique');
    map[1] = {
      status: m1.length === 0 ? 'complete' : company.name?.trim() ? 'partial' : 'empty',
      missing: m1,
    };

    // 2. Identification légale
    const m2: string[] = [];
    if (!company.legalName?.trim() && !company.name?.trim()) m2.push('Raison sociale');
    if (!company.rccm?.trim()) m2.push('RCCM');
    if (!company.nif?.trim()) m2.push('NIU / NIF');
    map[2] = {
      status: m2.length === 0 ? 'complete' : m2.length < 3 ? 'partial' : 'empty',
      missing: m2,
    };

    // 3. Coordonnées & siège
    const m3: string[] = [];
    if (!company.address?.trim()) m3.push('Adresse');
    if (!company.city?.trim()) m3.push('Ville');
    if (!company.phone?.trim() && !company.email?.trim()) m3.push('Téléphone ou email');
    map[3] = {
      status: m3.length === 0 ? 'complete' : m3.length < 3 ? 'partial' : 'empty',
      missing: m3,
    };

    // 4. Comptabilité SYSCOHADA
    const m4: string[] = [];
    if (!company.fiscalYearStart) m4.push('Date d’ouverture');
    if (!company.fiscalYearEnd) m4.push('Date de clôture');
    map[4] = {
      status: m4.length === 0 ? 'complete' : 'partial',
      missing: m4,
    };

    // 5. Fiscalité
    const m5: string[] = [];
    if (!company.taxRegime) m5.push('Régime fiscal');
    if (!company.taxCenter?.trim()) m5.push('Centre des impôts');
    map[5] = {
      status: m5.length === 0 ? 'complete' : company.taxRegime ? 'partial' : 'empty',
      missing: m5,
    };

    // 6. Banque & Trésorerie
    const m6: string[] = [];
    if (!company.bankName?.trim()) m6.push('Banque principale');
    if (!company.bankAccount?.trim()) m6.push('RIB / IBAN');
    map[6] = {
      status: m6.length === 0 ? 'complete' : company.bankName?.trim() || company.cashName?.trim() ? 'partial' : 'empty',
      missing: m6,
    };

    // 7. Organisation & analytique
    const hasOrg =
      (company.departments?.length || 0) > 0 &&
      (company.branches?.length || 0) > 0 &&
      (company.costCenters?.length || 0) > 0;
    map[7] = {
      status: hasOrg ? 'complete' : 'partial',
      missing: hasOrg ? [] : ['Structures analytiques à compléter'],
    };

    // 8. Utilisateurs & RBAC
    map[8] = {
      status: users.length > 0 ? 'complete' : 'partial',
      missing: users.length > 0 ? [] : ['Aucun utilisateur chargé'],
    };

    // 9. Modules applicatifs
    const modCount = company.enabledModules?.length || 0;
    map[9] = {
      status: modCount > 0 ? 'complete' : 'empty',
      missing: modCount > 0 ? [] : ['Activez au moins un module'],
    };

    // 10. Validation & conformité
    const prevComplete = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => map[n]?.status === 'complete').length;
    map[10] = {
      status: prevComplete === 9 ? 'complete' : prevComplete >= 5 ? 'partial' : 'empty',
      missing: prevComplete === 9 ? [] : [`${9 - prevComplete} étape(s) à finaliser`],
    };

    return map;
  }, [company, users]);

  const completedStepsCount = useMemo(
    () => STEPS_LIST.filter((s) => stepEvaluations[s.num]?.status === 'complete').length,
    [stepEvaluations],
  );
  const completionPct = Math.round((completedStepsCount / STEPS_LIST.length) * 100);
  const incompleteSteps = useMemo(
    () => STEPS_LIST.filter((s) => stepEvaluations[s.num]?.status !== 'complete' && s.num < 10),
    [stepEvaluations],
  );

  if (!company) {
    return (
      <div className="p-12 text-center text-slate-500 font-bold text-xs animate-pulse">
        Chargement des paramètres de l&apos;entreprise...
      </div>
    );
  }

  const currentStepDef = STEPS_LIST.find((s) => s.num === activeStep) || STEPS_LIST[0];
  const currencyLocked = hasAccountingActivity && !currencyUnlocked;
  const fiscalEndFormatted = fmtFrDate(company.fiscalYearEnd || '2026-12-31');
  const branding: CompanyBranding = { ...DEFAULT_BRANDING, ...(company.branding || {}) };
  const previewPrimary = branding.primaryColor || '#1E1060';
  const previewSecondary = branding.secondaryColor || '#6B4EFF';
  const previewAccent = branding.accentColor || '#059669';
  const previewFont =
    branding.fontStyle === 'CLASSIQUE'
      ? 'Georgia, "Times New Roman", serif'
      : branding.fontStyle === 'TECHNIQUE'
        ? '"Courier New", Courier, monospace'
        : 'Inter, Arial, Helvetica, sans-serif';

  const jumpToEditStep = (stepNum: number) => {
    setActiveStep(stepNum);
    setViewMode('stepped');
  };

  return (
    <div className="space-y-5 pb-24 animate-in fade-in duration-300">
      {/* Bandeau Lecture-Seule pour non-ADMIN */}
      {!isAdmin && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-2xl p-3.5 font-bold flex items-center gap-2">
          <Shield className="w-4 h-4 text-amber-600 shrink-0" />
          <span>
            Mode consultation — Votre rôle <strong>{ctxUser?.role}</strong> permet la visualisation des paramètres mais pas leur modification. Contactez l&apos;ADMIN pour toute mise à jour.
          </span>
        </div>
      )}

      {/* Messages de Statut */}
      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-2xl p-4 font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage(null)} className="text-rose-500 hover:text-rose-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {savedBanner && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-2xl p-4 font-bold flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{savedBanner}</span>
          </div>
          <button type="button" onClick={() => setSavedBanner(null)} className="text-emerald-600 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── En-tête Principal Fiche Entreprise + Progression Globale ────────── */}
      <div className="p-5 sm:p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => isAdmin && logoInputRef.current?.click()}
              title={isAdmin ? 'Importer ou modifier le logo de l’entreprise' : 'Logo de l’entreprise'}
              style={{
                background: company.logo
                  ? '#ffffff'
                  : `linear-gradient(135deg, ${previewPrimary}, ${previewSecondary})`,
              }}
              className="relative group w-14 h-14 rounded-2xl text-white flex items-center justify-center font-black text-xl shadow-md overflow-hidden shrink-0 border border-slate-200"
            >
              {company.logo ? (
                <img src={company.logo} alt={company.name || 'Logo'} className="w-full h-full object-contain bg-white p-1" />
              ) : (
                <span>{company.name ? company.name.substring(0, 2).toUpperCase() : 'MC'}</span>
              )}
              {isAdmin && (
                <span className="absolute inset-0 bg-slate-950/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Upload className="w-4 h-4 text-white" />
                </span>
              )}
            </button>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleImageAssetUpload(e, 'logo')}
              className="hidden"
            />
            <input
              ref={stampInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleImageAssetUpload(e, 'stamp')}
              className="hidden"
            />
            <input
              ref={signatureInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleImageAssetUpload(e, 'signature')}
              className="hidden"
            />

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-extrabold text-slate-900 truncate">
                  {company.name || 'Entreprise'}
                </h2>
                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                  {completedStepsCount}/10 étapes complétées ({completionPct} %)
                </span>
                {hasUnsavedChanges && (
                  <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                    Modifications non enregistrées
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 font-medium mt-0.5">
                Norme SYSCOHADA Révisé — Pays :{' '}
                <strong className="text-slate-900">{company.country || 'Cameroun'}</strong> · Devise :{' '}
                <strong className="text-violet-700">{company.currency || 'XAF'}</strong> · Clôture exercice :{' '}
                <strong className="text-slate-900 font-mono">{fiscalEndFormatted}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Switch Mode Vue */}
            <div className="flex bg-slate-100 p-1 rounded-2xl text-xs font-bold border border-slate-200/80">
              <button
                type="button"
                onClick={() => setViewMode('stepped')}
                className={`px-3 py-1.5 rounded-xl transition-all ${
                  viewMode === 'stepped'
                    ? 'bg-white text-violet-700 shadow-sm'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                Vue Étape par Étape
              </button>
              <button
                type="button"
                onClick={() => setViewMode('full')}
                className={`px-3 py-1.5 rounded-xl transition-all ${
                  viewMode === 'full'
                    ? 'bg-white text-violet-700 shadow-sm'
                    : 'text-slate-700 hover:text-slate-950'
                }`}
              >
                Vue Synthétique Complète
              </button>
            </div>

            {/* Statut Exercice + accès sécurisé Clôturer / Rouvrir */}
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl text-xs font-bold border ${
                company.isExerciceClosed
                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {company.isExerciceClosed ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
              <span>
                {company.isExerciceClosed ? 'Exercice clôturé' : `Exercice ouvert (clôture ${fiscalEndFormatted})`}
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setConfirmSensitiveModal({ type: 'exercice' })}
                  className={`ml-1 px-2 py-0.5 rounded-lg text-[10px] font-extrabold transition-colors ${
                    company.isExerciceClosed
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  }`}
                >
                  {company.isExerciceClosed ? 'Rouvrir' : 'Clôturer'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Barre de progression globale + raccourcis étapes à compléter */}
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
              <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden max-w-md">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-600 to-emerald-500 transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
              <span className="text-[11px] font-extrabold text-slate-700 tabular-nums">
                {completedStepsCount} / 10 complétées
              </span>
            </div>

            {incompleteSteps.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                <span className="font-bold text-slate-600">À compléter :</span>
                {incompleteSteps.slice(0, 4).map((s) => (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => jumpToEditStep(s.num)}
                    className="px-2 py-0.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold transition-colors"
                  >
                    {s.num}. {s.shortTitle}
                  </button>
                ))}
                {incompleteSteps.length > 4 && (
                  <span className="text-slate-500 font-bold">+{incompleteSteps.length - 4}</span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── GRILLE DES 10 ÉTAPES (2 lignes × 5 colonnes sur desktop : 100 % visibles, aucune troncature) ── */}
      <div className="bg-white rounded-2xl border border-violet-100 shadow-sm p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap px-1">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
            Navigation rapide — Les 10 étapes de configuration
          </div>
          <div className="flex items-center gap-3 text-[10px] font-bold text-slate-600">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Complétée
            </span>
            <span className="inline-flex items-center gap-1">
              <CircleDot className="w-3 h-3 text-amber-500" /> À revoir
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" /> Non commencée
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {STEPS_LIST.map((s) => {
            const evalInfo = stepEvaluations[s.num] || { status: 'empty', missing: [] };
            const isActive = activeStep === s.num && viewMode === 'stepped';
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  setActiveStep(s.num);
                  if (viewMode === 'full') setViewMode('stepped');
                }}
                title={
                  evalInfo.missing.length > 0
                    ? `${s.num}. ${s.shortTitle} — Manquant : ${evalInfo.missing.join(', ')}`
                    : `${s.num}. ${s.shortTitle} — Complète`
                }
                className={`px-3 py-2.5 rounded-xl text-left transition-all flex items-center justify-between gap-2 border ${
                  isActive
                    ? 'bg-violet-600 text-white border-violet-600 shadow-md'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-violet-50/70 hover:border-violet-300'
                }`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm shrink-0">{s.icon}</span>
                  <span className="text-[11px] font-extrabold leading-tight truncate">
                    {s.num}. {s.shortTitle}
                  </span>
                </div>
                <span className="shrink-0">
                  {evalInfo.status === 'complete' ? (
                    <CheckCircle2
                      className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-200' : 'text-emerald-600'}`}
                    />
                  ) : evalInfo.status === 'partial' ? (
                    <span
                      className={`w-2 h-2 rounded-full inline-block ${
                        isActive ? 'bg-amber-300' : 'bg-amber-500'
                      }`}
                    />
                  ) : (
                    <span
                      className={`w-2 h-2 rounded-full inline-block ${
                        isActive ? 'bg-white/40' : 'bg-slate-300'
                      }`}
                    />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── VUE SYNTHÉTIQUE COMPLÈTE (Récapitulatif lecture seule + bouton Modifier par bloc) ── */}
      {viewMode === 'full' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {STEPS_LIST.map((s) => {
            const evalInfo = stepEvaluations[s.num] || { status: 'empty', missing: [] };
            const isComplete = evalInfo.status === 'complete';

            const rows: Array<{ label: string; value: string; missing?: boolean }> = (() => {
              switch (s.num) {
                case 1:
                  return [
                    { label: 'Nom commercial / Marque', value: company.name || 'Non renseigné', missing: !company.name },
                    { label: 'Raison sociale', value: company.legalName || company.name || 'Non renseignée' },
                    { label: 'Forme juridique', value: company.legalForm || 'Non renseignée', missing: !company.legalForm },
                    {
                      label: 'Langue & Devise',
                      value: `${company.language === 'en' ? 'English (OHADA)' : company.language === 'pt' ? 'Português' : 'Français (OHADA)'} · ${company.currency || 'XAF'}`,
                    },
                    { label: 'Logo & Charte graphique', value: `${company.logo ? 'Logo importé' : 'Monogramme'} · ${previewPrimary} / ${previewSecondary}` },
                    {
                      label: 'Cachet & Signature',
                      value:
                        branding.stampImage || branding.signatureImage
                          ? [branding.stampImage ? 'Cachet ✓' : null, branding.signatureImage ? 'Signature ✓' : null]
                              .filter(Boolean)
                              .join(' · ')
                          : 'Non importés',
                    },
                  ];
                case 2:
                  return [
                    { label: 'Raison sociale officielle', value: company.legalName || company.name || 'Non renseignée' },
                    { label: 'N° RCCM', value: company.rccm || 'Manquant', missing: !company.rccm },
                    { label: 'N° Contribuable (NIU / NIF)', value: company.nif || 'Manquant', missing: !company.nif },
                    {
                      label: 'N° Employeur CNPS (ACS)',
                      value: company.acsStatus?.cnpsEmployerNumber || 'Non renseigné (voir Paie → Déclarations)',
                    },
                    {
                      label: 'Capital social & Secteur',
                      value: `${Number(company.capital || 0).toLocaleString('fr-FR')} ${company.currency || 'XAF'} · ${company.sector || '—'}`,
                    },
                  ];
                case 3:
                  return [
                    { label: 'Adresse du siège', value: company.address || 'Manquante', missing: !company.address },
                    { label: 'Ville / Région / Pays', value: [company.city, company.region, company.country].filter(Boolean).join(' · ') || '—', missing: !company.city },
                    { label: 'Téléphone / Email', value: [company.phone, company.email].filter(Boolean).join(' · ') || 'Manquant', missing: !company.phone && !company.email },
                  ];
                case 4:
                  return [
                    { label: 'Ouverture d’exercice', value: fmtFrDate(company.fiscalYearStart || '2026-01-01') },
                    { label: 'Clôture d’exercice', value: fiscalEndFormatted },
                    { label: 'Longueur des comptes', value: `${company.accountLength || 6} chiffres (SYSCOHADA)` },
                    { label: 'Statut exercice', value: company.isExerciceClosed ? 'Clôturé' : 'Ouvert' },
                  ];
                case 5:
                  return [
                    { label: 'Régime fiscal', value: company.taxRegime || 'Non renseigné', missing: !company.taxRegime },
                    { label: 'Centre des impôts', value: company.taxCenter || 'Manquant', missing: !company.taxCenter },
                    { label: 'Taux de TVA', value: `${company.vatRate ?? 19.25} %` },
                  ];
                case 6:
                  return [
                    { label: 'Banque principale', value: company.bankName || 'Manquante', missing: !company.bankName },
                    { label: 'RIB / IBAN', value: company.bankAccount || 'Manquant', missing: !company.bankAccount },
                    { label: 'Caisse principale', value: company.cashName || 'Caisse principale' },
                    { label: 'Modes de paiement', value: (company.paymentMethods || []).join(', ') || 'Aucun' },
                  ];
                case 7:
                  return [
                    { label: 'Départements', value: `${(company.departments || []).length} (${(company.departments || []).slice(0, 3).join(', ')})` },
                    { label: 'Agences & sites', value: `${(company.branches || []).length} (${(company.branches || []).slice(0, 2).join(', ')})` },
                    { label: 'Centres de coûts', value: `${(company.costCenters || []).length}` },
                  ];
                case 8:
                  return [
                    { label: 'Utilisateurs actifs', value: `${users.length} compte(s) RBAC` },
                    {
                      label: 'Membres',
                      value: users.slice(0, 3).map((u) => `${u.name} (${u.role})`).join(', ') || 'Voir onglet 8',
                    },
                  ];
                case 9:
                  return [
                    { label: 'Modules activés', value: `${(company.enabledModules || []).length} / ${MODULES_LISTE.length}` },
                    {
                      label: 'Périmètre',
                      value: (company.enabledModules || []).slice(0, 5).join(', ') || 'Aucun',
                    },
                  ];
                default:
                  return [
                    { label: 'Complétion globale', value: `${completedStepsCount}/10 étapes (${completionPct} %)` },
                    {
                      label: 'Conformité SYSCOHADA',
                      value: incompleteSteps.length === 0 ? 'Prêt pour production & DSF' : `${incompleteSteps.length} bloc(s) à compléter`,
                      missing: incompleteSteps.length > 0,
                    },
                  ];
              }
            })();

            return (
              <div
                key={s.num}
                className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-lg">{s.icon}</span>
                      <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide truncate">
                        {s.num}. {s.shortTitle}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isComplete ? (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          Complet
                        </span>
                      ) : (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                          {evalInfo.missing.length} manquant{evalInfo.missing.length > 1 ? 's' : ''}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => jumpToEditStep(s.num)}
                        className="px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-violet-600 text-violet-700 hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors"
                      >
                        <Edit3 className="w-3 h-3" /> Modifier
                      </button>
                    </div>
                  </div>

                  <dl className="space-y-1.5 text-xs">
                    {rows.map((r) => (
                      <div key={r.label} className="flex items-start justify-between gap-3">
                        <dt className="text-slate-500 font-semibold shrink-0">{r.label}</dt>
                        <dd
                          className={`text-right font-bold truncate ${
                            r.missing ? 'text-rose-600' : 'text-slate-900'
                          }`}
                        >
                          {r.value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ── MODE ÉTAPE PAR ÉTAPE (1 à 10) ────────────────────────────────── */
        <form onSubmit={handleSaveCompany} className="space-y-6">
          {/* ── ÉTAPE 1 : INFORMATIONS GÉNÉRALES, IDENTITÉ VISUELLE & CHARTE GRAPHIQUE ── */}
          {activeStep === 1 && (
            <div className="space-y-5">
              {/* Carte 1A : Identité générale, langue & devise */}
              <div className="p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🎨</span>
                    <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                      1. {STEPS_LIST[0].fullTitle}
                    </h3>
                  </div>
                  <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                    Étape 1 / 10
                  </span>
                </div>

                {/* Champs identité & langue/devise (3 cols desktop / 2 tablette / 1 mobile) */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">
                      Nom commercial / Marque <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={company.name || ''}
                      onChange={(e) => updateCompanyField({ name: e.target.value })}
                      placeholder="Ex : MELARO GROUP"
                      className={`w-full mt-1.5 p-2.5 rounded-xl border text-xs font-bold focus:bg-white ${
                        !nameIsValid
                          ? 'border-rose-400 bg-rose-50/40 focus:ring-2 focus:ring-rose-200'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                      required
                    />
                    {!nameIsValid ? (
                      <p className="text-[11px] font-bold text-rose-600 mt-1">
                        Le nom de l&apos;entreprise est obligatoire.
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Affiché dans l&apos;en-tête de l&apos;application et les tableaux de bord.
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">
                      Raison sociale complète
                    </label>
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={company.legalName || ''}
                      onChange={(e) => updateCompanyField({ legalName: e.target.value })}
                      placeholder={company.name ? `${company.name} SARL` : 'Ex : MELARO GROUP SARL'}
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Dénomination officielle imprimée sur les factures, bulletins et DSF.
                    </p>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">
                      Slogan / Baseline officielle
                    </label>
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={branding.slogan || ''}
                      onChange={(e) => updateBrandingField({ slogan: e.target.value })}
                      placeholder="Ex : Excellence & Solutions d’Entreprise en Afrique Centrale"
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Apparaît sous votre raison sociale sur les factures et attestations.
                    </p>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">Forme juridique</label>
                    <select
                      disabled={!isAdmin}
                      value={company.legalForm || 'SARL — Société à Responsabilité Limitée'}
                      onChange={(e) => updateCompanyField({ legalForm: e.target.value })}
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                    >
                      {FORMES_JURIDIQUES.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">
                      Activité / Secteur principal
                    </label>
                    <select
                      disabled={!isAdmin}
                      value={company.sector || 'Commerce & Distribution'}
                      onChange={(e) => updateCompanyField({ sector: e.target.value })}
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                    >
                      {SECTEURS.map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">Langue d&apos;affichage</label>
                    <select
                      disabled={!isAdmin}
                      value={company.language || 'fr'}
                      onChange={(e) => updateCompanyField({ language: e.target.value })}
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                    >
                      <option value="fr">Français (Standard OHADA)</option>
                      <option value="en">English (Standard OHADA — Bilingue Cameroun)</option>
                      <option value="pt">Português (OHADA / Guinée-Bissau)</option>
                    </select>
                  </div>

                  <div className="md:col-span-2 xl:col-span-3">
                    <div className="flex items-center justify-between gap-2 max-w-md">
                      <label className="text-[11px] font-bold text-slate-700 uppercase">
                        Devise principale du système
                      </label>
                      {currencyLocked && isAdmin && (
                        <button
                          type="button"
                          onClick={() => setConfirmSensitiveModal({ type: 'unlock-currency' })}
                          className="text-[10px] font-extrabold text-amber-800 hover:underline inline-flex items-center gap-1"
                        >
                          <Lock className="w-3 h-3" /> Déverrouiller
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center mt-1.5">
                      <select
                        disabled={!isAdmin || currencyLocked}
                        value={company.currency || 'XAF'}
                        onChange={(e) => updateCompanyField({ currency: e.target.value })}
                        className={`w-full p-2.5 rounded-xl border text-xs font-bold ${
                          currencyLocked
                            ? 'border-amber-200 bg-amber-50/50 text-slate-700 cursor-not-allowed'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        {DEVISES.map((d) => (
                          <option key={d.code} value={d.code}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-slate-500 inline-flex items-start gap-1.5">
                        <Info className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>
                          {currencyLocked
                            ? 'Verrouillée car des écritures ou bulletins existent déjà afin de préserver l’intégrité comptable.'
                            : 'La devise ne doit plus être modifiée après la première écriture ou le premier bulletin.'}
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Carte 1B : Charte graphique — Logo, Cachet, Signature & Palette de couleurs */}
              <div className="p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Palette className="w-4 h-4 text-violet-600" />
                    <h4 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                      Charte graphique, visuels officiels &amp; habillage des documents
                    </h4>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Appliquée automatiquement à vos factures PDF, attestations RH, bilans &amp; états
                  </span>
                </div>

                {/* 1. Les 3 visuels officiels (Logo / Cachet / Signature) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Logo */}
                  <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/90 flex flex-col justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        style={{
                          background: company.logo
                            ? '#ffffff'
                            : `linear-gradient(135deg, ${previewPrimary}, ${previewSecondary})`,
                        }}
                        className="w-14 h-14 rounded-xl text-white flex items-center justify-center font-black text-lg overflow-hidden border border-slate-200 shrink-0"
                      >
                        {company.logo ? (
                          <img src={company.logo} alt="Logo" className="w-full h-full object-contain p-1 bg-white" />
                        ) : (
                          <span>{company.name ? company.name.substring(0, 2).toUpperCase() : 'MC'}</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900">Logo officiel</div>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          PNG ou JPG (max 1 Mo). Affiché en en-tête des factures, attestations et bilans.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => logoInputRef.current?.click()}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white hover:bg-violet-50 border border-slate-300 text-slate-800 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5 text-violet-600" />
                        <span>{company.logo ? 'Changer' : 'Importer logo'}</span>
                      </button>
                      {company.logo && isAdmin && (
                        <button
                          type="button"
                          onClick={() => updateCompanyField({ logo: '' })}
                          className="p-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700"
                          title="Retirer le logo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Cachet officiel */}
                  <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/90 flex flex-col justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-14 h-14 rounded-xl bg-white flex items-center justify-center overflow-hidden border border-dashed border-slate-300 shrink-0">
                        {branding.stampImage ? (
                          <img src={branding.stampImage} alt="Cachet" className="w-full h-full object-contain p-1" />
                        ) : (
                          <Stamp className="w-6 h-6 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900">Cachet de l&apos;entreprise</div>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          PNG transparent recommandé (max 600 Ko). Apposé sur factures et documents RH.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => stampInputRef.current?.click()}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white hover:bg-violet-50 border border-slate-300 text-slate-800 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5 text-violet-600" />
                        <span>{branding.stampImage ? 'Changer' : 'Importer cachet'}</span>
                      </button>
                      {branding.stampImage && isAdmin && (
                        <button
                          type="button"
                          onClick={() => updateBrandingField({ stampImage: '' })}
                          className="p-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700"
                          title="Retirer le cachet"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Signature numérisée */}
                  <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/90 flex flex-col justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-14 h-14 rounded-xl bg-white flex items-center justify-center overflow-hidden border border-dashed border-slate-300 shrink-0">
                        {branding.signatureImage ? (
                          <img src={branding.signatureImage} alt="Signature" className="w-full h-full object-contain p-1" />
                        ) : (
                          <PenTool className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-900">Signature du signataire</div>
                        <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          PNG transparent (max 600 Ko). Signature officielle du DG ou Responsable RH.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => signatureInputRef.current?.click()}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white hover:bg-violet-50 border border-slate-300 text-slate-800 text-[11px] font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5 text-violet-600" />
                        <span>{branding.signatureImage ? 'Changer' : 'Importer signature'}</span>
                      </button>
                      {branding.signatureImage && isAdmin && (
                        <button
                          type="button"
                          onClick={() => updateBrandingField({ signatureImage: '' })}
                          className="p-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700"
                          title="Retirer la signature"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 2. Palettes prêtes à l'emploi + 3 sélecteurs de couleurs personnalisés */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="text-[11px] font-extrabold text-slate-700 uppercase">
                    Palette de couleurs de la charte graphique
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {BRAND_PRESETS.map((preset) => {
                      const active =
                        previewPrimary.toLowerCase() === preset.primary.toLowerCase() &&
                        previewSecondary.toLowerCase() === preset.secondary.toLowerCase();
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          disabled={!isAdmin}
                          onClick={() =>
                            updateBrandingField({
                              primaryColor: preset.primary,
                              secondaryColor: preset.secondary,
                              accentColor: preset.accent,
                            })
                          }
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border inline-flex items-center gap-2 transition-all ${
                            active
                              ? 'border-violet-600 bg-violet-50 text-violet-900 shadow-sm'
                              : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span className="inline-flex items-center -space-x-1">
                            <span className="w-3.5 h-3.5 rounded-full border border-white" style={{ backgroundColor: preset.primary }} />
                            <span className="w-3.5 h-3.5 rounded-full border border-white" style={{ backgroundColor: preset.secondary }} />
                            <span className="w-3.5 h-3.5 rounded-full border border-white" style={{ backgroundColor: preset.accent }} />
                          </span>
                          <span>{preset.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                    {(
                      [
                        {
                          key: 'primaryColor' as const,
                          label: 'Couleur principale (en-têtes & titres)',
                          value: previewPrimary,
                        },
                        {
                          key: 'secondaryColor' as const,
                          label: 'Couleur secondaire (accents & filets)',
                          value: previewSecondary,
                        },
                        {
                          key: 'accentColor' as const,
                          label: 'Couleur d’accentuation (nets & badges)',
                          value: previewAccent,
                        },
                      ] as const
                    ).map((c) => (
                      <div key={c.key} className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-600 uppercase block">{c.label}</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            disabled={!isAdmin}
                            value={c.value}
                            onChange={(e) => updateBrandingField({ [c.key]: e.target.value })}
                            className="w-9 h-9 rounded-lg border border-slate-300 cursor-pointer bg-white p-0.5 shrink-0"
                          />
                          <input
                            type="text"
                            disabled={!isAdmin}
                            value={c.value}
                            onChange={(e) => updateBrandingField({ [c.key]: e.target.value })}
                            maxLength={7}
                            className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-mono font-bold uppercase"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Mise en page des documents, signataire & mentions légales */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 pt-2 border-t border-slate-100">
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">Style typographique PDF</label>
                    <select
                      disabled={!isAdmin}
                      value={branding.fontStyle || 'MODERNE'}
                      onChange={(e) =>
                        updateBrandingField({
                          fontStyle: e.target.value as CompanyBranding['fontStyle'],
                        })
                      }
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                    >
                      <option value="MODERNE">Moderne — Sans-serif (Helvetica)</option>
                      <option value="CLASSIQUE">Classique — Serif (Times / Institutionnel)</option>
                      <option value="TECHNIQUE">Technique — Chasse fixe (Courier)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">Mise en page en-tête</label>
                    <select
                      disabled={!isAdmin}
                      value={branding.headerLayout || 'GAUCHE'}
                      onChange={(e) =>
                        updateBrandingField({
                          headerLayout: e.target.value as CompanyBranding['headerLayout'],
                        })
                      }
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                    >
                      <option value="GAUCHE">Standard — Raison sociale à gauche, logo à droite</option>
                      <option value="CENTRE">Institutionnel — En-tête centré</option>
                      <option value="BANDEAU">Bandeau coloré — Barre d&apos;accent supérieure</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">Signataire officiel par défaut</label>
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={branding.signatoryName || ''}
                      onChange={(e) => updateBrandingField({ signatoryName: e.target.value })}
                      placeholder="Ex : Dieudonné MELAMEM"
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-700 uppercase">Fonction du signataire</label>
                    <input
                      type="text"
                      disabled={!isAdmin}
                      value={branding.signatoryTitle || ''}
                      onChange={(e) => updateBrandingField({ signatoryTitle: e.target.value })}
                      placeholder="Ex : Le Directeur Général"
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase">
                      Conditions de règlement par défaut (Factures)
                    </label>
                    <textarea
                      rows={2}
                      disabled={!isAdmin}
                      value={branding.invoicePaymentTerms || ''}
                      onChange={(e) => updateBrandingField({ invoicePaymentTerms: e.target.value })}
                      placeholder="Ex : Règlement par virement bancaire ou chèque sous 30 jours. Aucun escompte pour paiement anticipé."
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase">
                      Mentions légales de pied de page (Factures &amp; Attestations)
                    </label>
                    <textarea
                      rows={2}
                      disabled={!isAdmin}
                      value={branding.footerMentions || ''}
                      onChange={(e) => updateBrandingField({ footerMentions: e.target.value })}
                      placeholder="Ex : MELARO GROUP SARL au capital de 10 000 000 XAF — RCCM Douala — NIU — Siège social Akwa"
                      className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-6 flex-wrap text-xs font-bold text-slate-700">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={branding.showLogoOnDocuments !== false}
                      onChange={(e) => updateBrandingField({ showLogoOnDocuments: e.target.checked })}
                      className="w-4 h-4 rounded border-slate-300 text-violet-600"
                    />
                    <span>Afficher le logo sur les factures, attestations &amp; bilans PDF</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={!isAdmin}
                      checked={branding.showStampOnDocuments !== false}
                      onChange={(e) => updateBrandingField({ showStampOnDocuments: e.target.checked })}
                      className="w-4 h-4 rounded border-slate-300 text-violet-600"
                    />
                    <span>Apposer automatiquement le cachet et la signature sur les documents officiels</span>
                  </label>
                </div>
              </div>

              {/* Carte 1C : Aperçu en direct d'un document officiel aux couleurs de l'entreprise */}
              <div className="p-6 bg-slate-50 rounded-3xl border border-slate-200/90 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-violet-600" />
                    <span className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                      Aperçu en direct de votre papeterie &amp; documents officiels
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveStep(2)}
                    className="text-xs font-extrabold text-violet-700 hover:underline inline-flex items-center gap-1"
                  >
                    <span>Compléter RCCM / NIU à l&apos;étape 2</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div
                  className="bg-white rounded-2xl border border-slate-300 shadow-md overflow-hidden max-w-3xl mx-auto"
                  style={{ fontFamily: previewFont }}
                >
                  {/* Bande supérieure de la charte */}
                  <div className="h-2.5 w-full" style={{ backgroundColor: previewPrimary }} />

                  <div className="p-6 space-y-4">
                    <div
                      className={`flex items-start justify-between gap-4 pb-3 border-b border-slate-200 ${
                        branding.headerLayout === 'CENTRE' && !(branding.showLogoOnDocuments !== false && company.logo)
                          ? 'text-center justify-center'
                          : ''
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="text-base font-black tracking-wide" style={{ color: previewPrimary }}>
                          {(company.legalName || company.name || 'VOTRE ENTREPRISE').toUpperCase()}
                        </div>
                        {branding.slogan && (
                          <div className="text-[11px] font-semibold" style={{ color: previewSecondary }}>
                            {branding.slogan}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-500">
                          {[company.address || 'Adresse du siège', company.city || 'Douala', company.country || 'Cameroun']
                            .filter(Boolean)
                            .join(' · ')}{' '}
                          {company.rccm ? `| RCCM : ${company.rccm}` : ''}{' '}
                          {company.nif ? `| NIU : ${company.nif}` : ''}
                        </div>
                      </div>
                      {branding.showLogoOnDocuments !== false && (
                        <div className="shrink-0">
                          {company.logo ? (
                            <img src={company.logo} alt="Aperçu logo" className="h-12 max-w-[96px] object-contain" />
                          ) : (
                            <div
                              className="w-11 h-11 rounded-full flex items-center justify-center text-white font-black text-xs"
                              style={{ backgroundColor: previewSecondary }}
                            >
                              {(company.name || 'MC').slice(0, 2).toUpperCase()}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Exemple de tableau / bandeau facture */}
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div>
                        <span
                          className="inline-block px-3 py-1 rounded-lg text-xs font-extrabold text-white"
                          style={{ backgroundColor: previewPrimary }}
                        >
                          FACTURE N° FAC-2026-001
                        </span>
                      </div>
                      <div className="text-right text-[11px] text-slate-600">
                        <div>Date : {fmtFrDate(new Date().toISOString().slice(0, 10))}</div>
                        <div className="font-bold" style={{ color: previewAccent }}>
                          Net à payer : 1 192 500 {company.currency || 'XAF'}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end pt-2">
                      <div className="text-[10px] text-slate-600 space-y-1">
                        <div className="font-bold uppercase text-slate-800">Conditions de règlement</div>
                        <div>
                          {branding.invoicePaymentTerms ||
                            'Règlement à réception par virement bancaire, chèque ou Mobile Money.'}
                        </div>
                      </div>
                      <div className="text-right space-y-1">
                        <div className="text-[10px] font-bold text-slate-700">
                          {branding.signatoryTitle || 'La Direction Générale'}
                        </div>
                        {branding.showStampOnDocuments !== false && (branding.stampImage || branding.signatureImage) ? (
                          <div className="flex items-center justify-end gap-2 min-h-[42px]">
                            {branding.stampImage && (
                              <img src={branding.stampImage} alt="Cachet" className="h-11 max-w-[80px] object-contain" />
                            )}
                            {branding.signatureImage && (
                              <img src={branding.signatureImage} alt="Signature" className="h-10 max-w-[90px] object-contain" />
                            )}
                          </div>
                        ) : (
                          <div className="text-[10px] italic text-slate-400 py-2">(Cachet &amp; signature)</div>
                        )}
                        <div className="text-[10px] font-extrabold text-slate-900">
                          {branding.signatoryName || ctxUser?.name || 'Direction'}
                        </div>
                      </div>
                    </div>

                    <div
                      className="pt-2.5 border-t text-center text-[9.5px] text-slate-500"
                      style={{ borderTopColor: previewSecondary }}
                    >
                      {branding.footerMentions ||
                        `${company.legalName || company.name || 'Entreprise'} · Conforme SYSCOHADA Révisé · ${company.country || 'Cameroun'}`}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 2 : IDENTIFICATION LÉGALE ───────────────────────────── */}
          {activeStep === 2 && (
            <div className="p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📜</span>
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    2. {STEPS_LIST[1].fullTitle}
                  </h3>
                </div>
                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                  Étape 2 / 10
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Raison sociale officielle</label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={company.legalName || company.name || ''}
                    onChange={(e) => updateCompanyField({ legalName: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Forme juridique</label>
                  <select
                    disabled={!isAdmin}
                    value={company.legalForm || 'SARL — Société à Responsabilité Limitée'}
                    onChange={(e) => updateCompanyField({ legalForm: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    {FORMES_JURIDIQUES.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    N° Registre du Commerce (RCCM)
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : CM-DOU-2026-B-14529"
                    value={company.rccm || ''}
                    onChange={(e) => updateCompanyField({ rccm: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    N° Contribuable (NIU / NIF)
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : M082612345678A"
                    value={company.nif || ''}
                    onChange={(e) => updateCompanyField({ nif: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    Capital social ({company.currency || 'XAF'})
                  </label>
                  <input
                    type="number"
                    disabled={!isAdmin}
                    placeholder="Ex : 10000000"
                    value={company.capital || ''}
                    onChange={(e) => updateCompanyField({ capital: Number(e.target.value) })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    Secteur d&apos;activité principal
                  </label>
                  <select
                    disabled={!isAdmin}
                    value={company.sector || 'Commerce & Distribution'}
                    onChange={(e) => updateCompanyField({ sector: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    {SECTEURS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 3 : COORDONNÉES & SIÈGE SOCIAL ──────────────────────── */}
          {activeStep === 3 && (
            <div className="p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📍</span>
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    3. {STEPS_LIST[2].fullTitle}
                  </h3>
                </div>
                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                  Étape 3 / 10
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Adresse du siège social</label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : Boulevard de la Liberté, Akwa"
                    value={company.address || ''}
                    onChange={(e) => updateCompanyField({ address: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Ville</label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : Douala"
                    value={company.city || ''}
                    onChange={(e) => updateCompanyField({ city: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Région / Province</label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : Littoral"
                    value={company.region || ''}
                    onChange={(e) => updateCompanyField({ region: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Pays de l&apos;espace OHADA</label>
                  <select
                    disabled={!isAdmin}
                    value={company.country || 'Cameroun'}
                    onChange={(e) => handleCountrySelect(e.target.value)}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    {PAYS_OHADA.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Modifier le pays propose l&apos;ajustement de la devise et du taux de TVA.
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Téléphone professionnel</label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : +237 699 00 00 00"
                    value={company.phone || ''}
                    onChange={(e) => updateCompanyField({ phone: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Email officiel</label>
                  <input
                    type="email"
                    disabled={!isAdmin}
                    placeholder="Ex : contact@melaro-group.com"
                    value={company.email || ''}
                    onChange={(e) => updateCompanyField({ email: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Site web officiel</label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : www.melaro-group.com"
                    value={company.website || ''}
                    onChange={(e) => updateCompanyField({ website: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-slate-50 focus:bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 4 : PARAMÈTRES COMPTABLES SYSCOHADA ─────────────────── */}
          {activeStep === 4 && (
            <div className="p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">📊</span>
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    4. {STEPS_LIST[3].fullTitle}
                  </h3>
                </div>
                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                  Étape 4 / 10
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    Date d&apos;ouverture d&apos;exercice
                  </label>
                  <input
                    type="date"
                    disabled={!isAdmin}
                    value={company.fiscalYearStart || '2026-01-01'}
                    onChange={(e) => updateCompanyField({ fiscalYearStart: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-slate-50 focus:bg-white"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Standard OHADA : 1er janvier ({fmtFrDate(company.fiscalYearStart || '2026-01-01')}).
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    Date de clôture d&apos;exercice
                  </label>
                  <input
                    type="date"
                    disabled={!isAdmin}
                    value={company.fiscalYearEnd || '2026-12-31'}
                    onChange={(e) => updateCompanyField({ fiscalYearEnd: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-slate-50 focus:bg-white"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Standard OHADA : 31 décembre ({fiscalEndFormatted}).
                  </p>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    Longueur des comptes généraux
                  </label>
                  <select
                    disabled={!isAdmin}
                    value={company.accountLength || 6}
                    onChange={(e) => updateCompanyField({ accountLength: Number(e.target.value) })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    <option value={6}>6 chiffres (Standard SYSCOHADA)</option>
                    <option value={8}>8 chiffres (SYSCOHADA étendu)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 5 : FISCALITÉ & RÉGIME IMPÔTS ───────────────────────── */}
          {activeStep === 5 && (
            <div className="p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">⚖️</span>
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    5. {STEPS_LIST[4].fullTitle}
                  </h3>
                </div>
                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                  Étape 5 / 10
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Régime fiscal</label>
                  <select
                    disabled={!isAdmin}
                    value={company.taxRegime || "Réel Normal d'Imposition"}
                    onChange={(e) => updateCompanyField({ taxRegime: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    {REGIMES_FISCAUX.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    Centre des impôts de rattachement
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : Centre des Impôts des Moyennes Entreprises (CIME)"
                    value={company.taxCenter || ''}
                    onChange={(e) => updateCompanyField({ taxCenter: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Taux de TVA applicable</label>
                  <select
                    disabled={!isAdmin}
                    value={company.vatRate || 19.25}
                    onChange={(e) => updateCompanyField({ vatRate: Number(e.target.value) })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    {TAUX_TVA.map((t, idx) => (
                      <option key={idx} value={t.valeur}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 6 : BANQUE & TRÉSORERIE ─────────────────────────────── */}
          {activeStep === 6 && (
            <div className="p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🏦</span>
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    6. {STEPS_LIST[5].fullTitle}
                  </h3>
                </div>
                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                  Étape 6 / 10
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    Nom de la banque principale
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : Afriland First Bank / UBA / SGC"
                    value={company.bankName || ''}
                    onChange={(e) => updateCompanyField({ bankName: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Numéro de compte RIB / IBAN</label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : 10005 00012 12345678901 45"
                    value={company.bankAccount || ''}
                    onChange={(e) => updateCompanyField({ bankAccount: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    Nom de la caisse principale
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    placeholder="Ex : Caisse Principale Douala"
                    value={company.cashName || 'Caisse principale'}
                    onChange={(e) => updateCompanyField({ cashName: e.target.value })}
                    className="w-full mt-1.5 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50 focus:bg-white"
                  />
                </div>

                <div className="md:col-span-2 xl:col-span-3 space-y-2 pt-1">
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Modes de paiement acceptés</label>
                  <div className="flex gap-2 flex-wrap">
                    {MODES_PAIEMENT_OPTIONS.map((m) => {
                      const isSelected = (company.paymentMethods || []).includes(m);
                      return (
                        <button
                          key={m}
                          type="button"
                          disabled={!isAdmin}
                          onClick={() => togglePaymentMethod(m)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                            isSelected
                              ? 'bg-violet-600 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {isSelected ? '✓ ' : '+ '} {m}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 7 : ORGANISATION & ANALYTIQUE ───────────────────────── */}
          {activeStep === 7 && (
            <div className="p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🏗️</span>
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    7. {STEPS_LIST[6].fullTitle}
                  </h3>
                </div>
                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                  Étape 7 / 10
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {/* Départements */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Départements internes</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      disabled={!isAdmin}
                      placeholder="Ex : Marketing"
                      value={newDept}
                      onChange={(e) => setNewDept(e.target.value)}
                      className="w-full p-2 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={addDepartment}
                      className="px-3 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold text-xs disabled:opacity-50"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    {(company.departments || []).map((d, i) => (
                      <span
                        key={i}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-violet-50 text-violet-800 border border-violet-200 inline-flex items-center gap-1"
                      >
                        <span>{d}</span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => removeDepartment(i)}
                            className="text-violet-400 hover:text-rose-600"
                            aria-label={`Supprimer ${d}`}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Agences */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-700 uppercase">Agences & sites</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      disabled={!isAdmin}
                      placeholder="Ex : Agence Yaoundé"
                      value={newBranch}
                      onChange={(e) => setNewBranch(e.target.value)}
                      className="w-full p-2 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={addBranch}
                      className="px-3 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold text-xs disabled:opacity-50"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    {(company.branches || []).map((b, i) => (
                      <span
                        key={i}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 inline-flex items-center gap-1"
                      >
                        <span>{b}</span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => removeBranch(i)}
                            className="text-indigo-400 hover:text-rose-600"
                            aria-label={`Supprimer ${b}`}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Centres de coûts */}
                <div className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-700 uppercase">
                    Centres de coûts analytiques
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      disabled={!isAdmin}
                      placeholder="Ex : Centre Prod-01"
                      value={newCostCenter}
                      onChange={(e) => setNewCostCenter(e.target.value)}
                      className="w-full p-2 rounded-xl border border-slate-200 text-xs font-bold"
                    />
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={addCostCenter}
                      className="px-3 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold text-xs disabled:opacity-50"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    {(company.costCenters || []).map((c, i) => (
                      <span
                        key={i}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 inline-flex items-center gap-1"
                      >
                        <span>{c}</span>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => removeCostCenter(i)}
                            className="text-emerald-500 hover:text-rose-600"
                            aria-label={`Supprimer ${c}`}
                          >
                            ×
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 8 : UTILISATEURS & HABILITATIONS RBAC ───────────────── */}
          {activeStep === 8 && (
            <div className="p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">👥</span>
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    8. {STEPS_LIST[7].fullTitle}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                    Étape 8 / 10
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setShowInviteModal(true)}
                      className="px-3.5 py-1.5 rounded-xl bg-violet-600 text-white font-bold text-xs hover:bg-violet-700 transition-colors flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" /> Inviter un collègue
                    </button>
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="uppercase font-bold text-[10px] text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">Nom &amp; Prénom</th>
                      <th className="p-2.5">Email professionnel</th>
                      <th className="p-2.5">Rôle attribué</th>
                      <th className="p-2.5 text-right">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {users.map((usr) => (
                      <tr key={usr.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-bold text-slate-900">{usr.name}</td>
                        <td className="p-2.5 font-mono text-slate-700">{usr.email}</td>
                        <td className="p-2.5 font-bold text-violet-700">{usr.role}</td>
                        <td className="p-2.5 text-right">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                            Compte actif
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── ÉTAPE 9 : ACTIVATION DES MODULES MÉTIER ───────────────────── */}
          {activeStep === 9 && (
            <div className="p-6 bg-white rounded-3xl border border-violet-100 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🧩</span>
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-wider">
                    9. {STEPS_LIST[8].fullTitle}
                  </h3>
                </div>
                <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-violet-100 text-violet-800">
                  Étape 9 / 10
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {MODULES_LISTE.map((m) => {
                  const isActive = (company.enabledModules || []).includes(m.id);
                  return (
                    <button
                      type="button"
                      key={m.id}
                      disabled={!isAdmin}
                      onClick={() => toggleModule(m.id)}
                      className={`text-left p-3.5 rounded-2xl border transition-all ${
                        isActive
                          ? 'bg-violet-50/70 border-violet-300 ring-2 ring-violet-400'
                          : 'bg-slate-50/60 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-lg">{m.icon}</span>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                            isActive ? 'bg-violet-600 text-white' : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {isActive ? 'ACTIVÉ' : 'DÉSACTIVÉ'}
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-slate-900 mt-2">{m.label}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{m.description}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── ÉTAPE 10 : SYNTHÈSE & VALIDATION GLOBALE ──────────────────── */}
          {activeStep === 10 && (
            <div className="p-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl shadow-xl space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-3 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">🎯</span>
                  <h3 className="text-sm font-extrabold text-white uppercase tracking-wider">
                    10. {STEPS_LIST[9].fullTitle}
                  </h3>
                </div>
                <span
                  className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                    incompleteSteps.length === 0
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                      : 'bg-amber-500/20 text-amber-200 border-amber-400/30'
                  }`}
                >
                  {completedStepsCount}/10 étapes complètes ({completionPct} %)
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-slate-300 font-bold uppercase text-[10px]">Identité légale</div>
                  <div className="font-extrabold text-white">{company.legalName || company.name}</div>
                  <div className="text-[11px] text-violet-200 font-mono">
                    RCCM : {company.rccm || 'Non renseigné'}
                  </div>
                  <div className="text-[11px] text-slate-300 font-mono">
                    NIU : {company.nif || 'Non renseigné'}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-slate-300 font-bold uppercase text-[10px]">Conformité fiscale &amp; exercice</div>
                  <div className="font-extrabold text-emerald-300">
                    {company.taxRegime || 'Réel Normal'} — TVA {company.vatRate ?? 19.25} %
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Devise : {company.currency || 'XAF'} · Clôture : {fiscalEndFormatted}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    CNPS : {company.acsStatus?.cnpsEmployerNumber || 'Non renseigné'}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1">
                  <div className="text-slate-300 font-bold uppercase text-[10px]">Modules &amp; Utilisateurs</div>
                  <div className="font-extrabold text-indigo-200">
                    {(company.enabledModules || []).length} modules activés
                  </div>
                  <div className="text-[11px] text-slate-300">{users.length} utilisateur(s) RBAC</div>
                  <div className="text-[11px] text-slate-300">
                    Banque : {company.bankName || 'Non renseignée'}
                  </div>
                </div>
              </div>

              {incompleteSteps.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-between flex-wrap gap-2 text-xs">
                  <span className="text-amber-100 font-bold">
                    Champs recommandés encore incomplets sur {incompleteSteps.length} étape(s) :
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {incompleteSteps.map((s) => (
                      <button
                        key={s.num}
                        type="button"
                        onClick={() => setActiveStep(s.num)}
                        className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-[11px]"
                      >
                        {s.num}. {s.shortTitle}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </form>
      )}

      {/* ── BARRE D'ACTIONS FIXE EN BAS (Précédent / Enregistrer cette étape / Enregistrer et continuer) ── */}
      <div className="sticky bottom-3 z-20 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200 shadow-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          {viewMode === 'stepped' ? (
            <>
              <button
                type="button"
                disabled={activeStep <= 1}
                onClick={() => setActiveStep((prev) => Math.max(1, prev - 1))}
                className="px-3.5 py-2 bg-slate-100 text-slate-800 font-bold text-xs rounded-xl hover:bg-slate-200 disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Précédent</span>
              </button>
              <span className="text-xs font-extrabold text-slate-700 px-2">
                Étape {activeStep} / 10 — <span className="font-semibold text-slate-500">{currentStepDef.shortTitle}</span>
              </span>
            </>
          ) : (
            <span className="text-xs font-bold text-slate-700">
              Vue synthétique · <strong>{completedStepsCount}/10</strong> étapes complètes
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap ml-auto">
          {viewMode === 'stepped' && activeStep < 10 ? (
            <>
              <button
                type="button"
                disabled={!isAdmin || !nameIsValid || saving}
                onClick={() => persistCompany({ advanceNext: false })}
                className="px-4 py-2 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-extrabold text-xs inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Enregistrer cette étape</span>
              </button>
              <button
                type="button"
                disabled={!isAdmin || !nameIsValid || saving}
                onClick={() => persistCompany({ advanceNext: true })}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-sm inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                <span>Enregistrer et continuer</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setActiveStep((prev) => Math.min(10, prev + 1))}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs inline-flex items-center gap-1"
                title="Passer à l'étape suivante sans enregistrer tout de suite"
              >
                <span>Suivant</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={!isAdmin || !nameIsValid || saving}
              onClick={() =>
                persistCompany({
                  label: 'Configuration globale (10 étapes) enregistrée avec succès.',
                })
              }
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-md inline-flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>
                {isAdmin ? 'Enregistrer la configuration globale (10 étapes)' : 'Réservé aux Administrateurs'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* ── MODALE DE CONFIRMATION DES ACTIONS SENSIBLES (Exercice / Pays / Devise) ── */}
      {confirmSensitiveModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4 border border-slate-200 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900">
                  {confirmSensitiveModal.type === 'exercice'
                    ? company.isExerciceClosed
                      ? "Rouvrir l'exercice comptable ?"
                      : "Clôturer l'exercice comptable ?"
                    : confirmSensitiveModal.type === 'country'
                      ? `Changer le pays OHADA vers ${confirmSensitiveModal.nextCountry} ?`
                      : 'Déverrouiller la devise principale ?'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {confirmSensitiveModal.type === 'exercice'
                    ? company.isExerciceClosed
                      ? 'La réouverture autorisera à nouveau la saisie et la modification d’écritures sur cet exercice. Action tracée dans la piste d’audit.'
                      : `La clôture au ${fiscalEndFormatted} verrouille les écritures comptables conformément aux règles SYSCOHADA. Vérifiez votre balance avant de confirmer.`
                    : confirmSensitiveModal.type === 'country'
                      ? `Le changement vers ${confirmSensitiveModal.nextCountry} va proposer la devise ${confirmSensitiveModal.nextCurrency} et le taux de TVA ${confirmSensitiveModal.nextVat} %. Confirmez-vous cette mise à jour ?`
                      : 'Des écritures comptables ou bulletins existent déjà dans votre dossier. Modifier la devise n’effectue pas de conversion automatique des montants historiques.'}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSensitiveModal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold"
              >
                Annuler
              </button>
              {confirmSensitiveModal.type === 'exercice' && (
                <button
                  type="button"
                  disabled={togglingExercice}
                  onClick={executeToggleExercice}
                  className={`px-4 py-2 rounded-xl text-white text-xs font-extrabold inline-flex items-center gap-1.5 ${
                    company.isExerciceClosed
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {togglingExercice && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{company.isExerciceClosed ? "Confirmer la réouverture" : "Confirmer la clôture"}</span>
                </button>
              )}
              {confirmSensitiveModal.type === 'country' && (
                <button
                  type="button"
                  onClick={() => {
                    updateCompanyField({
                      country: confirmSensitiveModal.nextCountry,
                      ...(currencyLocked ? {} : { currency: confirmSensitiveModal.nextCurrency }),
                      vatRate: confirmSensitiveModal.nextVat,
                    });
                    setConfirmSensitiveModal(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-extrabold"
                >
                  Confirmer le changement
                </button>
              )}
              {confirmSensitiveModal.type === 'unlock-currency' && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrencyUnlocked(true);
                    setConfirmSensitiveModal(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold"
                >
                  Déverrouiller quand même
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── MODALE D'INVITATION COLLABORATEUR ─────────────────────────────── */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4 border border-violet-100 shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="flex justify-between items-center border-b pb-3">
              <h3 className="text-sm font-extrabold text-slate-900">Inviter un Collaborateur</h3>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="text-xs text-slate-500 hover:text-slate-800 font-bold"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleInvite} className="space-y-4">
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Email professionnel</label>
                <input
                  type="email"
                  placeholder="Ex : collaborateur@melaro-group.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-slate-200 text-xs font-mono font-bold"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-700 uppercase">Rôle accordé</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="w-full mt-1 p-2.5 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                >
                  <option value="ADMIN">ADMIN (Accès total)</option>
                  <option value="COMPTABLE">COMPTABLE (Saisie &amp; clôture)</option>
                  <option value="GESTIONNAIRE">GESTIONNAIRE (Commercial, RH &amp; Banque)</option>
                  <option value="LECTEUR">LECTEUR (Auditeur seul)</option>
                </select>
              </div>

              {modalErrorMessage && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3 font-bold flex items-center justify-between">
                  <span>{modalErrorMessage}</span>
                  <button type="button" onClick={() => setModalErrorMessage(null)} className="text-rose-500">
                    ✕
                  </button>
                </div>
              )}

              {inviteSentMessage && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl p-3 font-bold">
                  ✓ {inviteSentMessage}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowInviteModal(false);
                    setModalErrorMessage(null);
                    setInviteSentMessage(null);
                  }}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl text-xs font-bold hover:bg-slate-200"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isInviting}
                  className="px-5 py-2 bg-violet-600 text-white rounded-xl text-xs font-bold hover:bg-violet-700 shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isInviting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Traitement...</span>
                    </>
                  ) : (
                    <span>Envoyer l&apos;invitation</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminModule;
