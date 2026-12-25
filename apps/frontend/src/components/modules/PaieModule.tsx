import React, { useEffect, useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Settings2,
  FileCheck,
  Info,
  Trash2,
  FileText,
  Printer,
  Download,
  Eye,
  CheckCircle2,
  Pencil,
  Loader2,
  Search,
  Calendar,
  FileSpreadsheet,
  CreditCard,
  AlertTriangle,
  Briefcase,
  Building2,
  RotateCcw,
  CheckSquare,
  HelpCircle,
  Award,
  FileBadge,
  ShieldCheck,
  ExternalLink,
  Receipt,
  ClipboardCheck,
} from 'lucide-react';
import {
  Employee,
  CreateEmployeeDto,
  BulletinPaie,
  CreateBulletinDto,
  Company,
  PayrollTaxBracket,
  PayrollContribution,
  PAYROLL_TEMPLATES,
} from '@financepro/shared';
import { api, ApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { PayslipSheet } from '../PayslipSheet';
import { EmployeeFormModal } from '../EmployeeFormModal';
import { GenerateBulletinModal } from '../GenerateBulletinModal';
import { RhDocumentsModal, RhDocumentType } from '../RhDocumentsModal';

export type PaieTabId =
  | 'bulletins'
  | 'employes'
  | 'conges'
  | 'contrats'
  | 'declarations'
  | 'parametres';

interface PaieModuleProps {
  initialTab?: PaieTabId | string;
  activeYear?: string;
}

const MONTHS_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const DEFAULT_DEMO_EMPLOYEES: Employee[] = [
  {
    id: 'emp-1',
    companyId: 'comp-1',
    matricule: '0001',
    civilite: 'Mlle',
    nom: 'DIOP Aïcha',
    poste: 'Attachée de direction',
    dateEmbauche: '2024-03-01',
    salaireBase: 284548,
    numeroCNSS: '35310033850',
    typeContrat: 'CDI',
    niveau: '8',
    coefficient: '3',
    indice: '0',
    categorie: '8',
    departement: 'Direction',
    qualification: 'Cadre',
    horaire: 30,
    horaireUnite: 'jours',
    conventionCollective: 'CCN CONVENTION COLLECTIVE DU COMMERCE',
    modePaiement: 'Virement',
    congesAcquis: 24,
    congesPris: 6,
    reposCompAcquis: 0,
    reposCompPris: 0,
    statut: 'ACTIF',
    createdBy: 'usr-admin',
    createdAt: '2024-03-01',
    updatedAt: '2026-01-01',
  },
];

const DEFAULT_DEMO_BULLETINS: BulletinPaie[] = [
  {
    id: 'demo-b-1',
    companyId: 'comp-1',
    employeeId: 'emp-1',
    employeeName: 'DIOP Aïcha',
    periodYear: 2026,
    periodMonth: 12,
    salaireBase: 284548,
    primesImposables: 168990,
    primesNonImposables: 32000,
    brut: 485548,
    detailCotisationsSalariales: [
      { label: 'Retenue CNPS-Salarial', montant: 17845, base: 424873, rate: 4.2 },
    ],
    totalCotisationsSalariales: 17845,
    detailCotisationsPatronales: [
      { label: 'Retenue CNPS-Patronale', montant: 17845, base: 424873, rate: 4.2 },
      { label: 'Accident de Travail', montant: 10622, base: 424873, rate: 2.5 },
    ],
    totalCotisationsPatronales: 28467,
    salaireImposable: 457613,
    irpp: 28507,
    net: 420000,
    details: {
      datePaiement: '2026-12-31',
      modePaiement: 'Virement',
      commentaire: '',
      reposCompAcquis: 0,
      reposCompReste: 0,
      reposCompPris: 0,
      congesAcquis: 24,
      congesReste: 18,
      congesPris: 6,
      nombreJours: 30,
      heuresTravaillees: 30,
      heuresSup: 0,
      avantagesEnNature: 0,
      primeAnciennete: 26105,
      primeAncienneteBase: 261050,
      primeAncienneteTaux: 10,
      heuresSupplementairesForfait: 34112,
      indemniteRepresentation: 23518,
      indemniteTransport: 32000,
      indemniteLogement: 57559,
      primeRisque: 27706,
      taxeDeveloppementLocal: 1720,
      redevanceAudioVisuelle: 6240,
      cacIrpp: 2850,
      creditFoncierSalarial: 4576,
      avanceSalaire: 0,
      indemniteCompensatricePreavis: 0,
      acompteSalaire: 0,
      gainLines: [
        { code: '5', label: 'Salaire Mensuel', nombre: 30, base: 9485.3, gain: 284548 },
        { code: '15', label: "Prime d'Ancienneté", base: 261050, taux: 10, gain: 26105 },
        { code: '42', label: 'Forfait Heures Supplémentaires', gain: 34112 },
        { code: '80', label: 'Indemnité de représentation', gain: 23518 },
        { code: '115', label: 'Indemnité de transport', gain: 32000 },
        { code: '140', label: 'Indemnité de logement', gain: 57559 },
        { code: '145', label: 'Prime Risque', gain: 27706 },
      ],
      cotisationLines: [
        { code: '500', label: 'Taxe Développement Local', retenueSalariale: 1720, retenuePatronaleMoins: 0 },
        { code: '505', label: 'Redevance Audio Visuelle', retenueSalariale: 6240, retenuePatronaleMoins: 0 },
        { code: '520', label: 'Retenue CNPS-Salarial', base: 424873, tauxSalarial: 4.2, retenueSalariale: 17845, tauxPatronal: 0, retenuePatronaleMoins: 0 },
        { code: '525', label: 'IRPP', retenueSalariale: 28507, retenuePatronaleMoins: 0 },
        { code: '530', label: 'CAC/IRPP', base: 28507, tauxSalarial: 10, retenueSalariale: 2850, tauxPatronal: 0, retenuePatronaleMoins: 0 },
        { code: '535', label: 'Crédit Foncier Salarial', base: 457613, tauxSalarial: 1, retenueSalariale: 4576, tauxPatronal: 0, retenuePatronaleMoins: 0 },
        { code: '540', label: 'Retenue CNPS-Patronale', base: 424873, tauxSalarial: 0, retenueSalariale: 0, tauxPatronal: 4.2, retenuePatronaleMoins: 17845 },
        { code: '555', label: 'Accident de Travail', base: 424873, tauxSalarial: 0, retenueSalariale: 0, tauxPatronal: 2.5, retenuePatronaleMoins: 10622 },
      ],
      netLines: [
        { code: '1010', label: 'Avance sur Salaire', montant: 0 },
        { code: '1014', label: 'Indemnité Compensatrice/préavis', montant: 0 },
        { code: '1015', label: 'Acompte sur Salaire', montant: 0 },
      ],
    },
    status: 'VALIDE',
    createdBy: 'usr-admin',
    createdAt: '2026-12-23',
  },
];

function normalizeEmployeeName(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '—';
  // Garde intact un sigle court/alphanumérique, sinon harmonise NOM Prénom(s)
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return trimmed;
  const [first, ...rest] = parts;
  const formattedFirst = first.toUpperCase();
  const formattedRest = rest
    .map((p) => (p.length > 0 ? p[0].toUpperCase() + p.slice(1).toLowerCase() : p))
    .join(' ');
  return `${formattedFirst} ${formattedRest}`;
}

function getOtherDeductionsBreakdown(b: BulletinPaie) {
  const d = b.details || {};
  const tdl = Number(d.taxeDeveloppementLocal) || 0;
  const rav = Number(d.redevanceAudioVisuelle) || 0;
  const cac = Number(d.cacIrpp) || 0;
  const cf = Number(d.creditFoncierSalarial) || 0;
  const avance = Number(d.avanceSalaire) || 0;
  const preavis = Number(d.indemniteCompensatricePreavis) || 0;
  const acompte = Number(d.acompteSalaire) || 0;

  const knownSum = tdl + rav + cac + cf + avance + preavis + acompte;
  const residual = Math.round(
    (Number(b.brut) - Number(b.totalCotisationsSalariales) - Number(b.irpp) - Number(b.net)) * 100,
  ) / 100;
  const total = Math.max(knownSum, residual > 0 ? residual : 0);
  const unexplained = Math.max(0, Math.round((total - knownSum) * 100) / 100);

  const items: Array<{ label: string; amount: number }> = [];
  if (tdl > 0) items.push({ label: '500 · Taxe Dév. Local (TDL)', amount: tdl });
  if (rav > 0) items.push({ label: '505 · Redevance Audio Visuelle', amount: rav });
  if (cac > 0) items.push({ label: '530 · CAC / IRPP', amount: cac });
  if (cf > 0) items.push({ label: '535 · Crédit Foncier Salarial', amount: cf });
  if (avance > 0) items.push({ label: '1010 · Avance sur Salaire', amount: avance });
  if (preavis > 0) items.push({ label: '1014 · Ind. Comp./préavis', amount: preavis });
  if (acompte > 0) items.push({ label: '1015 · Acompte sur Salaire', amount: acompte });
  if (unexplained > 0) items.push({ label: 'Autres retenues / arrondi', amount: unexplained });

  return { total, items, tdl, rav, cac, cf, avance, preavis, acompte };
}

function computeAncienneteText(dateEmbauche?: string): string {
  if (!dateEmbauche) return '—';
  const start = new Date(dateEmbauche);
  if (Number.isNaN(start.getTime())) return '—';
  const now = new Date();
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (months < 0) months = 0;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return `${y} an(s) ${m} mois`;
}

export const PaieModule: React.FC<PaieModuleProps> = ({ initialTab, activeYear }) => {
  const { company, refreshCompany } = useAuth();
  const validTabs: PaieTabId[] = ['bulletins', 'employes', 'conges', 'contrats', 'declarations', 'parametres'];
  const resolvedInitialTab: PaieTabId =
    initialTab && validTabs.includes(initialTab as PaieTabId) ? (initialTab as PaieTabId) : 'bulletins';

  const [tab, setTab] = useState<PaieTabId>(resolvedInitialTab);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [bulletins, setBulletins] = useState<BulletinPaie[]>([]);
  const [isUsingDemoData, setIsUsingDemoData] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sélecteur global de période (ex: "2026-12" ou "ALL")
  const now = new Date();
  const defaultYear = Number(activeYear) || now.getFullYear();
  const [selectedPeriod, setSelectedPeriod] = useState<string>('ALL');

  // Filtres, tri, sélection groupée & infobulle détail
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'BROUILLON' | 'VALIDE' | 'PAYE'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'period_desc' | 'name_asc' | 'brut_desc' | 'net_desc'>('period_desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [breakdownBulletinId, setBreakdownBulletinId] = useState<string | null>(null);
  const [highlightedBulletinId, setHighlightedBulletinId] = useState<string | null>(null);

  // Modales
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [showBulletinModal, setShowBulletinModal] = useState(false);
  const [bulletinDefaultEmpId, setBulletinDefaultEmpId] = useState<string | undefined>(undefined);
  const [showPayslipDocModal, setShowPayslipDocModal] = useState(false);
  const [selectedBulletinForDoc, setSelectedBulletinForDoc] = useState<BulletinPaie | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [printBatchBulletins, setPrintBatchBulletins] = useState<BulletinPaie[] | null>(null);
  const [rhDocEmployee, setRhDocEmployee] = useState<Employee | null>(null);
  const [rhDocInitialType, setRhDocInitialType] = useState<RhDocumentType>('certificat-travail');

  // Paramètres de paie
  const [smig, setSmig] = useState(String(company?.payrollSmig ?? ''));
  const [taxBrackets, setTaxBrackets] = useState<PayrollTaxBracket[]>(company?.payrollTaxBrackets ?? []);
  const [employeeContribs, setEmployeeContribs] = useState<PayrollContribution[]>(
    company?.payrollEmployeeContributions ?? [],
  );
  const [employerContribs, setEmployerContribs] = useState<PayrollContribution[]>(
    company?.payrollEmployerContributions ?? [],
  );
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const cur = company?.currency || 'XAF';

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3800);
  };

  useEffect(() => {
    if (initialTab && validTabs.includes(initialTab as PaieTabId)) {
      setTab(initialTab as PaieTabId);
    }
  }, [initialTab]);

  const loadAll = () => {
    Promise.all([api.getEmployees().catch(() => []), api.getBulletins().catch(() => [])]).then(
      ([empData, bulData]) => {
        const hasRealEmp = Array.isArray(empData) && empData.length > 0;
        const hasRealBul = Array.isArray(bulData) && bulData.length > 0;
        setEmployees(hasRealEmp ? empData : DEFAULT_DEMO_EMPLOYEES);
        setBulletins(hasRealBul ? bulData : DEFAULT_DEMO_BULLETINS);
        setIsUsingDemoData(!hasRealBul);
      },
    );
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    setSmig(String(company?.payrollSmig ?? ''));
    setTaxBrackets(company?.payrollTaxBrackets ?? []);
    setEmployeeContribs(company?.payrollEmployeeContributions ?? []);
    setEmployerContribs(company?.payrollEmployerContributions ?? []);
  }, [company]);

  // Format monétaire uniforme (ex. "500 000 XAF") aligné sur l'en-tête
  const fmtMoney = (val: number) =>
    `${Math.round(val || 0)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${cur}`;

  const employeeMap = useMemo(() => {
    const m = new Map<string, Employee>();
    for (const e of employees) m.set(e.id, e);
    return m;
  }, [employees]);

  // Liste des périodes disponibles (tous les mois de l'exercice + mois ayant des bulletins)
  const periodOptions = useMemo(() => {
    const keys = new Set<string>();
    for (let m = 12; m >= 1; m--) {
      keys.add(`${defaultYear}-${String(m).padStart(2, '0')}`);
    }
    for (const b of bulletins) {
      keys.add(`${b.periodYear}-${String(b.periodMonth).padStart(2, '0')}`);
    }
    return Array.from(keys)
      .sort((a, b) => b.localeCompare(a))
      .map((k) => {
        const [y, m] = k.split('-').map(Number);
        return { key: k, year: y, month: m, label: `${MONTHS_FR[m - 1]} ${y}` };
      });
  }, [defaultYear, bulletins]);

  const activePeriodMeta = useMemo(() => {
    if (selectedPeriod === 'ALL') return null;
    const [y, m] = selectedPeriod.split('-').map(Number);
    return { year: y, month: m, label: `${MONTHS_FR[m - 1]} ${y}` };
  }, [selectedPeriod]);

  // Bulletins filtrés par période (pour KPIs, statut clôture et Déclarations)
  const periodBulletins = useMemo(() => {
    if (!activePeriodMeta) return bulletins;
    return bulletins.filter(
      (b) => b.periodYear === activePeriodMeta.year && b.periodMonth === activePeriodMeta.month,
    );
  }, [bulletins, activePeriodMeta]);

  // Bulletins filtrés + recherchés + triés pour le tableau
  const filteredBulletins = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = periodBulletins.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (!q) return true;
      const emp = employeeMap.get(b.employeeId);
      const hay = [
        b.employeeName,
        emp?.matricule || '',
        emp?.poste || '',
        emp?.departement || '',
        MONTHS_FR[b.periodMonth - 1],
        String(b.periodYear),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    list = [...list].sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return a.employeeName.localeCompare(b.employeeName, 'fr');
        case 'brut_desc':
          return Number(b.brut) - Number(a.brut);
        case 'net_desc':
          return Number(b.net) - Number(a.net);
        case 'period_desc':
        default: {
          const pa = a.periodYear * 100 + a.periodMonth;
          const pb = b.periodYear * 100 + b.periodMonth;
          return pb !== pa ? pb - pa : a.employeeName.localeCompare(b.employeeName, 'fr');
        }
      }
    });
    return list;
  }, [periodBulletins, statusFilter, searchQuery, sortBy, employeeMap]);

  // KPIs de la période sélectionnée
  const periodStats = useMemo(() => {
    const brut = periodBulletins.reduce((s, b) => s + Number(b.brut || 0), 0);
    const net = periodBulletins.reduce((s, b) => s + Number(b.net || 0), 0);
    const sal = periodBulletins.reduce(
      (s, b) =>
        s +
        Number(b.totalCotisationsSalariales || 0) +
        Number(b.irpp || 0) +
        getOtherDeductionsBreakdown(b).total,
      0,
    );
    const pat = periodBulletins.reduce((s, b) => s + Number(b.totalCotisationsPatronales || 0), 0);
    const drafts = periodBulletins.filter((b) => b.status === 'BROUILLON').length;
    const validated = periodBulletins.filter((b) => b.status === 'VALIDE').length;
    const paid = periodBulletins.filter((b) => b.status === 'PAYE').length;
    return {
      brut,
      net,
      sal,
      pat,
      employerCost: brut + pat,
      drafts,
      validated,
      paid,
      total: periodBulletins.length,
    };
  }, [periodBulletins]);

  const settingsConfigured = !!(
    company?.payrollTaxBrackets?.length &&
    company?.payrollEmployeeContributions &&
    company?.payrollEmployerContributions
  );

  // ─── Actions Employé & Bulletin ───────────────────────────────────────────
  const openCreateEmployeeModal = () => {
    setEditingEmployee(null);
    setErrorMessage(null);
    setShowEmployeeModal(true);
  };

  const openEditEmployeeModal = (emp: Employee) => {
    if (emp.id.startsWith('emp-')) {
      showToast('Créez d’abord un vrai salarié pour enregistrer ses modifications en base.');
      return;
    }
    setEditingEmployee(emp);
    setErrorMessage(null);
    setShowEmployeeModal(true);
  };

  const handleSaveEmployee = async (payload: CreateEmployeeDto, editingId: string | null) => {
    if (editingId) {
      await api.updateEmployee(editingId, payload);
      showToast('Fiche salarié mise à jour.');
    } else {
      await api.createEmployee(payload);
      showToast('Salarié enregistré dans le registre.');
    }
    loadAll();
  };

  const handleCreateBulletin = async (dto: CreateBulletinDto) => {
    const created = await api.createBulletin(dto);
    loadAll();
    setHighlightedBulletinId(created.id);
    setTimeout(() => setHighlightedBulletinId(null), 5000);
    setSelectedBulletinForDoc(created);
    setShowPayslipDocModal(true);
    showToast(`Bulletin de ${created.employeeName} généré avec succès.`);
  };

  const handleValider = async (id: string) => {
    try {
      await api.validerBulletin(id);
      loadAll();
      showToast('Bulletin validé et comptabilisé en journal des salaires.');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Erreur lors de la validation');
    }
  };

  const handlePayer = async (b: BulletinPaie) => {
    try {
      const method = b.paymentMethod || b.details?.modePaiement || 'Virement';
      await api.payerBulletin(b.id, method);
      loadAll();
      showToast(`Bulletin de ${b.employeeName} marqué comme payé (${method}).`);
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Erreur lors du marquage en payé');
    }
  };

  const handleAdjustDraft = async (b: BulletinPaie) => {
    if (b.id.startsWith('demo-')) return;
    if (b.status !== 'BROUILLON') {
      showToast('Ce bulletin est déjà validé. Créez un bulletin sur la période suivante ou passez une OD.');
      return;
    }
    try {
      await api.deleteBulletin(b.id);
      loadAll();
      setBulletinDefaultEmpId(b.employeeId);
      setSelectedPeriod(`${b.periodYear}-${String(b.periodMonth).padStart(2, '0')}`);
      setShowBulletinModal(true);
      showToast('Brouillon réinitialisé — ajustez et régénérez le bulletin.');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Impossible de réinitialiser ce brouillon.');
    }
  };

  const handleDownloadBulletinPdf = async (bulletin: BulletinPaie) => {
    if (bulletin.id.startsWith('demo-')) {
      showToast('Aperçu exemple : utilisez « Imprimer » ou générez un bulletin réel pour le PDF serveur.');
      window.print();
      return;
    }
    setDownloadingPdf(true);
    try {
      const safeName = (bulletin.employeeName || 'salarie')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_');
      const filename = `bulletin-paie-${safeName}-${bulletin.periodYear}-${String(bulletin.periodMonth).padStart(2, '0')}.pdf`;
      await api.downloadBulletinPdf(bulletin.id, filename);
      showToast('Bulletin de paie PDF téléchargé.');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Erreur lors du téléchargement du PDF');
    } finally {
      setDownloadingPdf(false);
    }
  };

  // ─── Actions groupées ─────────────────────────────────────────────────────
  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const allSelectableIds = filteredBulletins.filter((b) => !b.id.startsWith('demo-')).map((b) => b.id);
  const allChecked = allSelectableIds.length > 0 && allSelectableIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allChecked) setSelectedIds([]);
    else setSelectedIds(allSelectableIds);
  };

  const handleBulkValidate = async () => {
    const targets = filteredBulletins.filter((b) => selectedIds.includes(b.id) && b.status === 'BROUILLON');
    if (targets.length === 0) {
      showToast('Aucun brouillon dans votre sélection.');
      return;
    }
    setBulkBusy(true);
    try {
      let ok = 0;
      for (const b of targets) {
        await api.validerBulletin(b.id);
        ok++;
      }
      loadAll();
      setSelectedIds([]);
      showToast(`${ok} bulletin(s) validé(s) et comptabilisé(s).`);
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Erreur lors de la validation groupée.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkPay = async () => {
    const targets = filteredBulletins.filter((b) => selectedIds.includes(b.id) && b.status === 'VALIDE');
    if (targets.length === 0) {
      showToast('Aucun bulletin validé (en attente de paiement) dans votre sélection.');
      return;
    }
    setBulkBusy(true);
    try {
      let ok = 0;
      for (const b of targets) {
        await api.payerBulletin(b.id, b.paymentMethod || b.details?.modePaiement || 'Virement');
        ok++;
      }
      loadAll();
      setSelectedIds([]);
      showToast(`${ok} bulletin(s) marqué(s) comme payé(s).`);
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Erreur lors du paiement groupé.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleBulkDownloadPdfs = async () => {
    const targets = filteredBulletins.filter((b) => selectedIds.includes(b.id) && !b.id.startsWith('demo-'));
    if (targets.length === 0) return;
    setBulkBusy(true);
    try {
      for (const b of targets) {
        await handleDownloadBulletinPdf(b);
      }
      showToast(`${targets.length} PDF téléchargé(s).`);
    } finally {
      setBulkBusy(false);
    }
  };

  // ─── Export CSV Excel (Bulletins & DIPE/CNPS) ────────────────────────────
  const downloadCsv = (filename: string, headers: string[], rows: Array<Array<string | number>>) => {
    const escapeCell = (v: string | number) => {
      const s = String(v ?? '');
      return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCell).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBulletinsCsv = () => {
    const headers = [
      'Matricule',
      'Salarié',
      'Poste',
      'Département',
      'Période',
      `Brut (${cur})`,
      `Cotisations sal. (${cur})`,
      `IRPP (${cur})`,
      `Autres retenues (${cur})`,
      `Net à payer (${cur})`,
      `Cotisations pat. (${cur})`,
      `Coût employeur (${cur})`,
      'Statut',
    ];
    const rows = filteredBulletins.map((b) => {
      const emp = employeeMap.get(b.employeeId);
      const other = getOtherDeductionsBreakdown(b).total;
      return [
        emp?.matricule || '',
        normalizeEmployeeName(b.employeeName),
        emp?.poste || '',
        emp?.departement || '',
        `${MONTHS_FR[b.periodMonth - 1]} ${b.periodYear}`,
        Math.round(Number(b.brut)),
        Math.round(Number(b.totalCotisationsSalariales)),
        Math.round(Number(b.irpp)),
        Math.round(other),
        Math.round(Number(b.net)),
        Math.round(Number(b.totalCotisationsPatronales)),
        Math.round(Number(b.brut) + Number(b.totalCotisationsPatronales)),
        b.status === 'PAYE' ? 'Payé' : b.status === 'VALIDE' ? 'Validé' : 'Brouillon',
      ];
    });
    const suffix = activePeriodMeta ? `${activePeriodMeta.year}-${String(activePeriodMeta.month).padStart(2, '0')}` : String(defaultYear);
    downloadCsv(`paie-bulletins-${suffix}.csv`, headers, rows);
    showToast('Export Excel/CSV téléchargé.');
  };

  const handleExportDipeCsv = () => {
    const headers = [
      'Matricule',
      'N° CNPS',
      'Salarié',
      'Période',
      `Brut (${cur})`,
      `Imposable (${cur})`,
      `CNPS Salarial (${cur})`,
      `CNPS Patronal (${cur})`,
      `Total CNPS (${cur})`,
      `IRPP (${cur})`,
      `CAC/IRPP (${cur})`,
      `TDL (${cur})`,
      `RAV (${cur})`,
      `Crédit Foncier Sal. 1% (${cur})`,
      `CFC Patronal 1.5% (${cur})`,
      `FNE Patronal 1% (${cur})`,
      `Total Impôts + CFC/FNE (${cur})`,
    ];
    const rows = periodBulletins.map((b) => {
      const emp = employeeMap.get(b.employeeId);
      const br = getOtherDeductionsBreakdown(b);
      const brut = Number(b.brut || 0);
      const cfcPat = Math.round(brut * 0.015);
      const fnePat = Math.round(brut * 0.01);
      const totalCnps = Number(b.totalCotisationsSalariales) + Number(b.totalCotisationsPatronales);
      const totalImpots = Number(b.irpp) + br.cac + br.tdl + br.rav + br.cf + cfcPat + fnePat;
      return [
        emp?.matricule || '',
        emp?.numeroCNSS || '',
        normalizeEmployeeName(b.employeeName),
        `${MONTHS_FR[b.periodMonth - 1]} ${b.periodYear}`,
        Math.round(brut),
        Math.round(Number(b.salaireImposable)),
        Math.round(Number(b.totalCotisationsSalariales)),
        Math.round(Number(b.totalCotisationsPatronales)),
        Math.round(totalCnps),
        Math.round(Number(b.irpp)),
        Math.round(br.cac),
        Math.round(br.tdl),
        Math.round(br.rav),
        Math.round(br.cf),
        cfcPat,
        fnePat,
        Math.round(totalImpots),
      ];
    });
    const suffix = activePeriodMeta ? `${activePeriodMeta.year}-${String(activePeriodMeta.month).padStart(2, '0')}` : String(defaultYear);
    downloadCsv(`declaration-dipe-irpp-cfc-fne-${suffix}.csv`, headers, rows);
    showToast('Export Déclaration fiscale DIPE / CFC / FNE téléchargé.');
  };

  const handleExportCnpsMonthlyCsv = () => {
    const headers = [
      'Matricule',
      'N° Assuré CNPS',
      'Nom & Prénom(s)',
      'Période',
      'Jours / Heures',
      `Salaire Brut (${cur})`,
      `Assiette CNPS (${cur})`,
      `Part Salariale (${cur})`,
      `Part Patronale + AT (${cur})`,
      `Total CNPS (${cur})`,
    ];
    const rows = periodBulletins.map((b) => {
      const emp = employeeMap.get(b.employeeId);
      const brut = Number(b.brut || 0);
      const assiette = Math.min(brut, 750000);
      const sal = Number(b.totalCotisationsSalariales || 0);
      const pat = Number(b.totalCotisationsPatronales || 0);
      return [
        emp?.matricule || '',
        emp?.numeroCNSS || '',
        normalizeEmployeeName(b.employeeName),
        `${MONTHS_FR[b.periodMonth - 1]} ${b.periodYear}`,
        Number(b.details?.nombreJours ?? emp?.horaire ?? 30),
        Math.round(brut),
        Math.round(assiette),
        Math.round(sal),
        Math.round(pat),
        Math.round(sal + pat),
      ];
    });
    const suffix = activePeriodMeta ? `${activePeriodMeta.year}-${String(activePeriodMeta.month).padStart(2, '0')}` : String(defaultYear);
    downloadCsv(`declaration-mensuelle-cnps-${suffix}.csv`, headers, rows);
    showToast('Export Déclaration mensuelle CNPS (télédéclaration) téléchargé.');
  };

  const handleDownloadPaymentProof = async () => {
    if (isUsingDemoData) {
      showToast('Générez au moins un bulletin réel pour éditer le justificatif officiel Art. 69(1).');
      return;
    }
    try {
      await api.downloadPaymentProofPdf(activePeriodMeta?.year, activePeriodMeta?.month);
      showToast('Justificatif de paiement des salaires (Art. 69(1)) téléchargé.');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Erreur lors du téléchargement du justificatif de paiement.');
    }
  };

  const handlePrintAllFiltered = () => {
    if (filteredBulletins.length === 0) return;
    setPrintBatchBulletins(filteredBulletins);
    setTimeout(() => {
      window.print();
      setPrintBatchBulletins(null);
    }, 150);
  };

  // ─── Paramètres de paie ───────────────────────────────────────────────────
  const applyTemplate = (key: string) => {
    const tpl = PAYROLL_TEMPLATES[key];
    if (!tpl) return;
    setSmig(String(tpl.smig));
    setTaxBrackets(tpl.taxBrackets);
    setEmployeeContribs(tpl.employeeContributions);
    setEmployerContribs(tpl.employerContributions);
    setSettingsSaved(false);
  };

  const handleSaveSettings = async () => {
    setErrorMessage(null);
    try {
      await api.updateCompany({
        payrollSmig: Number(smig) || undefined,
        payrollTaxBrackets: taxBrackets,
        payrollEmployeeContributions: employeeContribs,
        payrollEmployerContributions: employerContribs,
      });
      await refreshCompany();
      setSettingsSaved(true);
      showToast('Paramètres de paie enregistrés.');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Erreur lors de l'enregistrement des paramètres");
    }
  };

  // Agrégations Déclarations CNPS / IRPP / CFC-FNE
  const declTotals = useMemo(() => {
    return periodBulletins.reduce(
      (acc, b) => {
        const br = getOtherDeductionsBreakdown(b);
        const brut = Number(b.brut) || 0;
        const cfSal = br.cf > 0 ? br.cf : Math.round((Number(b.salaireImposable) || brut) * 0.01);
        acc.brut += brut;
        acc.cnpsSal += Number(b.totalCotisationsSalariales) || 0;
        acc.cnpsPat += Number(b.totalCotisationsPatronales) || 0;
        acc.irpp += Number(b.irpp) || 0;
        acc.cac += br.cac;
        acc.tdl += br.tdl;
        acc.rav += br.rav;
        acc.cfSal += cfSal;
        acc.cfPat += Math.round(brut * 0.015); // CFC patronal 1,5 %
        acc.fnePat += Math.round(brut * 0.01); // FNE patronal 1 %
        return acc;
      },
      { brut: 0, cnpsSal: 0, cnpsPat: 0, irpp: 0, cac: 0, tdl: 0, rav: 0, cfSal: 0, cfPat: 0, fnePat: 0 },
    );
  }, [periodBulletins]);

  // Échéance légale CNPS & DGI : au plus tard le 15 du mois suivant
  const declarationDeadline = useMemo(() => {
    const refYear = activePeriodMeta?.year || defaultYear;
    const refMonth = activePeriodMeta?.month || (now.getMonth() + 1);
    const dueYear = refMonth === 12 ? refYear + 1 : refYear;
    const dueMonth = refMonth === 12 ? 1 : refMonth + 1;
    const dueDate = new Date(dueYear, dueMonth - 1, 15, 23, 59, 59);
    const daysLeft = Math.ceil((dueDate.getTime() - Date.now()) / 86400000);
    return {
      dateLabel: `15 ${MONTHS_FR[dueMonth - 1]} ${dueYear}`,
      daysLeft,
      periodName: `${MONTHS_FR[refMonth - 1]} ${refYear}`,
    };
  }, [activePeriodMeta, defaultYear]);

  const openRhDocModal = (emp: Employee, type: RhDocumentType) => {
    setRhDocEmployee(emp);
    setRhDocInitialType(type);
  };

  const latestBulletinForRhEmployee = useMemo(() => {
    if (!rhDocEmployee) return null;
    const empBulletins = bulletins
      .filter((b) => b.employeeId === rhDocEmployee.id)
      .sort((a, b) => b.periodYear * 100 + b.periodMonth - (a.periodYear * 100 + a.periodMonth));
    return empBulletins[0] || null;
  }, [rhDocEmployee, bulletins]);

  const selectedEmployeeForDoc = selectedBulletinForDoc
    ? employees.find((e) => e.id === selectedBulletinForDoc.employeeId) || null
    : null;

  const periodStatusBadge = (() => {
    if (periodStats.total === 0) {
      return { text: 'Aucun bulletin sur la période', cls: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
    if (periodStats.drafts > 0) {
      return {
        text: `Ouvert · ${periodStats.drafts} brouillon(s) à valider`,
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    }
    if (periodStats.validated > 0) {
      return {
        text: `${periodStats.validated} validé(s) · Virement à effectuer`,
        cls: 'bg-blue-50 text-blue-800 border-blue-200',
      };
    }
    return {
      text: `Clôturé · ${periodStats.paid}/${periodStats.total} payé(s)`,
      cls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  })();

  const TABS: Array<{ id: PaieTabId; label: string; count?: number }> = [
    { id: 'bulletins', label: 'Bulletins', count: periodBulletins.length },
    { id: 'employes', label: 'Registre du personnel', count: employees.length },
    { id: 'conges', label: 'Congés & absences' },
    { id: 'contrats', label: 'Contrats RH' },
    { id: 'declarations', label: 'CNPS / IRPP' },
    { id: 'parametres', label: 'Paramètres de paie' },
  ];

  return (
    <div className="space-y-4">
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-white/10 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      {/* ─── BARRE COMPACTE DE PÉRIODE + ONGLETS (SANS DOUBLE TITRE « PAIE ») ─── */}
      <div className="bg-white rounded-2xl p-3.5 border border-[#EDE9FE] shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Onglets RH */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  tab === t.id
                    ? 'bg-[#6B4EFF] text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{t.label}</span>
                {t.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                      tab === t.id ? 'bg-white/20 text-white' : 'bg-white text-slate-700'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Sélecteur global de période + statut de clôture paie */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${periodStatusBadge.cls}`}>
              {periodStatusBadge.text}
            </span>
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#6B4EFF]" />
              <select
                value={selectedPeriod}
                onChange={(e) => {
                  setSelectedPeriod(e.target.value);
                  setSelectedIds([]);
                }}
                aria-label="Période de paie"
                className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="ALL">Toutes les périodes ({defaultYear})</option>
                {periodOptions.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Synthèse chiffrée de la période (1 ligne compacte) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 text-xs">
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-600">
              Masse salariale brute
            </span>
            <span className="font-mono font-extrabold text-sm text-slate-900 tabular-nums">
              {fmtMoney(periodStats.brut)}
            </span>
          </div>
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/70 px-3.5 py-2">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Total Net à payer
            </span>
            <span className="font-mono font-extrabold text-sm text-emerald-800 tabular-nums">
              {fmtMoney(periodStats.net)}
            </span>
          </div>
          <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 px-3.5 py-2">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-600">
              Retenues sal. / Charges pat.
            </span>
            <span className="font-mono font-bold text-xs text-slate-800 tabular-nums">
              {fmtMoney(periodStats.sal)} <span className="text-slate-400">/</span> {fmtMoney(periodStats.pat)}
            </span>
          </div>
          <div className="rounded-xl bg-violet-50/70 border border-violet-200/70 px-3.5 py-2">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[#1E1060]">
              Coût total employeur
            </span>
            <span className="font-mono font-extrabold text-sm text-[#1E1060] tabular-nums">
              {fmtMoney(periodStats.employerCost)}
            </span>
          </div>
        </div>
      </div>

      {!settingsConfigured && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-700" />
          <span>
            Configurez d&apos;abord vos taux de cotisations et tranches IRPP dans <strong>Paramètres de paie</strong> avant de générer un bulletin réel.
          </span>
        </div>
      )}

      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3 font-medium">
          {errorMessage}
        </div>
      )}

      {/* ══════════════════ ONGLET 1 : BULLETINS DE PAIE ══════════════════ */}
      {tab === 'bulletins' && (
        <div className="bg-white rounded-2xl border border-[#EDE9FE] shadow-sm overflow-hidden">
          {/* Barre d'actions & filtres */}
          <div className="px-4 py-3.5 border-b border-[#EDE9FE] space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-extrabold text-[#1E1060]">
                  Bulletins de paie {activePeriodMeta ? `— ${activePeriodMeta.label}` : ''}
                </span>
                {isUsingDemoData && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    Exemple — générez un bulletin réel
                  </span>
                )}
              </div>

              {/* Hiérarchie claire des boutons : secondaire neutre vs primaire violet */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => {
                    setSelectedBulletinForDoc(bulletins[0] || DEFAULT_DEMO_BULLETINS[0]);
                    setShowPayslipDocModal(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-slate-600" />
                  <span>Modèle Bulletin</span>
                </button>

                <button
                  onClick={handleExportBulletinsCsv}
                  disabled={filteredBulletins.length === 0}
                  className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-slate-600" />
                  <span>Exporter CSV</span>
                </button>

                <button
                  onClick={handleDownloadPaymentProof}
                  disabled={filteredBulletins.length === 0}
                  className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors"
                  title="État d'émargement & justificatif de paiement des salaires (Art. 69(1) Code du travail)"
                >
                  <ClipboardCheck className="w-3.5 h-3.5 text-slate-600" />
                  <span>Justificatif (Art. 69)</span>
                </button>

                <button
                  onClick={handlePrintAllFiltered}
                  disabled={filteredBulletins.length === 0}
                  className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-600" />
                  <span>Imprimer tout</span>
                </button>

                <button
                  onClick={() => {
                    setBulletinDefaultEmpId(undefined);
                    setShowBulletinModal(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#6B4EFF] hover:bg-[#5538E0] text-white rounded-xl text-xs font-bold shadow-sm transition-colors"
                >
                  <Plus className="w-4 h-4" /> Générer un bulletin
                </button>
              </div>
            </div>

            {/* Filtres de statut, recherche & tri */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'ALL', label: `Tous (${periodStats.total})` },
                    { id: 'BROUILLON', label: `Brouillons (${periodStats.drafts})` },
                    { id: 'VALIDE', label: `À payer (${periodStats.validated})` },
                    { id: 'PAYE', label: `Payés (${periodStats.paid})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setStatusFilter(f.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                      statusFilter === f.id
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Matricule, nom, poste…"
                    className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 placeholder:text-slate-500 focus:outline-none focus:border-[#6B4EFF] w-48"
                  />
                </div>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  aria-label="Trier les bulletins"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:border-[#6B4EFF]"
                >
                  <option value="period_desc">Tri : Période récente</option>
                  <option value="name_asc">Tri : Nom (A → Z)</option>
                  <option value="brut_desc">Tri : Brut décroissant</option>
                  <option value="net_desc">Tri : Net décroissant</option>
                </select>
              </div>
            </div>

            {/* Barre d'actions groupées */}
            {selectedIds.length > 0 && (
              <div className="flex items-center justify-between flex-wrap gap-2 px-3.5 py-2 rounded-xl bg-violet-50 border border-violet-200 text-xs">
                <span className="font-bold text-[#1E1060] flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4 text-[#6B4EFF]" />
                  {selectedIds.length} bulletin(s) sélectionné(s)
                </span>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleBulkValidate}
                    disabled={bulkBusy}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-bold"
                  >
                    Valider la sélection
                  </button>
                  <button
                    onClick={handleBulkPay}
                    disabled={bulkBusy}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-[11px] font-bold"
                  >
                    Marquer payé
                  </button>
                  <button
                    onClick={handleBulkDownloadPdfs}
                    disabled={bulkBusy}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-[11px] font-bold"
                  >
                    Télécharger les PDF
                  </button>
                  <button
                    onClick={() => setSelectedIds([])}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold"
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Tableau complet & auditable */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-[#EDE9FE] text-left text-[10px] uppercase tracking-wider text-slate-700 font-extrabold">
                  <th className="px-3 py-3 w-8">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      onChange={toggleSelectAll}
                      disabled={allSelectableIds.length === 0}
                      aria-label="Tout sélectionner"
                      className="w-3.5 h-3.5 rounded border-slate-300 text-[#6B4EFF]"
                    />
                  </th>
                  <th className="px-3 py-3">Matricule</th>
                  <th className="px-3 py-3">Salarié &amp; Poste</th>
                  <th className="px-3 py-3">Période</th>
                  <th className="px-3 py-3 text-right">Brut</th>
                  <th className="px-3 py-3 text-right">Cotis. sal.</th>
                  <th className="px-3 py-3 text-right">IRPP</th>
                  <th className="px-3 py-3 text-right">Autres retenues</th>
                  <th className="px-3 py-3 text-right">Net à payer</th>
                  <th className="px-3 py-3 text-right">Coût employeur</th>
                  <th className="px-3 py-3">Statut &amp; Paiement</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBulletins.length === 0 && (
                  <tr>
                    <td colSpan={12} className="px-4 py-10 text-center text-slate-600">
                      Aucun bulletin ne correspond aux filtres sélectionnés.
                    </td>
                  </tr>
                )}
                {filteredBulletins.map((b) => {
                  const emp = employeeMap.get(b.employeeId);
                  const other = getOtherDeductionsBreakdown(b);
                  const employerCost = Number(b.brut || 0) + Number(b.totalCotisationsPatronales || 0);
                  const isDemo = b.id.startsWith('demo-');
                  const isHighlighted = highlightedBulletinId === b.id;
                  const showBreakdown = breakdownBulletinId === b.id;
                  const payMode = b.paymentMethod || b.details?.modePaiement || 'Virement';

                  return (
                    <React.Fragment key={b.id}>
                      <tr
                        className={`border-b border-slate-100 transition-colors ${
                          isHighlighted
                            ? 'bg-violet-50/90'
                            : selectedIds.includes(b.id)
                              ? 'bg-violet-50/40'
                              : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="px-3 py-3">
                          {!isDemo && (
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(b.id)}
                              onChange={() => toggleSelectRow(b.id)}
                              aria-label={`Sélectionner ${b.employeeName}`}
                              className="w-3.5 h-3.5 rounded border-slate-300 text-[#6B4EFF]"
                            />
                          )}
                        </td>
                        <td className="px-3 py-3 font-mono font-bold text-slate-700 whitespace-nowrap">
                          {emp?.matricule || '—'}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-bold text-slate-900">
                            {normalizeEmployeeName(b.employeeName)}
                          </div>
                          {(emp?.poste || emp?.departement) && (
                            <div className="text-[10px] text-slate-600 truncate max-w-[180px]">
                              {[emp?.poste, emp?.departement].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-slate-700 whitespace-nowrap font-medium">
                          {MONTHS_FR[b.periodMonth - 1]} {b.periodYear}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {fmtMoney(Number(b.brut))}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700 whitespace-nowrap">
                          -{fmtMoney(Number(b.totalCotisationsSalariales))}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700 whitespace-nowrap">
                          -{fmtMoney(Number(b.irpp))}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-slate-700 whitespace-nowrap">
                          {other.total > 0 ? (
                            <button
                              type="button"
                              onClick={() => setBreakdownBulletinId(showBreakdown ? null : b.id)}
                              className="inline-flex items-center gap-1 hover:text-[#6B4EFF] underline decoration-dotted underline-offset-2"
                              title="Cliquer pour voir le détail exact des retenues"
                            >
                              <span>-{fmtMoney(other.total)}</span>
                              <HelpCircle className="w-3 h-3 text-slate-500" />
                            </button>
                          ) : (
                            <span className="text-slate-500">0 {cur}</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-extrabold text-emerald-700 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setBreakdownBulletinId(showBreakdown ? null : b.id)}
                            className="hover:underline decoration-dotted underline-offset-2"
                            title="Cliquer pour contrôler le décompte du Net à payer"
                          >
                            {fmtMoney(Number(b.net))}
                          </button>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-slate-800 whitespace-nowrap">
                          {fmtMoney(employerCost)}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {b.status === 'PAYE' ? (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] bg-blue-50 text-blue-800 border border-blue-200">
                                Payé
                              </span>
                              <div className="text-[10px] text-slate-600 mt-0.5">
                                {b.paidAt ? `Le ${new Date(b.paidAt).toLocaleDateString('fr-FR')} · ` : ''}
                                {payMode}
                              </div>
                            </div>
                          ) : b.status === 'VALIDE' ? (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Validé
                              </span>
                              <div className="text-[10px] text-slate-600 mt-0.5">
                                {b.validatedAt
                                  ? `Le ${new Date(b.validatedAt).toLocaleDateString('fr-FR')} · `
                                  : ''}
                                {payMode} à faire
                              </div>
                            </div>
                          ) : (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] bg-amber-50 text-amber-800 border border-amber-200">
                                Brouillon
                              </span>
                              <div className="text-[10px] text-slate-600 mt-0.5">À contrôler &amp; valider</div>
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setSelectedBulletinForDoc(b);
                                setShowPayslipDocModal(true);
                              }}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold text-[10px] inline-flex items-center gap-1"
                              title="Afficher le bulletin officiel A4"
                            >
                              <Eye className="w-3 h-3" /> Voir
                            </button>

                            {!isDemo && (
                              <button
                                onClick={() => handleDownloadBulletinPdf(b)}
                                className="px-2 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg font-bold text-[10px] inline-flex items-center gap-1"
                                title="Télécharger en PDF A4"
                              >
                                <Download className="w-3 h-3" /> PDF
                              </button>
                            )}

                            {!isDemo && b.status === 'BROUILLON' && (
                              <>
                                <button
                                  onClick={() => handleValider(b.id)}
                                  className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-bold text-[10px] inline-flex items-center gap-1"
                                  title="Valider et comptabiliser en journal"
                                >
                                  <FileCheck className="w-3 h-3" /> Valider
                                </button>
                                <button
                                  onClick={() => handleAdjustDraft(b)}
                                  className="p-1 text-slate-600 hover:bg-slate-100 rounded-lg"
                                  title="Ajuster / Régénérer ce brouillon"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}

                            {!isDemo && b.status === 'VALIDE' && (
                              <button
                                onClick={() => handlePayer(b)}
                                className="px-2 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg font-bold text-[10px] inline-flex items-center gap-1"
                                title="Marquer ce bulletin comme payé"
                              >
                                <CreditCard className="w-3 h-3" /> Payé
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Ligne dépliée de contrôle transparent du Net à payer */}
                      {showBreakdown && (
                        <tr className="bg-slate-50/90 border-b border-slate-200">
                          <td colSpan={12} className="px-5 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-4 text-[11px]">
                              <div className="space-y-1">
                                <div className="font-extrabold text-slate-900">
                                  Décompte exact du Net à payer — {normalizeEmployeeName(b.employeeName)}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-700 font-mono">
                                  <span>Brut : <strong>{fmtMoney(Number(b.brut))}</strong></span>
                                  <span>− Cotis. sal. : <strong>{fmtMoney(Number(b.totalCotisationsSalariales))}</strong></span>
                                  <span>− IRPP : <strong>{fmtMoney(Number(b.irpp))}</strong></span>
                                  {other.items.map((it) => (
                                    <span key={it.label}>
                                      − {it.label} : <strong>{fmtMoney(it.amount)}</strong>
                                    </span>
                                  ))}
                                  <span className="text-emerald-800">
                                    = Net : <strong>{fmtMoney(Number(b.net))}</strong>
                                  </span>
                                </div>
                                {(b.validatedBy || b.paidBy) && (
                                  <div className="text-[10px] text-slate-600 pt-0.5">
                                    {b.validatedBy && (
                                      <span>
                                        Validé par <strong>{b.validatedBy}</strong>
                                        {b.validatedAt ? ` le ${new Date(b.validatedAt).toLocaleString('fr-FR')}` : ''}
                                      </span>
                                    )}
                                    {b.paidBy && (
                                      <span className="ml-3">
                                        · Payé par <strong>{b.paidBy}</strong>
                                        {b.paidAt ? ` le ${new Date(b.paidAt).toLocaleString('fr-FR')}` : ''}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => setBreakdownBulletinId(null)}
                                className="text-[11px] font-bold text-slate-600 hover:text-slate-900"
                              >
                                Fermer le détail ✕
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════════ ONGLET 2 : REGISTRE DU PERSONNEL ══════════════════ */}
      {tab === 'employes' && (
        <div className="bg-white rounded-2xl border border-[#EDE9FE] shadow-sm overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[#EDE9FE] flex items-center justify-between flex-wrap gap-2">
            <div>
              <span className="text-sm font-extrabold text-[#1E1060]">Registre du personnel</span>
              <span className="ml-2 text-xs text-slate-600">
                ({employees.filter((e) => e.statut === 'ACTIF').length} actif(s))
              </span>
            </div>
            <button
              onClick={openCreateEmployeeModal}
              className="flex items-center gap-1.5 px-4 py-2 bg-[#6B4EFF] hover:bg-[#5538E0] text-white rounded-xl text-xs font-bold shadow-sm"
            >
              <Plus className="w-4 h-4" /> Nouvel employé
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-[#EDE9FE] text-left text-[10px] uppercase tracking-wider text-slate-700 font-extrabold">
                  <th className="px-4 py-3">Matricule</th>
                  <th className="px-4 py-3">Salarié</th>
                  <th className="px-4 py-3">Emploi &amp; Département</th>
                  <th className="px-4 py-3">Contrat</th>
                  <th className="px-4 py-3">N° CNPS</th>
                  <th className="px-4 py-3">Embauche</th>
                  <th className="px-4 py-3 text-right">Salaire de base</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-600 italic">
                      Aucun employé enregistré.
                    </td>
                  </tr>
                )}
                {employees.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono font-bold text-slate-700">{e.matricule}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">
                      {e.civilite ? `${e.civilite} ` : ''}
                      {normalizeEmployeeName(e.nom)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <div className="font-semibold">{e.poste}</div>
                      {(e.categorie || e.departement) && (
                        <div className="text-[10px] text-slate-600">
                          {[e.categorie ? `Cat. ${e.categorie}` : '', e.departement || ''].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-slate-100 text-slate-700">
                        {e.typeContrat || 'CDI'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {e.numeroCNSS ? (
                        e.numeroCNSS
                      ) : (
                        <span className="text-[10px] font-sans font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                          À renseigner
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {new Date(e.dateEmbauche).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                      {fmtMoney(Number(e.salaireBase))}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openRhDocModal(e, 'certificat-travail')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-violet-50 hover:bg-violet-100 text-[#1E1060] border border-violet-200"
                          title="Générer le Certificat de travail (Code du travail)"
                        >
                          <Award className="w-3 h-3 text-[#6B4EFF]" /> Certificat
                        </button>
                        <button
                          onClick={() => openRhDocModal(e, 'attestation-salaire')}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200"
                          title="Générer l'Attestation de salaire (banque, visa, bailleur)"
                        >
                          <FileBadge className="w-3 h-3 text-emerald-700" /> Att. salaire
                        </button>
                        <button
                          onClick={() => openEditEmployeeModal(e)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-800"
                        >
                          <Pencil className="w-3 h-3" /> Modifier
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════════ ONGLET 3 : CONGÉS & ABSENCES ══════════════════ */}
      {tab === 'conges' && (
        <div className="bg-white rounded-2xl border border-[#EDE9FE] shadow-sm overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[#EDE9FE] flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#1E1060]">Suivi des congés payés &amp; repos compensateurs</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Soldes synchronisés avec les fiches salariés et repris automatiquement sur chaque bulletin de paie
              </p>
            </div>
            <button
              onClick={openCreateEmployeeModal}
              className="px-3.5 py-2 bg-[#6B4EFF] hover:bg-[#5538E0] text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Nouvel employé
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-[#EDE9FE] text-left text-[10px] uppercase tracking-wider text-slate-700 font-extrabold">
                  <th className="px-4 py-3">Matricule</th>
                  <th className="px-4 py-3">Salarié</th>
                  <th className="px-4 py-3">Ancienneté</th>
                  <th className="px-4 py-3 text-right">Congés acquis</th>
                  <th className="px-4 py-3 text-right">Congés pris</th>
                  <th className="px-4 py-3 text-right">Reste à prendre</th>
                  <th className="px-4 py-3 text-right">Repos comp.</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((e) => {
                  const acq = Number(e.congesAcquis ?? 0);
                  const pris = Number(e.congesPris ?? 0);
                  const reste = Math.max(0, Math.round((acq - pris) * 100) / 100);
                  const repos = Math.max(0, Number(e.reposCompAcquis ?? 0) - Number(e.reposCompPris ?? 0));
                  return (
                    <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-mono font-bold text-slate-700">{e.matricule}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{normalizeEmployeeName(e.nom)}</div>
                        <div className="text-[10px] text-slate-600">{e.poste}</div>
                      </td>
                      <td className="px-4 py-3 text-slate-700">{computeAncienneteText(e.dateEmbauche)}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-800">{acq.toFixed(2).replace('.', ',')} j</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700">{pris.toFixed(2).replace('.', ',')} j</td>
                      <td className="px-4 py-3 text-right font-mono font-extrabold text-emerald-700">
                        {reste.toFixed(2).replace('.', ',')} j
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700">{repos.toFixed(2).replace('.', ',')} j</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => openEditEmployeeModal(e)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold"
                        >
                          Ajuster le solde
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════════ ONGLET 4 : CONTRATS & DOCS RH ══════════════════ */}
      {tab === 'contrats' && (
        <div className="space-y-4">
          <AcsComplianceCard
            company={company}
            onSaved={async () => {
              await refreshCompany();
              showToast('Statut ACS (CNPS) enregistré et synchronisé sur tous vos appareils.');
            }}
          />

          <div className="bg-white rounded-2xl border border-[#EDE9FE] shadow-sm overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[#EDE9FE] flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#1E1060]">Contrats de travail &amp; documents RH salariés</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Générez en 1 clic les certificats de travail, attestations de salaire et attestations de travail (PDF A4)
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 font-bold">
                CDI : {employees.filter((e) => !e.typeContrat || e.typeContrat === 'CDI').length}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 font-bold border border-blue-200">
                CDD / Stage : {employees.filter((e) => e.typeContrat === 'CDD' || e.typeContrat === 'STAGE').length}
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-[#EDE9FE] text-left text-[10px] uppercase tracking-wider text-slate-700 font-extrabold">
                  <th className="px-4 py-3">Matricule</th>
                  <th className="px-4 py-3">Salarié</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Début / Fin</th>
                  <th className="px-4 py-3">Conformité CNPS</th>
                  <th className="px-4 py-3 text-right">Documents RH (1 clic)</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((e) => {
                  const daysToEnd = e.dateFinContrat
                    ? Math.ceil((new Date(e.dateFinContrat).getTime() - Date.now()) / 86400000)
                    : null;
                  const expiringSoon = daysToEnd !== null && daysToEnd <= 60;
                  return (
                    <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-mono font-bold text-slate-700">{e.matricule}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{normalizeEmployeeName(e.nom)}</div>
                        <div className="text-[10px] text-slate-600">{e.poste}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-violet-50 text-[#1E1060] border border-violet-200">
                          {e.typeContrat || 'CDI'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        <div>Début : {new Date(e.dateEmbauche).toLocaleDateString('fr-FR')}</div>
                        {e.dateFinContrat ? (
                          <div className={`text-[10px] font-bold ${expiringSoon ? 'text-rose-700' : 'text-slate-600'}`}>
                            Fin : {new Date(e.dateFinContrat).toLocaleDateString('fr-FR')}
                            {daysToEnd !== null ? ` (${daysToEnd > 0 ? `J-${daysToEnd}` : 'Expiré'})` : ''}
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500">Durée indéterminée</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {e.numeroCNSS ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            Affilié · {e.numeroCNSS}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <AlertTriangle className="w-3 h-3" /> N° CNPS manquant
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5 flex-wrap">
                          <button
                            onClick={() => openRhDocModal(e, 'certificat-travail')}
                            className="px-2 py-1 rounded-lg bg-violet-50 hover:bg-violet-100 text-[#1E1060] border border-violet-200 text-[10px] font-bold inline-flex items-center gap-1"
                          >
                            <Award className="w-3 h-3 text-[#6B4EFF]" /> Certificat
                          </button>
                          <button
                            onClick={() => openRhDocModal(e, 'solde-tout-compte')}
                            className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-[10px] font-bold inline-flex items-center gap-1"
                          >
                            <Receipt className="w-3 h-3 text-blue-700" /> Solde tout compte
                          </button>
                          <button
                            onClick={() => openRhDocModal(e, 'attestation-salaire')}
                            className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-[10px] font-bold inline-flex items-center gap-1"
                          >
                            <FileBadge className="w-3 h-3 text-emerald-700" /> Att. salaire
                          </button>
                          <button
                            onClick={() => openRhDocModal(e, 'attestation-travail')}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-bold"
                          >
                            Att. travail
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </div>
      )}

      {/* ══════════════════ ONGLET 5 : DÉCLARATIONS CNPS / IRPP ══════════════════ */}
      {tab === 'declarations' && (
        <div className="space-y-4">
          <AcsComplianceCard
            company={company}
            onSaved={async () => {
              await refreshCompany();
              showToast('Statut ACS (CNPS) enregistré et synchronisé sur tous vos appareils.');
            }}
          />
          {/* Bandeau échéance légale CNPS & DGI (avant le 15 du mois suivant) */}
          <div className="bg-white rounded-2xl px-5 py-3.5 border border-[#EDE9FE] shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <Calendar className="w-4 h-4 text-[#6B4EFF] shrink-0" />
              <div>
                <span className="font-extrabold text-[#1E1060]">
                  Échéance légale CNPS, IRPP + CAC &amp; CFC / FNE ({declarationDeadline.periodName}) :
                </span>{' '}
                <strong className="text-slate-900">au plus tard le {declarationDeadline.dateLabel}</strong>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                  declarationDeadline.daysLeft < 0
                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                    : declarationDeadline.daysLeft <= 5
                      ? 'bg-amber-50 text-amber-900 border-amber-200'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {declarationDeadline.daysLeft < 0
                  ? `Échéance dépassée (${Math.abs(declarationDeadline.daysLeft)} j)`
                  : `J-${declarationDeadline.daysLeft} avant le 15`}
              </span>
              <button
                onClick={handleDownloadPaymentProof}
                disabled={periodBulletins.length === 0}
                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-[11px] font-bold inline-flex items-center gap-1.5"
              >
                <ClipboardCheck className="w-3.5 h-3.5" /> Justificatif paiement (Art. 69)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Carte 1 : Déclaration mensuelle CNPS (Compte 431) */}
            <div className="bg-white rounded-2xl p-5 border border-[#EDE9FE] shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-[#6B4EFF]" />
                  <h3 className="text-xs font-extrabold text-[#1E1060] uppercase tracking-wide">
                    CNPS mensuelle (431)
                  </h3>
                </div>
                <button
                  onClick={handleExportCnpsMonthlyCsv}
                  disabled={periodBulletins.length === 0}
                  className="px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-violet-100 disabled:opacity-50 text-[#1E1060] text-[10px] font-bold inline-flex items-center gap-1 border border-violet-200"
                >
                  <FileSpreadsheet className="w-3 h-3" /> Export CNPS
                </button>
              </div>
              <div className="space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-700">Part salariale (520)</span>
                  <strong className="font-mono text-slate-900">{fmtMoney(declTotals.cnpsSal)}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-700">Part patronale &amp; AT (540/555)</span>
                  <strong className="font-mono text-slate-900">{fmtMoney(declTotals.cnpsPat)}</strong>
                </div>
                <div className="flex justify-between pt-2 text-sm">
                  <span className="font-extrabold text-[#1E1060]">Total CNPS</span>
                  <strong className="font-mono font-extrabold text-[#6B4EFF]">
                    {fmtMoney(declTotals.cnpsSal + declTotals.cnpsPat)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Carte 2 : Déclaration Fiscale DGI — IRPP + CAC (Compte 447) */}
            <div className="bg-white rounded-2xl p-5 border border-[#EDE9FE] shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-emerald-700" />
                  <h3 className="text-xs font-extrabold text-[#1E1060] uppercase tracking-wide">
                    DGI · IRPP + CAC (447)
                  </h3>
                </div>
                <button
                  onClick={handleExportDipeCsv}
                  disabled={periodBulletins.length === 0}
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-900 text-[10px] font-bold inline-flex items-center gap-1 border border-emerald-200"
                >
                  <FileSpreadsheet className="w-3 h-3" /> Export DIPE
                </button>
              </div>
              <div className="space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-700">IRPP (525) + CAC 10% (530)</span>
                  <strong className="font-mono text-slate-900">{fmtMoney(declTotals.irpp + declTotals.cac)}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-700">TDL (500) + RAV / CRTV (505)</span>
                  <strong className="font-mono text-slate-900">{fmtMoney(declTotals.tdl + declTotals.rav)}</strong>
                </div>
                <div className="flex justify-between pt-2 text-sm">
                  <span className="font-extrabold text-[#1E1060]">Total DGI</span>
                  <strong className="font-mono font-extrabold text-emerald-700">
                    {fmtMoney(declTotals.irpp + declTotals.cac + declTotals.tdl + declTotals.rav)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Carte 3 : Conformité CFC (1% sal. + 1,5% pat.) & FNE (1% pat.) */}
            <div className="bg-white rounded-2xl p-5 border border-[#EDE9FE] shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-700" />
                  <h3 className="text-xs font-extrabold text-[#1E1060] uppercase tracking-wide">
                    CFC &amp; FNE mensuel
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                  CFC 2,5% · FNE 1%
                </span>
              </div>
              <div className="space-y-1.5 text-xs tabular-nums">
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-700">CFC Salarial (1%) + Patronal (1,5%)</span>
                  <strong className="font-mono text-slate-900">{fmtMoney(declTotals.cfSal + declTotals.cfPat)}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-700">FNE Patronal (1% masse brute)</span>
                  <strong className="font-mono text-slate-900">{fmtMoney(declTotals.fnePat)}</strong>
                </div>
                <div className="flex justify-between pt-2 text-sm">
                  <span className="font-extrabold text-[#1E1060]">Total CFC + FNE</span>
                  <strong className="font-mono font-extrabold text-blue-700">
                    {fmtMoney(declTotals.cfSal + declTotals.cfPat + declTotals.fnePat)}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#EDE9FE] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EDE9FE] text-xs font-extrabold text-[#1E1060]">
              Détail nominatif CNPS, IRPP + CAC et CFC / FNE ({periodBulletins.length} bulletin(s))
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs tabular-nums">
                <thead>
                  <tr className="bg-slate-50 border-b border-[#EDE9FE] text-left text-[10px] uppercase tracking-wider text-slate-700 font-extrabold">
                    <th className="px-4 py-3">Matricule</th>
                    <th className="px-4 py-3">N° CNPS</th>
                    <th className="px-4 py-3">Salarié</th>
                    <th className="px-4 py-3 text-right">CNPS (Sal.+Pat.)</th>
                    <th className="px-4 py-3 text-right">IRPP + CAC</th>
                    <th className="px-4 py-3 text-right">TDL + RAV</th>
                    <th className="px-4 py-3 text-right">CFC (1%+1,5%)</th>
                    <th className="px-4 py-3 text-right">FNE (1%)</th>
                  </tr>
                </thead>
                <tbody>
                  {periodBulletins.map((b) => {
                    const emp = employeeMap.get(b.employeeId);
                    const br = getOtherDeductionsBreakdown(b);
                    const brut = Number(b.brut || 0);
                    const cfSal = br.cf > 0 ? br.cf : Math.round((Number(b.salaireImposable) || brut) * 0.01);
                    const cfPat = Math.round(brut * 0.015);
                    const fnePat = Math.round(brut * 0.01);
                    return (
                      <tr key={b.id} className="border-b border-slate-100">
                        <td className="px-4 py-2.5 font-mono font-bold text-slate-700">{emp?.matricule || '—'}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-700">{emp?.numeroCNSS || '—'}</td>
                        <td className="px-4 py-2.5 font-bold text-slate-900">{normalizeEmployeeName(b.employeeName)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-800">
                          {fmtMoney(Number(b.totalCotisationsSalariales) + Number(b.totalCotisationsPatronales))}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-800">
                          {fmtMoney(Number(b.irpp) + br.cac)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-800">
                          {fmtMoney(br.tdl + br.rav)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-800">{fmtMoney(cfSal + cfPat)}</td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-800">{fmtMoney(fnePat)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Checklist légale complète des 8 documents RH Cameroun */}
          <div className="bg-white rounded-2xl border border-[#EDE9FE] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[#EDE9FE] text-xs font-extrabold text-[#1E1060]">
              Référentiel des documents RH &amp; conformité sociale (Code du travail camerounais)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-[#EDE9FE] text-left text-[10px] uppercase tracking-wider text-slate-700 font-extrabold">
                    <th className="px-4 py-2.5">Document</th>
                    <th className="px-4 py-2.5">Caractère</th>
                    <th className="px-4 py-2.5">Échéance / Moment</th>
                    <th className="px-4 py-2.5 text-right">Accès direct</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="px-4 py-2 font-bold text-slate-900">Certificat de travail (Art. 44)</td>
                    <td className="px-4 py-2"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">Obligatoire (légal)</span></td>
                    <td className="px-4 py-2 text-slate-700">Au départ du salarié</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={() => setTab('contrats')} className="text-[11px] font-bold text-[#6B4EFF] hover:underline">Ouvrir Contrats →</button>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-bold text-slate-900">Reçu pour solde de tout compte</td>
                    <td className="px-4 py-2"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">Pratique (facultatif)</span></td>
                    <td className="px-4 py-2 text-slate-700">Au départ du salarié</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={() => setTab('contrats')} className="text-[11px] font-bold text-[#6B4EFF] hover:underline">Ouvrir Contrats →</button>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-bold text-slate-900">Bulletin de paie individuel (Art. 69(2))</td>
                    <td className="px-4 py-2"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">Obligatoire (légal)</span></td>
                    <td className="px-4 py-2 text-slate-700">Chaque mois lors du paiement</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={() => setTab('bulletins')} className="text-[11px] font-bold text-[#6B4EFF] hover:underline">Voir Bulletins →</button>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-bold text-slate-900">Justificatif de paiement des salaires (Art. 69(1))</td>
                    <td className="px-4 py-2"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">Obligatoire (légal)</span></td>
                    <td className="px-4 py-2 text-slate-700">Chaque mois (à présenter à l&apos;Inspection)</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={handleDownloadPaymentProof} className="text-[11px] font-bold text-[#6B4EFF] hover:underline">Télécharger PDF →</button>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-bold text-slate-900">Déclaration mensuelle CNPS</td>
                    <td className="px-4 py-2"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">Obligatoire (légal)</span></td>
                    <td className="px-4 py-2 text-slate-700">Au plus tard le 15 du mois suivant</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={handleExportCnpsMonthlyCsv} className="text-[11px] font-bold text-[#6B4EFF] hover:underline">Exporter CSV →</button>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-bold text-slate-900">Déclaration IRPP + CAC &amp; CFC + FNE</td>
                    <td className="px-4 py-2"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-800 border border-rose-200">Obligatoire (légal)</span></td>
                    <td className="px-4 py-2 text-slate-700">Au plus tard le 15 du mois suivant</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={handleExportDipeCsv} className="text-[11px] font-bold text-[#6B4EFF] hover:underline">Exporter DIPE →</button>
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-bold text-slate-900">Attestation de Conformité Sociale (ACS)</td>
                    <td className="px-4 py-2"><span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">Selon les besoins</span></td>
                    <td className="px-4 py-2 text-slate-700">Valable jusqu&apos;au 15 du mois (3 000 FCFA)</td>
                    <td className="px-4 py-2 text-right text-[11px] font-semibold text-slate-600">Suivi ci-dessus ↑</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════ ONGLET 6 : PARAMÈTRES DE PAIE ══════════════════ */}
      {tab === 'parametres' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-6 border border-[#EDE9FE] shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-violet-600" />
                <h3 className="text-sm font-bold text-[#1E1060]">Paramètres de paie de l&apos;entreprise</h3>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] text-slate-600">Charger un modèle indicatif :</span>
                {Object.entries(PAYROLL_TEMPLATES).map(([key, tpl]) => (
                  <button
                    key={key}
                    onClick={() => applyTemplate(key)}
                    className="px-3 py-1.5 bg-violet-50 hover:bg-violet-100 text-violet-700 rounded-lg text-[11px] font-bold"
                  >
                    {tpl.countryLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-900">
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>
                Les modèles pré-remplis sont indicatifs — vérifiez et ajustez chaque taux avec votre expert-comptable ou la CNSS/CNPS locale avant la première paie réelle.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                SMIG (salaire minimum, {cur} — informatif)
              </label>
              <input
                type="number"
                value={smig}
                onChange={(e) => {
                  setSmig(e.target.value);
                  setSettingsSaved(false);
                }}
                className="w-full max-w-xs glass-input rounded-lg px-3 py-2 text-xs font-mono"
              />
            </div>

            <BracketsEditor
              title="Tranches d'imposition (IRPP / IUTS)"
              brackets={taxBrackets}
              onChange={(v) => {
                setTaxBrackets(v);
                setSettingsSaved(false);
              }}
            />

            <ContributionsEditor
              title="Cotisations salariales (retenues sur le salaire)"
              items={employeeContribs}
              onChange={(v) => {
                setEmployeeContribs(v);
                setSettingsSaved(false);
              }}
            />

            <ContributionsEditor
              title="Cotisations patronales (à la charge de l'entreprise)"
              items={employerContribs}
              onChange={(v) => {
                setEmployerContribs(v);
                setSettingsSaved(false);
              }}
            />

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={handleSaveSettings}
                className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold"
              >
                Enregistrer les paramètres
              </button>
              {settingsSaved && <span className="text-xs text-emerald-700 font-bold">Paramètres enregistrés ✓</span>}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL CRÉATION / MODIFICATION EMPLOYÉ ── */}
      <EmployeeFormModal
        open={showEmployeeModal}
        editingEmployee={editingEmployee}
        existingEmployees={employees}
        currency={cur}
        onClose={() => setShowEmployeeModal(false)}
        onSubmit={handleSaveEmployee}
      />

      {/* ── MODAL DOCUMENTS RH (CERTIFICAT DE TRAVAIL, ATTESTATION SALAIRE & TRAVAIL) ── */}
      <RhDocumentsModal
        open={Boolean(rhDocEmployee)}
        employee={rhDocEmployee}
        company={company}
        latestBulletin={latestBulletinForRhEmployee}
        initialType={rhDocInitialType}
        onClose={() => setRhDocEmployee(null)}
        onSuccessToast={(msg) => showToast(msg)}
      />

      {/* ── MODAL GÉNÉRATION BULLETIN DE PAIE ── */}
      <GenerateBulletinModal
        open={showBulletinModal}
        employees={employees}
        existingBulletins={bulletins}
        company={company}
        defaultMonth={activePeriodMeta?.month}
        defaultYear={activePeriodMeta?.year}
        defaultEmployeeId={bulletinDefaultEmpId}
        onClose={() => setShowBulletinModal(false)}
        onSubmit={handleCreateBulletin}
      />

      {/* ── ZONE D'IMPRESSION EN MASSE (MASQUÉE À L'ÉCRAN, VISIBLE À L'IMPRESSION) ── */}
      {printBatchBulletins && (
        <div className="hidden print:block">
          {printBatchBulletins.map((b, idx) => (
            <div key={b.id} style={{ pageBreakAfter: idx < printBatchBulletins.length - 1 ? 'always' : 'auto' }}>
              <PayslipSheet
                bulletin={b}
                employee={employeeMap.get(b.employeeId) || null}
                company={company}
                allBulletins={bulletins}
              />
            </div>
          ))}
        </div>
      )}

      {/* ── MODAL APERÇU & IMPRESSION DU BULLETIN DE PAIE OFFICIEL ── */}
      {showPayslipDocModal && selectedBulletinForDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-slate-100 rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-300 flex flex-col max-h-[95vh] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 bg-white border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#B7D3B7] text-slate-900 flex items-center justify-center font-bold border border-slate-400">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide">
                    Bulletin de Paie — {normalizeEmployeeName(selectedBulletinForDoc.employeeName)}
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    {MONTHS_FR[selectedBulletinForDoc.periodMonth - 1]} {selectedBulletinForDoc.periodYear}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" /> Imprimer
                </button>
                <button
                  onClick={() => handleDownloadBulletinPdf(selectedBulletinForDoc)}
                  disabled={downloadingPdf}
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
                >
                  {downloadingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  Télécharger PDF
                </button>
                <button
                  onClick={() => setShowPayslipDocModal(false)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              <div className="shadow-lg border border-slate-300 bg-white mx-auto max-w-[794px]">
                <PayslipSheet
                  bulletin={selectedBulletinForDoc}
                  employee={selectedEmployeeForDoc}
                  company={company}
                  allBulletins={bulletins}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const BracketsEditor: React.FC<{
  title: string;
  brackets: PayrollTaxBracket[];
  onChange: (v: PayrollTaxBracket[]) => void;
}> = ({ title, brackets, onChange }) => {
  const update = (i: number, field: keyof PayrollTaxBracket, value: string) => {
    const copy = brackets.map((b) => ({ ...b }));
    if (field === 'max') copy[i].max = value === '' ? null : Number(value);
    else copy[i][field] = Number(value) as never;
    onChange(copy);
  };
  const remove = (i: number) => onChange(brackets.filter((_, idx) => idx !== i));
  const add = () => onChange([...brackets, { min: 0, max: null, rate: 0 }]);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-bold text-slate-700">{title}</span>
        <button type="button" onClick={add} className="text-[11px] font-bold text-violet-600 hover:underline">
          + Ajouter une tranche
        </button>
      </div>
      <div className="space-y-2">
        {brackets.map((b, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="number"
              value={b.min}
              onChange={(e) => update(i, 'min', e.target.value)}
              placeholder="Min"
              className="w-24 glass-input rounded-lg px-2 py-1.5 text-xs font-mono"
            />
            <span className="text-slate-600 text-xs">à</span>
            <input
              type="number"
              value={b.max ?? ''}
              onChange={(e) => update(i, 'max', e.target.value)}
              placeholder="Max (vide = illimité)"
              className="w-32 glass-input rounded-lg px-2 py-1.5 text-xs font-mono"
            />
            <span className="text-slate-600 text-xs">taux</span>
            <input
              type="number"
              value={b.rate}
              onChange={(e) => update(i, 'rate', e.target.value)}
              placeholder="%"
              className="w-20 glass-input rounded-lg px-2 py-1.5 text-xs font-mono"
            />
            <span className="text-slate-600 text-xs">%</span>
            <button
              type="button"
              onClick={() => remove(i)}
              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {brackets.length === 0 && <div className="text-[11px] text-slate-500 italic">Aucune tranche définie.</div>}
      </div>
    </div>
  );
};

const ContributionsEditor: React.FC<{
  title: string;
  items: PayrollContribution[];
  onChange: (v: PayrollContribution[]) => void;
}> = ({ title, items, onChange }) => {
  const update = (i: number, field: keyof PayrollContribution, value: string) => {
    const copy = items.map((c) => ({ ...c }));
    if (field === 'label') copy[i].label = value;
    else if (field === 'ceiling') copy[i].ceiling = value === '' ? undefined : Number(value);
    else copy[i].rate = Number(value);
    onChange(copy);
  };
  const remove = (i: number) => onChange(items.filter((_, idx) => idx !== i));
  const add = () => onChange([...items, { label: '', rate: 0 }]);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-bold text-slate-700">{title}</span>
        <button type="button" onClick={add} className="text-[11px] font-bold text-violet-600 hover:underline">
          + Ajouter une cotisation
        </button>
      </div>
      <div className="space-y-2">
        {items.map((c, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              type="text"
              value={c.label}
              onChange={(e) => update(i, 'label', e.target.value)}
              placeholder="Libellé (ex: Retenue CNPS-Salarial)"
              className="flex-1 glass-input rounded-lg px-2 py-1.5 text-xs"
            />
            <input
              type="number"
              step="0.01"
              value={c.rate}
              onChange={(e) => update(i, 'rate', e.target.value)}
              placeholder="Taux %"
              className="w-20 glass-input rounded-lg px-2 py-1.5 text-xs font-mono"
            />
            <span className="text-slate-600 text-xs">%</span>
            <input
              type="number"
              value={c.ceiling ?? ''}
              onChange={(e) => update(i, 'ceiling', e.target.value)}
              placeholder="Plafond (optionnel)"
              className="w-36 glass-input rounded-lg px-2 py-1.5 text-xs font-mono"
            />
            <button
              type="button"
              onClick={() => remove(i)}
              className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {items.length === 0 && <div className="text-[11px] text-slate-500 italic">Aucune cotisation définie.</div>}
      </div>
    </div>
  );
};

const AcsComplianceCard: React.FC<{
  company: Company | null;
  onSaved: () => Promise<void> | void;
}> = ({ company, onSaved }) => {
  const acs = company?.acsStatus;
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isoToFrLocal = (iso?: string) => {
    if (!iso) return '';
    const p = iso.slice(0, 10).split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : iso;
  };
  const maskFr = (raw: string) => {
    const d = raw.replace(/\D/g, '').slice(0, 8);
    if (d.length <= 2) return d;
    if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
    return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
  };
  const frToIsoLocal = (fr: string) => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(fr.trim());
    return m ? `${m[3]}-${m[2]}-${m[1]}` : undefined;
  };
  const next15thFr = () => {
    const now = new Date();
    const y = now.getDate() > 15 ? (now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear()) : now.getFullYear();
    const m = now.getDate() > 15 ? ((now.getMonth() + 1) % 12) + 1 : now.getMonth() + 1;
    return `15/${String(m).padStart(2, '0')}/${y}`;
  };

  const [reference, setReference] = useState(acs?.reference || '');
  const [cnpsEmpNo, setCnpsEmpNo] = useState(acs?.cnpsEmployerNumber || '');
  const [issueDateFr, setIssueDateFr] = useState(isoToFrLocal(acs?.issueDate));
  const [validUntilFr, setValidUntilFr] = useState(isoToFrLocal(acs?.validUntil) || next15thFr());
  const [qrUrl, setQrUrl] = useState(acs?.qrVerificationUrl || '');
  const [notes, setNotes] = useState(acs?.notes || '');

  useEffect(() => {
    setReference(acs?.reference || '');
    setCnpsEmpNo(acs?.cnpsEmployerNumber || '');
    setIssueDateFr(isoToFrLocal(acs?.issueDate));
    setValidUntilFr(isoToFrLocal(acs?.validUntil) || next15thFr());
    setQrUrl(acs?.qrVerificationUrl || '');
    setNotes(acs?.notes || '');
  }, [acs]);

  const statusMeta = (() => {
    if (!acs?.validUntil) {
      return {
        label: 'ACS non enregistrée',
        detail: 'Enregistrez votre Attestation de Conformité Sociale CNPS pour activer le rappel du 15 du mois.',
        badgeCls: 'bg-slate-100 text-slate-700 border-slate-300',
        borderCls: 'border-slate-200',
      };
    }
    const end = new Date(`${acs.validUntil.slice(0, 10)}T23:59:59`);
    const daysLeft = Math.ceil((end.getTime() - Date.now()) / 86400000);
    if (daysLeft < 0) {
      return {
        label: `Expirée depuis ${Math.abs(daysLeft)} jour(s)`,
        detail: `Renouvelez votre ACS sur le portail CNPS (coût 3 000 FCFA, valable jusqu'au 15 du mois).`,
        badgeCls: 'bg-rose-50 text-rose-800 border-rose-200',
        borderCls: 'border-rose-200',
      };
    }
    if (daysLeft <= 5) {
      return {
        label: `À renouveler (J-${daysLeft})`,
        detail: `Expire le ${isoToFrLocal(acs.validUntil)} · Préparez le renouvellement CNPS (3 000 FCFA).`,
        badgeCls: 'bg-amber-50 text-amber-900 border-amber-200',
        borderCls: 'border-amber-200',
      };
    }
    return {
      label: `Conforme · Valide (J-${daysLeft})`,
      detail: `Valable jusqu'au ${isoToFrLocal(acs.validUntil)}${acs.reference ? ` · Réf. ${acs.reference}` : ''}`,
      badgeCls: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      borderCls: 'border-emerald-200',
    };
  })();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.updateAcsStatus({
        reference: reference.trim() || undefined,
        cnpsEmployerNumber: cnpsEmpNo.trim() || undefined,
        issueDate: frToIsoLocal(issueDateFr),
        validUntil: frToIsoLocal(validUntilFr),
        qrVerificationUrl: qrUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      await onSaved();
      setEditing(false);
    } catch (err: any) {
      setError(err?.message || "Impossible d'enregistrer le statut ACS.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`bg-white rounded-2xl p-4 sm:p-5 border ${statusMeta.borderCls} shadow-sm space-y-3`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF4FF] text-[#1E1060] border border-blue-200 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-[#2563EB]" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-extrabold text-[#1E1060]">
                Attestation de Conformité Sociale (ACS — CNPS Cameroun)
              </h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${statusMeta.badgeCls}`}>
                {statusMeta.label}
              </span>
            </div>
            <p className="text-xs text-slate-700 mt-0.5">{statusMeta.detail}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Remplace l&apos;APS depuis août 2025 · Valable jusqu&apos;au 15 du mois en cours · Coût 3 000 FCFA · Vérifiable par QR code CNPS
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {acs?.qrVerificationUrl && (
            <a
              href={acs.qrVerificationUrl}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Vérifier QR
            </a>
          )}
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="px-3.5 py-1.5 rounded-xl bg-[#6B4EFF] hover:bg-[#5538E0] text-white text-xs font-bold"
          >
            {editing ? 'Fermer' : acs?.validUntil ? 'Mettre à jour l’ACS' : 'Enregistrer mon ACS'}
          </button>
        </div>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="pt-3 border-t border-slate-100 space-y-3">
          {error && <div className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">N° de référence ACS</label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Ex : ACS-2026-004812"
                className="w-full rounded-xl px-3 py-1.5 text-xs font-mono border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">N° Employeur CNPS</label>
              <input
                type="text"
                value={cnpsEmpNo}
                onChange={(e) => setCnpsEmpNo(e.target.value)}
                placeholder="Ex : 310-0104852-000"
                className="w-full rounded-xl px-3 py-1.5 text-xs font-mono border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Délivrée le (jj/mm/aaaa)</label>
              <input
                type="text"
                inputMode="numeric"
                value={issueDateFr}
                onChange={(e) => setIssueDateFr(maskFr(e.target.value))}
                placeholder="jj/mm/aaaa"
                maxLength={10}
                className="w-full rounded-xl px-3 py-1.5 text-xs font-mono border border-slate-200"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-700">Valable jusqu&apos;au</label>
                <button
                  type="button"
                  onClick={() => setValidUntilFr(next15thFr())}
                  className="text-[10px] font-bold text-[#6B4EFF] hover:underline"
                >
                  15 du mois
                </button>
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={validUntilFr}
                onChange={(e) => setValidUntilFr(maskFr(e.target.value))}
                placeholder="15/mm/aaaa"
                maxLength={10}
                className="w-full rounded-xl px-3 py-1.5 text-xs font-mono border border-slate-200"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Lien de vérification QR code CNPS (optionnel)
              </label>
              <input
                type="url"
                value={qrUrl}
                onChange={(e) => setQrUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl px-3 py-1.5 text-xs border border-slate-200"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Notes (marchés publics, agrément…)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex : Renouvelée en ligne CNPS"
                className="w-full rounded-xl px-3 py-1.5 text-xs border border-slate-200"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-3.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Enregistrer l&apos;ACS
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default PaieModule;
