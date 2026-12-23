import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronUp,
  Coins,
  CreditCard,
  FileText,
  Loader2,
  Sparkles,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  BulletinPaie,
  Company,
  CreateBulletinDto,
  Employee,
  PayrollContribution,
  PayrollTaxBracket,
} from '@financepro/shared';

interface GenerateBulletinModalProps {
  open: boolean;
  employees: Employee[];
  existingBulletins: BulletinPaie[];
  company: Company | null;
  defaultMonth?: number;
  defaultYear?: number;
  defaultEmployeeId?: string;
  onClose: () => void;
  onSubmit: (dto: CreateBulletinDto) => Promise<void>;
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

// ─── Helpers formatage & dates jj/mm/aaaa ─────────────────────────────────

function fmtInt(n: number): string {
  return Math.round(n || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function formatThousandsInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function parseAmount(formatted: string): number {
  const digits = formatted.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function maskFrDate(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function isoToFrDate(iso?: string): string {
  if (!iso) return '';
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return '';
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function parseFrDateToIso(fr: string): { iso: string | null; valid: boolean } {
  const trimmed = fr.trim();
  if (!trimmed) return { iso: null, valid: true };
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!m) return { iso: null, valid: false };
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return { iso: null, valid: false };
  }
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) {
    return { iso: null, valid: false };
  }
  return {
    iso: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    valid: true,
  };
}

function endOfMonthFr(year: number, month: number): string {
  const lastDay = new Date(year, month, 0).getDate();
  return `${String(lastDay).padStart(2, '0')}/${String(month).padStart(2, '0')}/${year}`;
}

function computeAncienneteYearsMonths(dateEmbauche?: string, year?: number, month?: number) {
  if (!dateEmbauche || !year || !month) return { years: 0, months: 0, label: '—' };
  const start = new Date(dateEmbauche);
  if (Number.isNaN(start.getTime())) return { years: 0, months: 0, label: '—' };
  const lastDay = new Date(year, month, 0).getDate();
  const end = new Date(year, month - 1, lastDay);
  let totalMonths = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  if (totalMonths < 0) totalMonths = 0;
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  return { years, months, label: `${years} an(s) et ${months} mois` };
}

// ─── Calculs live alignés backend + barèmes Cameroun / OHADA ──────────────

function computeProgressiveTax(taxableAmount: number, brackets: PayrollTaxBracket[]): number {
  if (taxableAmount <= 0 || !brackets?.length) return 0;
  let tax = 0;
  for (const b of brackets) {
    const upper = b.max ?? Infinity;
    const portion = Math.max(0, Math.min(taxableAmount, upper) - b.min);
    if (portion > 0) tax += (portion * b.rate) / 100;
  }
  return Math.round(tax);
}

function computeContribsTotal(baseAmount: number, contribs: PayrollContribution[]): number {
  if (!contribs?.length) return 0;
  return Math.round(
    contribs.reduce((sum, c) => {
      const base = c.ceiling !== undefined ? Math.min(baseAmount, c.ceiling) : baseAmount;
      return sum + (base * c.rate) / 100;
    }, 0),
  );
}

/** Barème indicatif TDL (Taxe de Développement Local — Cameroun, mensuel) */
function estimateTdlCameroon(salaireBase: number): number {
  if (salaireBase <= 62000) return 0;
  if (salaireBase <= 75000) return 250;
  if (salaireBase <= 100000) return 500;
  if (salaireBase <= 125000) return 750;
  if (salaireBase <= 150000) return 1000;
  if (salaireBase <= 200000) return 1250;
  if (salaireBase <= 250000) return 1500;
  if (salaireBase <= 300000) return 1750;
  if (salaireBase <= 400000) return 2000;
  if (salaireBase <= 500000) return 2250;
  return 2500;
}

/** Barème indicatif RAV (Redevance Audiovisuelle CRTV — Cameroun, mensuel) */
function estimateRavCameroon(brutTaxable: number): number {
  if (brutTaxable <= 50000) return 0;
  if (brutTaxable <= 100000) return 750;
  if (brutTaxable <= 200000) return 1950;
  if (brutTaxable <= 300000) return 3250;
  if (brutTaxable <= 400000) return 4550;
  if (brutTaxable <= 500000) return 5850;
  if (brutTaxable <= 600000) return 7150;
  if (brutTaxable <= 700000) return 8450;
  if (brutTaxable <= 800000) return 9750;
  if (brutTaxable <= 900000) return 11050;
  if (brutTaxable <= 1000000) return 12350;
  return 13000;
}

const FrDateField: React.FC<{
  value: string;
  onChange: (v: string) => void;
  hasError?: boolean;
}> = ({ value, onChange, hasError }) => {
  const pickerRef = useRef<HTMLInputElement>(null);
  const parsed = parseFrDateToIso(value);

  const openPicker = () => {
    const el = pickerRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // fallback
      }
    }
    el.focus();
    el.click();
  };

  return (
    <div className="relative">
      <input
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(maskFrDate(e.target.value))}
        placeholder="jj/mm/aaaa"
        maxLength={10}
        className={`w-full rounded-xl px-3 py-2 pr-8 text-xs font-mono border bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
          hasError
            ? 'border-rose-400 focus:ring-rose-200'
            : 'border-slate-200 focus:border-[#6B4EFF] focus:ring-[#6B4EFF]/20'
        }`}
      />
      <button
        type="button"
        onClick={openPicker}
        title="Choisir dans le calendrier"
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#6B4EFF]"
      >
        <Calendar className="w-3.5 h-3.5" />
      </button>
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={parsed.iso || ''}
        onChange={(e) => {
          if (e.target.value) onChange(isoToFrDate(e.target.value));
        }}
        className="sr-only"
      />
    </div>
  );
};

export const GenerateBulletinModal: React.FC<GenerateBulletinModalProps> = ({
  open,
  employees,
  existingBulletins,
  company,
  defaultMonth,
  defaultYear,
  defaultEmployeeId,
  onClose,
  onSubmit,
}) => {
  const now = new Date();
  const realEmployees = useMemo(() => employees.filter((e) => !e.id.startsWith('emp-')), [employees]);
  const currency = company?.currency || 'XAF';

  // 1. Salarié & Période
  const [employeeId, setEmployeeId] = useState('');
  const [periodMonth, setPeriodMonth] = useState(now.getMonth() + 1);
  const [periodYear, setPeriodYear] = useState(now.getFullYear());

  // 2. Gains (Rubriques 5 à 145)
  const [nombreJours, setNombreJours] = useState('30');
  const [primeAnciennete, setPrimeAnciennete] = useState('');
  const [primeAncienneteTaux, setPrimeAncienneteTaux] = useState('');
  const [heuresSupForfait, setHeuresSupForfait] = useState('');
  const [heuresSupNb, setHeuresSupNb] = useState('');
  const [indRepresentation, setIndRepresentation] = useState('');
  const [indTransport, setIndTransport] = useState('');
  const [indLogement, setIndLogement] = useState('');
  const [primeRisque, setPrimeRisque] = useState('');
  const [showExtraGains, setShowExtraGains] = useState(false);
  const [autresPrimesImp, setAutresPrimesImp] = useState('');
  const [autresIndNonImp, setAutresIndNonImp] = useState('');
  const [avantagesNature, setAvantagesNature] = useState('');

  // 3. Retenues fiscales complémentaires & Avances (500–535, 1010–1015)
  const [autoTaxesCameroon, setAutoTaxesCameroon] = useState(true);
  const [tdl, setTdl] = useState('');
  const [rav, setRav] = useState('');
  const [cacIrpp, setCacIrpp] = useState('');
  const [creditFoncier, setCreditFoncier] = useState('');
  const [showAvances, setShowAvances] = useState(false);
  const [avanceSalaire, setAvanceSalaire] = useState('');
  const [indCompPreavis, setIndCompPreavis] = useState('');
  const [acompteSalaire, setAcompteSalaire] = useState('');

  // 4. Paiement, Congés & Commentaire
  const [modePaiement, setModePaiement] = useState('Virement');
  const [datePaiementFr, setDatePaiementFr] = useState(() => endOfMonthFr(now.getFullYear(), now.getMonth() + 1));
  const [commentaire, setCommentaire] = useState('');
  const [showLeaveSection, setShowLeaveSection] = useState(false);
  const [congesAcquis, setCongesAcquis] = useState('0');
  const [congesPris, setCongesPris] = useState('0');
  const [reposAcquis, setReposAcquis] = useState('0');
  const [reposPris, setReposPris] = useState('0');
  const [congeDu1, setCongeDu1] = useState('');
  const [congeAu1, setCongeAu1] = useState('');
  const [congeDu2, setCongeDu2] = useState('');
  const [congeAu2, setCongeAu2] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const selectedEmployee = useMemo(
    () => realEmployees.find((e) => e.id === employeeId) || null,
    [realEmployees, employeeId],
  );

  // Réinitialise proprement à l'ouverture
  useEffect(() => {
    if (!open) return;
    setSubmitError(null);
    const targetMonth = defaultMonth || now.getMonth() + 1;
    const targetYear = defaultYear || now.getFullYear();
    setPeriodMonth(targetMonth);
    setPeriodYear(targetYear);
    if (defaultEmployeeId) {
      setEmployeeId(defaultEmployeeId);
    } else if (!employeeId && realEmployees[0]) {
      setEmployeeId(realEmployees[0].id);
    }
    setDatePaiementFr(endOfMonthFr(targetYear, targetMonth));
  }, [open, realEmployees, defaultMonth, defaultYear, defaultEmployeeId]);

  // Met à jour la date de paiement à la fin du mois sélectionné
  useEffect(() => {
    setDatePaiementFr(endOfMonthFr(periodYear, periodMonth));
  }, [periodYear, periodMonth]);

  // Synchronise les valeurs par défaut du salarié sélectionné
  useEffect(() => {
    if (!selectedEmployee) return;
    setNombreJours(String(selectedEmployee.horaire ?? 30));
    setModePaiement(selectedEmployee.modePaiement || 'Virement');
    setCongesAcquis(String(selectedEmployee.congesAcquis ?? 0));
    setCongesPris(String(selectedEmployee.congesPris ?? 0));
    setReposAcquis(String(selectedEmployee.reposCompAcquis ?? 0));
    setReposPris(String(selectedEmployee.reposCompPris ?? 0));
  }, [selectedEmployee]);

  const anciennete = useMemo(
    () => computeAncienneteYearsMonths(selectedEmployee?.dateEmbauche, periodYear, periodMonth),
    [selectedEmployee?.dateEmbauche, periodYear, periodMonth],
  );

  const suggestedAncienneteRate = anciennete.years >= 2 ? Math.min(anciennete.years * 2, 30) : 0;

  const applyAutoPrimeAnciennete = () => {
    if (!selectedEmployee) return;
    const base = Number(selectedEmployee.salaireBase) || 0;
    const rate = suggestedAncienneteRate;
    const amt = Math.round((base * rate) / 100);
    setPrimeAncienneteTaux(rate > 0 ? String(rate) : '');
    setPrimeAnciennete(amt > 0 ? formatThousandsInput(String(amt)) : '');
  };

  // ─── Calcul en direct fidèle au backend & au bulletin ─────────────────────
  const liveCalc = useMemo(() => {
    const salaireBase = Number(selectedEmployee?.salaireBase ?? 0);
    const pAnc = parseAmount(primeAnciennete);
    const hSupF = parseAmount(heuresSupForfait);
    const iRep = parseAmount(indRepresentation);
    const iTr = parseAmount(indTransport);
    const iLog = parseAmount(indLogement);
    const pRisq = parseAmount(primeRisque);
    const pAutresImp = parseAmount(autresPrimesImp);
    const pAutresNonImp = parseAmount(autresIndNonImp);

    const primesImp = pAnc + hSupF + iRep + iLog + pRisq + pAutresImp;
    const primesNonImp = iTr + pAutresNonImp;
    const brut = salaireBase + primesImp + primesNonImp;
    const assietteCotis = salaireBase + primesImp;

    const cotisSal = computeContribsTotal(assietteCotis, company?.payrollEmployeeContributions || []);
    const cotisPat = computeContribsTotal(assietteCotis, company?.payrollEmployerContributions || []);
    const salaireImposable = Math.max(0, assietteCotis - cotisSal);
    const irpp = computeProgressiveTax(salaireImposable, company?.payrollTaxBrackets || []);

    const autoTdl = selectedEmployee ? estimateTdlCameroon(salaireBase) : 0;
    const autoRav = selectedEmployee ? estimateRavCameroon(assietteCotis) : 0;
    const autoCac = Math.round(irpp * 0.1);
    const autoCf = Math.round(salaireImposable * 0.01);

    const effTdl = autoTaxesCameroon ? autoTdl : parseAmount(tdl);
    const effRav = autoTaxesCameroon ? autoRav : parseAmount(rav);
    const effCac = autoTaxesCameroon ? autoCac : parseAmount(cacIrpp);
    const effCf = autoTaxesCameroon ? autoCf : parseAmount(creditFoncier);

    const totalRetenuesSal = cotisSal + irpp + effTdl + effRav + effCac + effCf;
    const totalAvances =
      parseAmount(avanceSalaire) + parseAmount(indCompPreavis) + parseAmount(acompteSalaire);
    const netAPayer = Math.max(0, brut - totalRetenuesSal - totalAvances);

    return {
      salaireBase,
      brut,
      assietteCotis,
      cotisSal,
      cotisPat,
      salaireImposable,
      irpp,
      effTdl,
      effRav,
      effCac,
      effCf,
      totalRetenuesSal,
      totalAvances,
      netAPayer,
    };
  }, [
    selectedEmployee,
    primeAnciennete,
    heuresSupForfait,
    indRepresentation,
    indTransport,
    indLogement,
    primeRisque,
    autresPrimesImp,
    autresIndNonImp,
    company?.payrollEmployeeContributions,
    company?.payrollEmployerContributions,
    company?.payrollTaxBrackets,
    autoTaxesCameroon,
    tdl,
    rav,
    cacIrpp,
    creditFoncier,
    avanceSalaire,
    indCompPreavis,
    acompteSalaire,
  ]);

  // Synchronise les champs affichés quand le mode auto est actif
  useEffect(() => {
    if (!autoTaxesCameroon) return;
    setTdl(liveCalc.effTdl > 0 ? formatThousandsInput(String(liveCalc.effTdl)) : '');
    setRav(liveCalc.effRav > 0 ? formatThousandsInput(String(liveCalc.effRav)) : '');
    setCacIrpp(liveCalc.effCac > 0 ? formatThousandsInput(String(liveCalc.effCac)) : '');
    setCreditFoncier(liveCalc.effCf > 0 ? formatThousandsInput(String(liveCalc.effCf)) : '');
  }, [autoTaxesCameroon, liveCalc.effTdl, liveCalc.effRav, liveCalc.effCac, liveCalc.effCf]);

  const duplicateBulletin = useMemo(
    () =>
      Boolean(
        employeeId &&
          existingBulletins.some(
            (b) =>
              !b.id.startsWith('demo-') &&
              b.employeeId === employeeId &&
              b.periodYear === periodYear &&
              b.periodMonth === periodMonth,
          ),
      ),
    [employeeId, existingBulletins, periodYear, periodMonth],
  );

  const settingsConfigured = Boolean(
    company?.payrollTaxBrackets?.length &&
      company?.payrollEmployeeContributions &&
      company?.payrollEmployerContributions,
  );

  const paymentDateParsed = parseFrDateToIso(datePaiementFr);
  const paymentDateInvalid = datePaiementFr.trim().length > 0 && !paymentDateParsed.valid;

  const congeReste = Math.max(
    0,
    Math.round(((Number(congesAcquis) || 0) - (Number(congesPris) || 0)) * 100) / 100,
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!employeeId) {
      setSubmitError('Veuillez sélectionner un employé.');
      return;
    }
    if (duplicateBulletin) {
      setSubmitError(
        `Un bulletin existe déjà pour cet employé en ${MONTHS_FR[periodMonth - 1]} ${periodYear}.`,
      );
      return;
    }
    if (paymentDateInvalid) {
      setSubmitError('Veuillez saisir une date de paiement valide au format jj/mm/aaaa.');
      return;
    }

    const datesConges: Array<{ du?: string; au?: string }> = [];
    const d1 = parseFrDateToIso(congeDu1).iso;
    const a1 = parseFrDateToIso(congeAu1).iso;
    if (d1 || a1) datesConges.push({ du: d1 || undefined, au: a1 || undefined });
    const d2 = parseFrDateToIso(congeDu2).iso;
    const a2 = parseFrDateToIso(congeAu2).iso;
    if (d2 || a2) datesConges.push({ du: d2 || undefined, au: a2 || undefined });

    const dto: CreateBulletinDto = {
      employeeId,
      periodYear,
      periodMonth,
      nombreJours: Number(nombreJours) || Number(selectedEmployee?.horaire ?? 30),
      heuresTravaillees: Number(nombreJours) || Number(selectedEmployee?.horaire ?? 30),
      heuresSup: Number(heuresSupNb) || 0,
      avantagesEnNature: parseAmount(avantagesNature),
      primeAnciennete: parseAmount(primeAnciennete),
      primeAncienneteTaux: primeAncienneteTaux ? Number(primeAncienneteTaux) : undefined,
      heuresSupplementairesForfait: parseAmount(heuresSupForfait),
      indemniteRepresentation: parseAmount(indRepresentation),
      indemniteTransport: parseAmount(indTransport),
      indemniteLogement: parseAmount(indLogement),
      primeRisque: parseAmount(primeRisque),
      primesImposables: parseAmount(autresPrimesImp),
      primesNonImposables: parseAmount(autresIndNonImp),
      taxeDeveloppementLocal: liveCalc.effTdl,
      redevanceAudioVisuelle: liveCalc.effRav,
      cacIrpp: liveCalc.effCac,
      creditFoncierSalarial: liveCalc.effCf,
      avanceSalaire: parseAmount(avanceSalaire),
      indemniteCompensatricePreavis: parseAmount(indCompPreavis),
      acompteSalaire: parseAmount(acompteSalaire),
      modePaiement,
      datePaiement: paymentDateParsed.iso || undefined,
      commentaire: commentaire.trim() || undefined,
      congesAcquis: Number(congesAcquis) || 0,
      congesPris: Number(congesPris) || 0,
      congesReste: congeReste,
      reposCompAcquis: Number(reposAcquis) || 0,
      reposCompPris: Number(reposPris) || 0,
      reposCompReste: Math.max(0, (Number(reposAcquis) || 0) - (Number(reposPris) || 0)),
      datesConges: datesConges.length > 0 ? datesConges : undefined,
    };

    setSubmitting(true);
    try {
      await onSubmit(dto);
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || 'Erreur lors de la génération du bulletin.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const inputBase =
    'w-full rounded-xl px-3 py-2 text-xs border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#6B4EFF] focus:ring-2 focus:ring-[#6B4EFF]/20 transition-all';
  const moneyInput = `${inputBase} font-mono text-right`;
  const horaireUnitLabel = selectedEmployee?.horaireUnite === 'heures' ? 'heures/mois' : 'jours/mois';

  return (
    <div
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[93vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
        {/* ─── EN-TÊTE FIXE ─── */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80 shrink-0">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center border border-slate-400/50 text-slate-900 shrink-0"
              style={{ backgroundColor: '#B7D3B7' }}
            >
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-[#1E1060]">Générer un bulletin de paie</h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Rubriques alignées sur votre bulletin officiel A4 · Calcul du Net à Payer en direct
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ─── CORPS SCROLLABLE (4 SECTIONS ALIGNÉES AU BULLETIN) ─── */}
        <form id="melo-bulletin-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {!settingsConfigured && (
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl px-3.5 py-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Configurez d&apos;abord vos tranches IRPP et cotisations CNPS dans l&apos;onglet <strong>Paramètres de paie</strong> avant de générer un bulletin.
              </span>
            </div>
          )}

          {submitError && (
            <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl px-3.5 py-2.5 font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* ══ SECTION 1 : SALARIÉ & PÉRIODE ═══════════════════════════════ */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 pb-1.5 border-b border-slate-100">
              <UserCheck className="w-3.5 h-3.5 text-[#6B4EFF]" />
              <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                1. Salarié &amp; Période de paie
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Employé <span className="text-rose-600">*</span>
                </label>
                <select
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  required
                  className={inputBase}
                >
                  <option value="">— Sélectionner —</option>
                  {realEmployees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.matricule} · {e.nom}
                    </option>
                  ))}
                </select>
                {realEmployees.length === 0 && (
                  <p className="text-[10px] text-amber-700 font-semibold mt-1">
                    Créez d&apos;abord un salarié dans l&apos;onglet Employés.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mois</label>
                <select
                  value={periodMonth}
                  onChange={(e) => setPeriodMonth(Number(e.target.value))}
                  className={inputBase}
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
                  className={inputBase}
                >
                  {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {duplicateBulletin && (
              <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl px-3.5 py-2 font-semibold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Un bulletin existe déjà pour <strong>{selectedEmployee?.nom}</strong> en{' '}
                  {MONTHS_FR[periodMonth - 1]} {periodYear}.
                </span>
              </div>
            )}

            {/* Fiche synthétique du salarié (reprise de l'en-tête du bulletin) */}
            {selectedEmployee && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-500">Matricule &amp; Emploi</span>
                  <span className="font-bold text-slate-900 font-mono">{selectedEmployee.matricule}</span>
                  <span className="block text-[11px] text-slate-700 truncate">{selectedEmployee.poste}</span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-500">Ancienneté</span>
                  <span className="font-bold text-slate-900">{anciennete.label}</span>
                  <span className="block text-[10px] text-slate-500">
                    CNPS : {selectedEmployee.numeroCNSS || 'Non renseigné'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-500">Classification</span>
                  <span className="font-bold text-slate-900">
                    {selectedEmployee.categorie ? `Cat. ${selectedEmployee.categorie}` : 'Standard'}
                    {selectedEmployee.niveau ? ` · Niv. ${selectedEmployee.niveau}` : ''}
                  </span>
                  <span className="block text-[10px] text-slate-500 truncate">
                    {selectedEmployee.departement || selectedEmployee.qualification || '—'}
                  </span>
                </div>
                <div className="sm:text-right">
                  <span className="block text-[10px] uppercase font-bold text-emerald-800">5 · Salaire Mensuel</span>
                  <span className="font-extrabold text-sm font-mono text-emerald-800">
                    {fmtInt(Number(selectedEmployee.salaireBase))} {currency}
                  </span>
                  <span className="block text-[10px] text-slate-500">Base contrat</span>
                </div>
              </div>
            )}
          </section>

          {/* ══ SECTION 2 : GAINS & INDEMNITÉS (RUBRIQUES 5 À 145) ══════════ */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Coins className="w-3.5 h-3.5 text-emerald-700" />
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-900">
                  2. Gains &amp; Indemnités (Rubriques 5 à 145)
                </h4>
              </div>
              <span className="text-xs font-mono font-extrabold text-emerald-800">
                Total Brut : {fmtInt(liveCalc.brut)} {currency}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  5 · Base présence ({horaireUnitLabel})
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={nombreJours}
                    onChange={(e) => setNombreJours(e.target.value)}
                    className={`${inputBase} font-mono pr-20`}
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-500 pointer-events-none">
                    {horaireUnitLabel}
                  </span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">15 · Prime d&apos;Ancienneté</label>
                  {selectedEmployee && suggestedAncienneteRate > 0 && (
                    <button
                      type="button"
                      onClick={applyAutoPrimeAnciennete}
                      className="text-[10px] font-bold text-[#6B4EFF] hover:underline flex items-center gap-0.5"
                      title={`Appliquer ${suggestedAncienneteRate} % (${anciennete.years} ans d'ancienneté)`}
                    >
                      <Sparkles className="w-2.5 h-2.5" /> Auto ({suggestedAncienneteRate}%)
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={primeAnciennete}
                  onChange={(e) => {
                    setPrimeAnciennete(formatThousandsInput(e.target.value));
                    setPrimeAncienneteTaux('');
                  }}
                  placeholder="0"
                  className={moneyInput}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  42 · Forfait Heures Sup.
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={heuresSupForfait}
                  onChange={(e) => setHeuresSupForfait(formatThousandsInput(e.target.value))}
                  placeholder="0"
                  className={moneyInput}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  80 · Ind. de représentation
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={indRepresentation}
                  onChange={(e) => setIndRepresentation(formatThousandsInput(e.target.value))}
                  placeholder="0"
                  className={moneyInput}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">115 · Ind. de transport</label>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    Non imp.
                  </span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={indTransport}
                  onChange={(e) => setIndTransport(formatThousandsInput(e.target.value))}
                  placeholder="0"
                  className={moneyInput}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">140 · Ind. de logement</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={indLogement}
                  onChange={(e) => setIndLogement(formatThousandsInput(e.target.value))}
                  placeholder="0"
                  className={moneyInput}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">145 · Prime Risque</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={primeRisque}
                  onChange={(e) => setPrimeRisque(formatThousandsInput(e.target.value))}
                  placeholder="0"
                  className={moneyInput}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Heures sup. (nombre)</label>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={heuresSupNb}
                  onChange={(e) => setHeuresSupNb(e.target.value)}
                  placeholder="0"
                  className={`${inputBase} font-mono text-right`}
                />
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => setShowExtraGains((v) => !v)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 flex items-center justify-between"
                >
                  <span>Autres primes / Avantages</span>
                  {showExtraGains ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {showExtraGains && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Autres primes imposables</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={autresPrimesImp}
                    onChange={(e) => setAutresPrimesImp(formatThousandsInput(e.target.value))}
                    placeholder="0"
                    className={moneyInput}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Autres ind. non imposables</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={autresIndNonImp}
                    onChange={(e) => setAutresIndNonImp(formatThousandsInput(e.target.value))}
                    placeholder="0"
                    className={moneyInput}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Avantages en nature</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={avantagesNature}
                    onChange={(e) => setAvantagesNature(formatThousandsInput(e.target.value))}
                    placeholder="0"
                    className={moneyInput}
                  />
                </div>
              </div>
            )}
          </section>

          {/* ══ SECTION 3 : COTISATIONS, RETENUES FISCALES & AVANCES ════════ */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between flex-wrap gap-2 pb-1.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Calculator className="w-3.5 h-3.5 text-rose-700" />
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-rose-900">
                  3. Cotisations &amp; Retenues (Rubriques 500 à 555)
                </h4>
              </div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoTaxesCameroon}
                  onChange={(e) => setAutoTaxesCameroon(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-300 text-[#6B4EFF]"
                />
                Calcul auto Cameroun (TDL, RAV, CAC 10%, CF 1%)
              </label>
            </div>

            {/* Aperçu des cotisations calculées automatiquement depuis Paramètres de paie */}
            <div className="grid grid-cols-3 gap-2.5 text-[11px] bg-slate-50 border border-slate-200 rounded-xl p-3">
              <div>
                <span className="block text-[10px] text-slate-500 font-semibold">520 · Cotisations sal. (auto)</span>
                <span className="font-mono font-extrabold text-slate-900">
                  {fmtInt(liveCalc.cotisSal)} {currency}
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-500 font-semibold">525 · IRPP barème (auto)</span>
                <span className="font-mono font-extrabold text-slate-900">
                  {fmtInt(liveCalc.irpp)} {currency}
                </span>
              </div>
              <div className="text-right">
                <span className="block text-[10px] text-slate-500 font-semibold">540/555 · Part patronale</span>
                <span className="font-mono font-extrabold text-slate-900">
                  {fmtInt(liveCalc.cotisPat)} {currency}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">500 · TDL</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={tdl}
                  onChange={(e) => {
                    setAutoTaxesCameroon(false);
                    setTdl(formatThousandsInput(e.target.value));
                  }}
                  placeholder="0"
                  className={moneyInput}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">505 · Redev. Audio Vis.</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={rav}
                  onChange={(e) => {
                    setAutoTaxesCameroon(false);
                    setRav(formatThousandsInput(e.target.value));
                  }}
                  placeholder="0"
                  className={moneyInput}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">530 · CAC / IRPP (10%)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cacIrpp}
                  onChange={(e) => {
                    setAutoTaxesCameroon(false);
                    setCacIrpp(formatThousandsInput(e.target.value));
                  }}
                  placeholder="0"
                  className={moneyInput}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">535 · Crédit Foncier (1%)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={creditFoncier}
                  onChange={(e) => {
                    setAutoTaxesCameroon(false);
                    setCreditFoncier(formatThousandsInput(e.target.value));
                  }}
                  placeholder="0"
                  className={moneyInput}
                />
              </div>
            </div>

            {/* Accordéon Retenues sur Net (1010, 1014, 1015) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAvances((v) => !v)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-100/70"
              >
                <div className="flex items-center gap-2">
                  <Wallet className="w-3.5 h-3.5 text-slate-600" />
                  <span className="text-xs font-bold text-slate-800">
                    Retenues sur Net — Avances &amp; Acomptes (1010, 1014, 1015)
                  </span>
                  {liveCalc.totalAvances > 0 && (
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                      -{fmtInt(liveCalc.totalAvances)} {currency}
                    </span>
                  )}
                </div>
                {showAvances ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
              </button>

              {showAvances && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 border-t border-slate-200 bg-white">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">1010 · Avance sur Salaire</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={avanceSalaire}
                      onChange={(e) => setAvanceSalaire(formatThousandsInput(e.target.value))}
                      placeholder="0"
                      className={moneyInput}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">1014 · Ind. Comp./préavis</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={indCompPreavis}
                      onChange={(e) => setIndCompPreavis(formatThousandsInput(e.target.value))}
                      placeholder="0"
                      className={moneyInput}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">1015 · Acompte sur Salaire</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={acompteSalaire}
                      onChange={(e) => setAcompteSalaire(formatThousandsInput(e.target.value))}
                      placeholder="0"
                      className={moneyInput}
                    />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ══ SECTION 4 : PAIEMENT, CONGÉS & COMMENTAIRE ══════════════════ */}
          <section className="space-y-3.5">
            <div className="flex items-center gap-2 pb-1.5 border-b border-slate-100">
              <CreditCard className="w-3.5 h-3.5 text-[#6B4EFF]" />
              <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                4. Règlement, Congés &amp; Commentaire
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Mode de paiement</label>
                <select
                  value={modePaiement}
                  onChange={(e) => setModePaiement(e.target.value)}
                  className={inputBase}
                >
                  <option value="Virement">Virement</option>
                  <option value="Espèces">Espèces</option>
                  <option value="Chèque">Chèque</option>
                  <option value="Mobile Money">Mobile Money</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Date de paiement</label>
                <FrDateField
                  value={datePaiementFr}
                  onChange={setDatePaiementFr}
                  hasError={paymentDateInvalid}
                />
                {paymentDateInvalid && (
                  <p className="text-[10px] text-rose-600 font-semibold mt-1">Format jj/mm/aaaa requis.</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Commentaire du bulletin</label>
                <input
                  type="text"
                  value={commentaire}
                  onChange={(e) => setCommentaire(e.target.value)}
                  placeholder="Affiché dans la zone Commentaire"
                  className={inputBase}
                />
              </div>
            </div>

            {/* Accordéon Congés & Dates de congés (encadré milieu gauche du bulletin) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowLeaveSection((v) => !v)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-100/70"
              >
                <div className="flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5 text-slate-600" />
                  <span className="text-xs font-bold text-slate-800">
                    Congés, Repos comp. &amp; Dates de congés
                  </span>
                  <span className="text-[11px] text-slate-500">
                    — Acquis : {congesAcquis || 0} j · Reste : {congeReste} j
                  </span>
                </div>
                {showLeaveSection ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
              </button>

              {showLeaveSection && (
                <div className="p-4 border-t border-slate-200 bg-white space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Congés acquis (j)</label>
                      <input type="number" step="0.5" min="0" value={congesAcquis} onChange={(e) => setCongesAcquis(e.target.value)} className={`${inputBase} font-mono`} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Congés pris (j)</label>
                      <input type="number" step="0.5" min="0" value={congesPris} onChange={(e) => setCongesPris(e.target.value)} className={`${inputBase} font-mono`} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Repos comp. acquis</label>
                      <input type="number" step="0.5" min="0" value={reposAcquis} onChange={(e) => setReposAcquis(e.target.value)} className={`${inputBase} font-mono`} />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Repos comp. pris</label>
                      <input type="number" step="0.5" min="0" value={reposPris} onChange={(e) => setReposPris(e.target.value)} className={`${inputBase} font-mono`} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Congé 1 · du</label>
                      <FrDateField value={congeDu1} onChange={setCongeDu1} />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Congé 1 · au</label>
                      <FrDateField value={congeAu1} onChange={setCongeAu1} />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Congé 2 · du</label>
                      <FrDateField value={congeDu2} onChange={setCongeDu2} />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Congé 2 · au</label>
                      <FrDateField value={congeAu2} onChange={setCongeAu2} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </form>

        {/* ─── BANDEAU RÉCAPITULATIF EN DIRECT + BARRE D'ACTION FIXE ─── */}
        <div className="border-t border-slate-200 bg-slate-50 shrink-0">
          {/* Synthèse temps réel alignée sur le pied du bulletin */}
          <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-slate-200 text-xs">
            <div className="px-4 py-2 border-r border-slate-200">
              <span className="block text-[10px] font-bold uppercase text-slate-500">Total Brut</span>
              <span className="font-mono font-extrabold text-slate-900">
                {fmtInt(liveCalc.brut)} {currency}
              </span>
            </div>
            <div className="px-4 py-2 sm:border-r border-slate-200">
              <span className="block text-[10px] font-bold uppercase text-slate-500">Net Imposable</span>
              <span className="font-mono font-bold text-slate-800">
                {fmtInt(liveCalc.salaireImposable)} {currency}
              </span>
            </div>
            <div className="px-4 py-2 border-r border-t sm:border-t-0 border-slate-200">
              <span className="block text-[10px] font-bold uppercase text-rose-700">Total Cotisations</span>
              <span className="font-mono font-bold text-rose-700">
                -{fmtInt(liveCalc.totalRetenuesSal)} {currency}
              </span>
            </div>
            <div
              className="px-4 py-2 border-t sm:border-t-0 border-slate-200"
              style={{ backgroundColor: '#D9EAD9' }}
            >
              <span className="block text-[10px] font-extrabold uppercase text-slate-800">NET À PAYER</span>
              <span className="font-mono font-black text-sm text-slate-950">
                {fmtInt(liveCalc.netAPayer)} {currency}
              </span>
            </div>
          </div>

          {/* Boutons */}
          <div className="px-6 py-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold"
            >
              Annuler
            </button>
            <button
              type="submit"
              form="melo-bulletin-form"
              disabled={submitting || !employeeId || duplicateBulletin || paymentDateInvalid}
              className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-sm"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Générer le bulletin
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
