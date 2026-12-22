import React, { useEffect, useState } from 'react';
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
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  Employee,
  BulletinPaie,
  PayrollTaxBracket,
  PayrollContribution,
  PAYROLL_TEMPLATES,
} from '@financepro/shared';
import { api, ApiError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { PayslipSheet } from '../PayslipSheet';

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
    matricule: '137',
    civilite: 'Mlle',
    nom: 'Aïcha DIOP',
    poste: 'ATTACHEE DE DIRECTION',
    dateEmbauche: '2024-03-01',
    salaireBase: 284548,
    numeroCNSS: '35310033850 /',
    niveau: '8',
    coefficient: '3',
    indice: '0',
    categorie: '8',
    departement: 'Direction',
    qualification: 'Cadre',
    horaire: 30,
    conventionCollective: 'CCN CONVENTION COLLECTIVE DU COMMERCE',
    modePaiement: 'Virement',
    congesAcquis: 116,
    congesPris: 0,
    reposCompAcquis: 0,
    reposCompPris: 0,
    statut: 'ACTIF',
    createdBy: 'usr-admin',
    createdAt: '2024-03-01',
    updatedAt: '2026-01-01',
  },
  {
    id: 'emp-2',
    companyId: 'comp-1',
    matricule: '138',
    civilite: 'M.',
    nom: 'Jean-Marc KOUAMÉ',
    poste: 'DIRECTEUR COMMERCIAL',
    dateEmbauche: '2023-01-15',
    salaireBase: 1200000,
    numeroCNSS: 'CNPS-89201-92M',
    niveau: '10',
    coefficient: '4',
    indice: '0',
    categorie: '10',
    departement: 'Commercial',
    qualification: 'Cadre Supérieur',
    horaire: 30,
    conventionCollective: 'CCN CONVENTION COLLECTIVE DU COMMERCE',
    modePaiement: 'Virement',
    congesAcquis: 24,
    congesPris: 6,
    statut: 'ACTIF',
    createdBy: 'usr-admin',
    createdAt: '2023-01-15',
    updatedAt: '2026-01-01',
  },
  {
    id: 'emp-3',
    companyId: 'comp-1',
    matricule: '139',
    civilite: 'M.',
    nom: 'Emmanuel TCHAKOUNTÉ',
    poste: 'INGENIEUR SYSTEMES & IT',
    dateEmbauche: '2024-02-10',
    salaireBase: 950000,
    numeroCNSS: 'CNPS-61029-44T',
    niveau: '9',
    coefficient: '3',
    indice: '0',
    categorie: '9',
    departement: 'Informatique',
    qualification: 'Ingénieur',
    horaire: 30,
    conventionCollective: 'CCN CONVENTION COLLECTIVE DU COMMERCE',
    modePaiement: 'Virement',
    congesAcquis: 18,
    congesPris: 0,
    statut: 'ACTIF',
    createdBy: 'usr-admin',
    createdAt: '2024-02-10',
    updatedAt: '2026-01-01',
  },
];

const DEFAULT_DEMO_BULLETINS: BulletinPaie[] = [
  {
    id: 'demo-b-1',
    companyId: 'comp-1',
    employeeId: 'emp-1',
    employeeName: 'Aïcha DIOP',
    periodYear: 2026,
    periodMonth: 5,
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
      datePaiement: '2026-05-31',
      modePaiement: 'Virement',
      commentaire: '',
      reposCompAcquis: 0,
      reposCompReste: 0,
      reposCompPris: 0,
      congesAcquis: 116,
      congesReste: 0,
      congesPris: 0,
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
    createdAt: '2026-05-31',
  },
];

export const PaieModule: React.FC = () => {
  const { company, refreshCompany } = useAuth();
  const [tab, setTab] = useState<'employes' | 'bulletins' | 'parametres'>('bulletins');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [bulletins, setBulletins] = useState<BulletinPaie[]>([]);
  const [isUsingDemoData, setIsUsingDemoData] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Formulaire Employé (création & modification)
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = useState<string | null>(null);
  const [empMatricule, setEmpMatricule] = useState('');
  const [empCivilite, setEmpCivilite] = useState('M.');
  const [nom, setNom] = useState('');
  const [poste, setPoste] = useState('');
  const [dateEmbauche, setDateEmbauche] = useState('');
  const [salaireBase, setSalaireBase] = useState('');
  const [numeroCNSS, setNumeroCNSS] = useState('');
  const [empNiveau, setEmpNiveau] = useState('');
  const [empCoefficient, setEmpCoefficient] = useState('');
  const [empIndice, setEmpIndice] = useState('0');
  const [empCategorie, setEmpCategorie] = useState('');
  const [empDepartement, setEmpDepartement] = useState('');
  const [empQualification, setEmpQualification] = useState('');
  const [empHoraire, setEmpHoraire] = useState('30');
  const [empConvention, setEmpConvention] = useState('CCN CONVENTION COLLECTIVE DU COMMERCE');
  const [empModePaiement, setEmpModePaiement] = useState('Virement');
  const [empAdresse, setEmpAdresse] = useState('');
  const [empCongesAcquis, setEmpCongesAcquis] = useState('0');
  const [empCongesPris, setEmpCongesPris] = useState('0');

  // Formulaire Bulletin détaillé
  const [showBulletinModal, setShowBulletinModal] = useState(false);
  const [showAdvancedRubriques, setShowAdvancedRubriques] = useState(true);
  const [bulletinEmployeeId, setBulletinEmployeeId] = useState('');
  const now = new Date();
  const [periodYear, setPeriodYear] = useState(now.getFullYear());
  const [periodMonth, setPeriodMonth] = useState(now.getMonth() + 1);
  const [bNombreJours, setBNombreJours] = useState('30');
  const [bPrimeAnciennete, setBPrimeAnciennete] = useState('0');
  const [bHeuresSupForfait, setBHeuresSupForfait] = useState('0');
  const [bIndRepresentation, setBIndRepresentation] = useState('0');
  const [bIndTransport, setBIndTransport] = useState('0');
  const [bIndLogement, setBIndLogement] = useState('0');
  const [bPrimeRisque, setBPrimeRisque] = useState('0');
  const [primesImposables, setPrimesImposables] = useState('0');
  const [primesNonImposables, setPrimesNonImposables] = useState('0');
  const [bTdl, setBTdl] = useState('0');
  const [bRav, setBRav] = useState('0');
  const [bCacIrpp, setBCacIrpp] = useState('0');
  const [bCreditFoncier, setBCreditFoncier] = useState('0');
  const [bAvanceSalaire, setBAvanceSalaire] = useState('0');
  const [bIndCompPreavis, setBIndCompPreavis] = useState('0');
  const [bAcompteSalaire, setBAcompteSalaire] = useState('0');
  const [bModePaiement, setBModePaiement] = useState('Virement');
  const [bDatePaiement, setBDatePaiement] = useState('');
  const [bHeuresSup, setBHeuresSup] = useState('0');
  const [bAvantagesNature, setBAvantagesNature] = useState('0');
  const [bCommentaire, setBCommentaire] = useState('');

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

  // Aperçu / Impression / Export PDF
  const [showPayslipDocModal, setShowPayslipDocModal] = useState(false);
  const [selectedBulletinForDoc, setSelectedBulletinForDoc] = useState<BulletinPaie | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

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

  const formatMoney = (val: number) =>
    new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: company?.currency || 'XAF',
      maximumFractionDigits: 0,
    }).format(val || 0);

  const settingsConfigured = !!(
    company?.payrollTaxBrackets?.length &&
    company?.payrollEmployeeContributions &&
    company?.payrollEmployerContributions
  );

  const openCreateEmployeeModal = () => {
    setEditingEmployeeId(null);
    setEmpMatricule('');
    setEmpCivilite('M.');
    setNom('');
    setPoste('');
    setDateEmbauche('');
    setSalaireBase('');
    setNumeroCNSS('');
    setEmpNiveau('');
    setEmpCoefficient('');
    setEmpIndice('0');
    setEmpCategorie('');
    setEmpDepartement('');
    setEmpQualification('');
    setEmpHoraire('30');
    setEmpConvention('CCN CONVENTION COLLECTIVE DU COMMERCE');
    setEmpModePaiement('Virement');
    setEmpAdresse('');
    setEmpCongesAcquis('0');
    setEmpCongesPris('0');
    setErrorMessage(null);
    setShowEmployeeModal(true);
  };

  const openEditEmployeeModal = (emp: Employee) => {
    if (emp.id.startsWith('emp-')) {
      showToast('Créez d’abord un vrai employé pour enregistrer ses modifications en base.');
      return;
    }
    setEditingEmployeeId(emp.id);
    setEmpMatricule(emp.matricule || '');
    setEmpCivilite(emp.civilite || 'M.');
    setNom(emp.nom || '');
    setPoste(emp.poste || '');
    setDateEmbauche(emp.dateEmbauche ? emp.dateEmbauche.slice(0, 10) : '');
    setSalaireBase(String(emp.salaireBase ?? ''));
    setNumeroCNSS(emp.numeroCNSS || '');
    setEmpNiveau(emp.niveau || '');
    setEmpCoefficient(emp.coefficient || '');
    setEmpIndice(emp.indice || '0');
    setEmpCategorie(emp.categorie || '');
    setEmpDepartement(emp.departement || '');
    setEmpQualification(emp.qualification || '');
    setEmpHoraire(String(emp.horaire ?? 30));
    setEmpConvention(emp.conventionCollective || 'CCN CONVENTION COLLECTIVE DU COMMERCE');
    setEmpModePaiement(emp.modePaiement || 'Virement');
    setEmpAdresse(emp.adresse || '');
    setEmpCongesAcquis(String(emp.congesAcquis ?? 0));
    setEmpCongesPris(String(emp.congesPris ?? 0));
    setErrorMessage(null);
    setShowEmployeeModal(true);
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const payload = {
      matricule: empMatricule.trim() || undefined,
      civilite: empCivilite,
      nom,
      poste,
      dateEmbauche,
      salaireBase: Number(salaireBase) || 0,
      numeroCNSS: numeroCNSS.trim() || undefined,
      niveau: empNiveau.trim() || undefined,
      coefficient: empCoefficient.trim() || undefined,
      indice: empIndice.trim() || undefined,
      categorie: empCategorie.trim() || undefined,
      departement: empDepartement.trim() || undefined,
      qualification: empQualification.trim() || undefined,
      horaire: Number(empHoraire) || 30,
      conventionCollective: empConvention.trim() || undefined,
      modePaiement: empModePaiement,
      adresse: empAdresse.trim() || undefined,
      congesAcquis: Number(empCongesAcquis) || 0,
      congesPris: Number(empCongesPris) || 0,
    };
    try {
      if (editingEmployeeId) {
        await api.updateEmployee(editingEmployeeId, payload);
        showToast('Fiche employé mise à jour.');
      } else {
        await api.createEmployee(payload);
        showToast('Employé enregistré.');
      }
      loadAll();
      setShowEmployeeModal(false);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "Erreur lors de l'enregistrement de l'employé",
      );
    }
  };

  const handleCreateBulletin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bulletinEmployeeId) return;
    setErrorMessage(null);
    try {
      const created = await api.createBulletin({
        employeeId: bulletinEmployeeId,
        periodYear,
        periodMonth,
        nombreJours: Number(bNombreJours) || 30,
        heuresTravaillees: Number(bNombreJours) || 30,
        heuresSup: Number(bHeuresSup) || 0,
        avantagesEnNature: Number(bAvantagesNature) || 0,
        primeAnciennete: Number(bPrimeAnciennete) || 0,
        heuresSupplementairesForfait: Number(bHeuresSupForfait) || 0,
        indemniteRepresentation: Number(bIndRepresentation) || 0,
        indemniteTransport: Number(bIndTransport) || 0,
        indemniteLogement: Number(bIndLogement) || 0,
        primeRisque: Number(bPrimeRisque) || 0,
        primesImposables: Number(primesImposables) || 0,
        primesNonImposables: Number(primesNonImposables) || 0,
        taxeDeveloppementLocal: Number(bTdl) || 0,
        redevanceAudioVisuelle: Number(bRav) || 0,
        cacIrpp: Number(bCacIrpp) || 0,
        creditFoncierSalarial: Number(bCreditFoncier) || 0,
        avanceSalaire: Number(bAvanceSalaire) || 0,
        indemniteCompensatricePreavis: Number(bIndCompPreavis) || 0,
        acompteSalaire: Number(bAcompteSalaire) || 0,
        modePaiement: bModePaiement,
        datePaiement: bDatePaiement || undefined,
        commentaire: bCommentaire.trim() || undefined,
      });
      loadAll();
      setShowBulletinModal(false);
      setSelectedBulletinForDoc(created);
      setShowPayslipDocModal(true);
      showToast('Bulletin de paie généré avec succès.');
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : 'Erreur lors de la génération du bulletin');
    }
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

  const handleDownloadBulletinPdf = async (bulletin: BulletinPaie) => {
    if (bulletin.id.startsWith('demo-')) {
      showToast('Aperçu modèle : utilisez « Imprimer / Enregistrer en PDF » ou générez un bulletin réel pour le PDF serveur.');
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
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Erreur lors de l'enregistrement des paramètres");
    }
  };

  const selectedEmployeeForDoc = selectedBulletinForDoc
    ? employees.find((e) => e.id === selectedBulletinForDoc.employeeId) || null
    : null;

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-2xl border border-white/10 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-semibold">{toastMessage}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl p-6 border border-[#EDE9FE] shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-rose-700 flex items-center justify-center flex-shrink-0 shadow-lg">
            <Users className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-extrabold uppercase tracking-wider text-[#1E1060]">Paie</h2>
            <div className="text-xs text-slate-600 font-medium mt-1">
              Bulletins de paie conformes (format A4 officiel avec rubriques, cotisations salariales/patronales et cumuls)
            </div>
          </div>
        </div>
      </div>

      {!settingsConfigured && (
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-800">
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>
            Configurez d'abord vos taux de cotisations et vos tranches d'impôt dans l'onglet « Paramètres de paie » avant de générer un bulletin réel.
          </span>
        </div>
      )}

      <div className="flex items-center gap-2 bg-white p-3 rounded-2xl border border-[#EDE9FE] shadow-sm">
        {(['employes', 'bulletins', 'parametres'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              tab === t ? 'bg-[#6B4EFF] text-white shadow-md' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t === 'employes' ? 'Employés' : t === 'bulletins' ? 'Bulletins' : 'Paramètres de paie'}
          </button>
        ))}
      </div>

      {errorMessage && (
        <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg p-3">{errorMessage}</div>
      )}

      {tab === 'employes' && (
        <div className="bg-white rounded-xl border border-[#EDE9FE] shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EDE9FE] flex items-center justify-between">
            <span className="text-sm font-bold text-[#1E1060]">Registre du personnel</span>
            <button
              onClick={openCreateEmployeeModal}
              className="flex items-center gap-2 px-4 py-2 bg-[#6B4EFF] hover:bg-[#5538E0] text-white rounded-xl text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Nouvel employé
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-[#EDE9FE] text-left text-[10px] uppercase tracking-wider text-slate-600 font-bold">
                  <th className="px-4 py-3">Matricule</th>
                  <th className="px-4 py-3">Salarié</th>
                  <th className="px-4 py-3">Emploi / Cat.</th>
                  <th className="px-4 py-3">N° CNPS/CNSS</th>
                  <th className="px-4 py-3">Embauche</th>
                  <th className="px-4 py-3 text-right">Salaire de base</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500 italic">
                      Aucun employé enregistré.
                    </td>
                  </tr>
                )}
                {employees.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-mono text-slate-600">{e.matricule}</td>
                    <td className="px-4 py-3 font-bold text-slate-800">
                      {e.civilite ? `${e.civilite} ` : ''}
                      {e.nom}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <div>{e.poste}</div>
                      {(e.categorie || e.departement) && (
                        <div className="text-[10px] text-slate-500">
                          {[e.categorie ? `Cat. ${e.categorie}` : '', e.departement || ''].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{e.numeroCNSS || '—'}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {new Date(e.dateEmbauche).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{formatMoney(e.salaireBase)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-1 rounded-full font-bold text-[10px] ${
                          e.statut === 'ACTIF' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {e.statut}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => openEditEmployeeModal(e)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700"
                      >
                        <Pencil className="w-3 h-3" /> Modifier
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'bulletins' && (
        <div className="bg-white rounded-xl border border-[#EDE9FE] shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-[#EDE9FE] flex items-center justify-between flex-wrap gap-2">
            <div>
              <span className="text-sm font-bold text-[#1E1060]">Bulletins de paie</span>
              {isUsingDemoData && (
                <span className="ml-2 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  Aperçu exemple (créez un employé et générez un bulletin réel)
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setSelectedBulletinForDoc(bulletins[0] || DEFAULT_DEMO_BULLETINS[0]);
                  setShowPayslipDocModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                <FileText className="w-4 h-4 text-emerald-700" />
                <span>Modèle Bulletin de Paie</span>
              </button>

              <button
                onClick={() => setShowBulletinModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-[#6B4EFF] hover:bg-[#5538E0] text-white rounded-xl text-xs font-bold shadow-sm"
              >
                <Plus className="w-4 h-4" /> Générer un bulletin
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-[#EDE9FE] text-left text-[10px] uppercase tracking-wider text-slate-600 font-bold">
                  <th className="px-4 py-3">Employé</th>
                  <th className="px-4 py-3">Période</th>
                  <th className="px-4 py-3 text-right">Brut</th>
                  <th className="px-4 py-3 text-right">Cotisations sal.</th>
                  <th className="px-4 py-3 text-right">IRPP</th>
                  <th className="px-4 py-3 text-right">Net à payer</th>
                  <th className="px-4 py-3">Statut</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {bulletins.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-500 italic">
                      Aucun bulletin généré.
                    </td>
                  </tr>
                )}
                {bulletins.map((b) => (
                  <tr key={b.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                    <td className="px-4 py-3 font-bold text-slate-800">{b.employeeName}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {MONTHS_FR[b.periodMonth - 1]} {b.periodYear}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{formatMoney(b.brut)}</td>
                    <td className="px-4 py-3 text-right font-mono text-rose-600">
                      -{formatMoney(b.totalCotisationsSalariales)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-rose-600">-{formatMoney(b.irpp)}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-emerald-700">
                      {formatMoney(b.net)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-1 rounded-full font-bold text-[10px] ${
                          b.status === 'VALIDE' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {b.status === 'VALIDE' ? 'Validé' : 'Brouillon'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setSelectedBulletinForDoc(b);
                            setShowPayslipDocModal(true);
                          }}
                          className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded-lg font-bold text-[10px] flex items-center gap-1 border border-emerald-300"
                        >
                          <Eye className="w-3 h-3 text-emerald-700" />
                          <span>Voir le bulletin</span>
                        </button>

                        {!b.id.startsWith('demo-') && (
                          <button
                            onClick={() => handleDownloadBulletinPdf(b)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg font-bold text-[10px] flex items-center gap-1"
                            title="Télécharger en PDF A4"
                          >
                            <Download className="w-3 h-3" /> PDF
                          </button>
                        )}

                        {b.status === 'BROUILLON' && !b.id.startsWith('demo-') && (
                          <button
                            onClick={() => handleValider(b.id)}
                            className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:underline"
                          >
                            <FileCheck className="w-3 h-3" /> Valider
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'parametres' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl p-6 border border-[#EDE9FE] shadow-sm space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-violet-600" />
                <h3 className="text-sm font-bold text-[#1E1060]">Paramètres de paie de l'entreprise</h3>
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

            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3 text-[11px] text-amber-800">
              <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              <span>
                Les modèles pré-remplis sont indicatifs — vérifiez et ajustez chaque taux avec votre expert-comptable ou la CNSS/CNPS locale avant la première paie réelle.
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                SMIG (salaire minimum, {company?.currency || 'XAF'} — informatif)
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
              {settingsSaved && <span className="text-xs text-emerald-600 font-bold">Paramètres enregistrés ✓</span>}
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL CRÉATION / MODIFICATION EMPLOYÉ (TOUS LES CHAMPS DU BULLETIN) ── */}
      {showEmployeeModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-2xl max-h-[92vh] overflow-y-auto space-y-4 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900">
              {editingEmployeeId ? 'Modifier la fiche salarié' : 'Nouvel employé'}
            </h3>
            <form onSubmit={handleSaveEmployee} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Civilité</label>
                  <select
                    value={empCivilite}
                    onChange={(e) => setEmpCivilite(e.target.value)}
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="M.">M.</option>
                    <option value="Mme">Mme</option>
                    <option value="Mlle">Mlle</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Nom & Prénom(s) *</label>
                  <input
                    type="text"
                    value={nom}
                    onChange={(e) => setNom(e.target.value)}
                    required
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Matricule</label>
                  <input
                    type="text"
                    value={empMatricule}
                    onChange={(e) => setEmpMatricule(e.target.value)}
                    placeholder="Auto (ex: 137)"
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Emploi occupé *</label>
                  <input
                    type="text"
                    value={poste}
                    onChange={(e) => setPoste(e.target.value)}
                    required
                    placeholder="Ex: ATTACHEE DE DIRECTION"
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Département</label>
                  <input
                    type="text"
                    value={empDepartement}
                    onChange={(e) => setEmpDepartement(e.target.value)}
                    placeholder="Ex: Direction"
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">N° Sécurité Sociale (CNPS)</label>
                  <input
                    type="text"
                    value={numeroCNSS}
                    onChange={(e) => setNumeroCNSS(e.target.value)}
                    placeholder="Ex: 35310033850 /"
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Catégorie</label>
                  <input
                    type="text"
                    value={empCategorie}
                    onChange={(e) => setEmpCategorie(e.target.value)}
                    placeholder="Ex: 8"
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Niveau</label>
                  <input
                    type="text"
                    value={empNiveau}
                    onChange={(e) => setEmpNiveau(e.target.value)}
                    placeholder="Ex: 8"
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Coefficient</label>
                  <input
                    type="text"
                    value={empCoefficient}
                    onChange={(e) => setEmpCoefficient(e.target.value)}
                    placeholder="Ex: 3"
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Indice</label>
                  <input
                    type="text"
                    value={empIndice}
                    onChange={(e) => setEmpIndice(e.target.value)}
                    placeholder="0"
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Horaire (j/h)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={empHoraire}
                    onChange={(e) => setEmpHoraire(e.target.value)}
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date d'embauche *</label>
                  <input
                    type="date"
                    value={dateEmbauche}
                    onChange={(e) => setDateEmbauche(e.target.value)}
                    required
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Salaire mensuel de base ({company?.currency || 'XAF'}) *
                  </label>
                  <input
                    type="number"
                    value={salaireBase}
                    onChange={(e) => setSalaireBase(e.target.value)}
                    required
                    min="0"
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Qualification</label>
                  <input
                    type="text"
                    value={empQualification}
                    onChange={(e) => setEmpQualification(e.target.value)}
                    placeholder="Ex: Cadre"
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Convention collective (CCN)</label>
                  <input
                    type="text"
                    value={empConvention}
                    onChange={(e) => setEmpConvention(e.target.value)}
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mode de paiement</label>
                  <select
                    value={empModePaiement}
                    onChange={(e) => setEmpModePaiement(e.target.value)}
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="Virement">Virement</option>
                    <option value="Espèces">Espèces</option>
                    <option value="Chèque">Chèque</option>
                    <option value="Mobile Money">Mobile Money</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Adresse salarié</label>
                  <input
                    type="text"
                    value={empAdresse}
                    onChange={(e) => setEmpAdresse(e.target.value)}
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Congés acquis (j)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={empCongesAcquis}
                    onChange={(e) => setEmpCongesAcquis(e.target.value)}
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Congés pris (j)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={empCongesPris}
                    onChange={(e) => setEmpCongesPris(e.target.value)}
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              {errorMessage && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg p-3">
                  {errorMessage}
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEmployeeModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL GÉNÉRATION BULLETIN DE PAIE (RUBRIQUES COMPLÈTES) ── */}
      {showBulletinModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-2xl max-h-[92vh] overflow-y-auto space-y-4 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900">Générer un bulletin de paie</h3>
            <form onSubmit={handleCreateBulletin} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Employé *</label>
                  <select
                    value={bulletinEmployeeId}
                    onChange={(e) => {
                      setBulletinEmployeeId(e.target.value);
                      const found = employees.find((emp) => emp.id === e.target.value);
                      if (found) {
                        setBNombreJours(String(found.horaire ?? 30));
                        setBModePaiement(found.modePaiement || 'Virement');
                      }
                    }}
                    required
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  >
                    <option value="">— Sélectionner —</option>
                    {employees
                      .filter((e) => !e.id.startsWith('emp-'))
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.nom} ({e.matricule})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mois</label>
                  <select
                    value={periodMonth}
                    onChange={(e) => setPeriodMonth(Number(e.target.value))}
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  >
                    {MONTHS_FR.map((m, i) => (
                      <option key={m} value={i + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Année</label>
                  <select
                    value={periodYear}
                    onChange={(e) => setPeriodYear(Number(e.target.value))}
                    className="w-full glass-input rounded-lg px-3 py-2 text-xs"
                  >
                    {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowAdvancedRubriques((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
              >
                <span>Rubriques de gains, primes, retenues fiscales & avances</span>
                {showAdvancedRubriques ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showAdvancedRubriques && (
                <div className="space-y-4">
                  {/* Gains */}
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 mb-2">
                      Éléments de rémunération (Brut)
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Nombre (j/h)</label>
                        <input type="number" step="0.01" value={bNombreJours} onChange={(e) => setBNombreJours(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">15 · Prime d'Ancienneté</label>
                        <input type="number" min="0" value={bPrimeAnciennete} onChange={(e) => setBPrimeAnciennete(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">42 · Forfait Heures Sup.</label>
                        <input type="number" min="0" value={bHeuresSupForfait} onChange={(e) => setBHeuresSupForfait(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">80 · Ind. représentation</label>
                        <input type="number" min="0" value={bIndRepresentation} onChange={(e) => setBIndRepresentation(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">115 · Ind. transport</label>
                        <input type="number" min="0" value={bIndTransport} onChange={(e) => setBIndTransport(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">140 · Ind. logement</label>
                        <input type="number" min="0" value={bIndLogement} onChange={(e) => setBIndLogement(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">145 · Prime Risque</label>
                        <input type="number" min="0" value={bPrimeRisque} onChange={(e) => setBPrimeRisque(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Autres primes imposables</label>
                        <input type="number" min="0" value={primesImposables} onChange={(e) => setPrimesImposables(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Autres ind. non imposables</label>
                        <input type="number" min="0" value={primesNonImposables} onChange={(e) => setPrimesNonImposables(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                    </div>
                  </div>

                  {/* Taxes & retenues complémentaires */}
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-rose-800 mb-2">
                      Retenues fiscales & parafiscales complémentaires
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">500 · TDL</label>
                        <input type="number" min="0" value={bTdl} onChange={(e) => setBTdl(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">505 · Redev. Audio Vis.</label>
                        <input type="number" min="0" value={bRav} onChange={(e) => setBRav(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">530 · CAC / IRPP</label>
                        <input type="number" min="0" value={bCacIrpp} onChange={(e) => setBCacIrpp(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">535 · Crédit Foncier</label>
                        <input type="number" min="0" value={bCreditFoncier} onChange={(e) => setBCreditFoncier(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                    </div>
                  </div>

                  {/* Retenues sur Net & Paiement */}
                  <div>
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 mb-2">
                      Avances, acomptes & informations de règlement
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">1010 · Avance sur Salaire</label>
                        <input type="number" min="0" value={bAvanceSalaire} onChange={(e) => setBAvanceSalaire(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">1014 · Ind. Comp./préavis</label>
                        <input type="number" min="0" value={bIndCompPreavis} onChange={(e) => setBIndCompPreavis(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">1015 · Acompte sur Salaire</label>
                        <input type="number" min="0" value={bAcompteSalaire} onChange={(e) => setBAcompteSalaire(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Mode de paiement</label>
                        <select value={bModePaiement} onChange={(e) => setBModePaiement(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs">
                          <option value="Virement">Virement</option>
                          <option value="Espèces">Espèces</option>
                          <option value="Chèque">Chèque</option>
                          <option value="Mobile Money">Mobile Money</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Date de paiement</label>
                        <input type="date" value={bDatePaiement} onChange={(e) => setBDatePaiement(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Avantages en nature</label>
                        <input type="number" min="0" value={bAvantagesNature} onChange={(e) => setBAvantagesNature(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Heures sup. (nb)</label>
                        <input type="number" min="0" value={bHeuresSup} onChange={(e) => setBHeuresSup(e.target.value)} className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono" />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">Commentaire</label>
                        <input type="text" value={bCommentaire} onChange={(e) => setBCommentaire(e.target.value)} placeholder="Optionnel — affiché dans la zone Commentaire du bulletin" className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {errorMessage && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg p-3">
                  {errorMessage}
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBulletinModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!bulletinEmployeeId}
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold"
                >
                  Générer le bulletin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL APERÇU & IMPRESSION DU BULLETIN DE PAIE OFFICIEL ── */}
      {showPayslipDocModal && selectedBulletinForDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="bg-slate-100 rounded-2xl max-w-4xl w-full shadow-2xl border border-slate-300 flex flex-col max-h-[95vh] overflow-hidden">
            {/* Barre supérieure d'actions */}
            <div className="flex items-center justify-between px-5 py-3 bg-white border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#B7D3B7] text-slate-900 flex items-center justify-center font-bold border border-slate-400">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 uppercase tracking-wide">
                    Bulletin de Paie — {selectedBulletinForDoc.employeeName}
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

            {/* Feuille A4 du Bulletin de Paie */}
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
            <span className="text-slate-500 text-xs">à</span>
            <input
              type="number"
              value={b.max ?? ''}
              onChange={(e) => update(i, 'max', e.target.value)}
              placeholder="Max (vide = illimité)"
              className="w-32 glass-input rounded-lg px-2 py-1.5 text-xs font-mono"
            />
            <span className="text-slate-500 text-xs">taux</span>
            <input
              type="number"
              value={b.rate}
              onChange={(e) => update(i, 'rate', e.target.value)}
              placeholder="%"
              className="w-20 glass-input rounded-lg px-2 py-1.5 text-xs font-mono"
            />
            <span className="text-slate-500 text-xs">%</span>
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
            <span className="text-slate-500 text-xs">%</span>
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

export default PaieModule;
