import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSignature,
  HelpCircle,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  UserCheck,
  X,
} from 'lucide-react';
import { CreateEmployeeDto, Employee } from '@financepro/shared';
import { api } from '../services/api';

interface EmployeeFormModalProps {
  open: boolean;
  editingEmployee: Employee | null;
  existingEmployees: Employee[];
  currency: string;
  onClose: () => void;
  onSubmit: (dto: CreateEmployeeDto, editingId: string | null) => Promise<void>;
}

const CCN_OPTIONS = [
  'CCN CONVENTION COLLECTIVE DU COMMERCE',
  'CCN INDUSTRIES DE TRANSFORMATION',
  'CCN BANQUES ET ÉTABLISSEMENTS FINANCIERS',
  'CCN BÂTIMENT ET TRAVAUX PUBLICS (BTP)',
  'CCN TRANSPORTS ROUTIERS ET LOGISTIQUE',
  'CCN HÔTELLERIE, RESTAURATION ET TOURISME',
  'CCN AGRICULTURE, FORÊTS ET ACTIVITÉS CONNEXES',
  'AUTRE',
];

const CCN_CATEGORY_PRESETS: Array<{
  label: string;
  categorie: string;
  niveau: string;
  coefficient: string;
  indice: string;
  qualification: string;
}> = [
  { label: 'Cat. 4 · Employé qualifié', categorie: '4', niveau: 'A', coefficient: '150', indice: '150', qualification: 'Employé qualifié' },
  { label: 'Cat. 6 · Technicien / Assistant', categorie: '6', niveau: 'B', coefficient: '210', indice: '210', qualification: 'Technicien' },
  { label: 'Cat. 8 · Agent de maîtrise', categorie: '8', niveau: 'C', coefficient: '300', indice: '300', qualification: 'Agent de maîtrise' },
  { label: 'Cat. 10 · Cadre', categorie: '10', niveau: 'A', coefficient: '420', indice: '420', qualification: 'Cadre' },
  { label: 'Cat. 12 · Cadre supérieur', categorie: '12', niveau: 'B', coefficient: '550', indice: '550', qualification: 'Cadre supérieur' },
];

// ─── Helpers Date jj/mm/aaaa <-> YYYY-MM-DD ─────────────────────────────────

function isoToFrDate(iso?: string): string {
  if (!iso) return '';
  const clean = iso.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length !== 3) return '';
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function maskFrDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function parseFrDateToIso(fr: string): { iso: string | null; valid: boolean } {
  const trimmed = fr.trim();
  if (!trimmed) return { iso: null, valid: true };
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (!match) return { iso: null, valid: false };
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1920 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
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

function formatThousands(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function parseSalaryDigits(formatted: string): number {
  const digits = formatted.replace(/\D/g, '');
  return digits ? Number(digits) : 0;
}

function computeLocalNextMatricule(existingEmployees: Employee[], offset = 0): string {
  const year = new Date().getFullYear();
  const prefix = `EMP-${year}-`;
  const realEmployees = existingEmployees.filter((e) => !e.id.startsWith('emp-'));
  const used = new Set(realEmployees.map((e) => (e.matricule || '').trim().toUpperCase()));

  let maxNum = 0;
  for (const emp of realEmployees) {
    const m = /^EMP-\d{4}-(\d+)$/i.exec((emp.matricule || '').trim());
    if (m) {
      const n = Number(m[1]);
      if (n > maxNum) maxNum = n;
    }
  }

  let seq = maxNum + 1 + offset;
  let candidate = `${prefix}${String(seq).padStart(4, '0')}`;
  while (used.has(candidate.toUpperCase())) {
    seq += 1;
    candidate = `${prefix}${String(seq).padStart(4, '0')}`;
  }
  return candidate;
}

const FrDateInput: React.FC<{
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  required?: boolean;
  hasError?: boolean;
  id?: string;
}> = ({ value, onChange, placeholder = 'jj/mm/aaaa', required, hasError, id }) => {
  const hiddenPickerRef = useRef<HTMLInputElement>(null);
  const parsed = parseFrDateToIso(value);

  const openPicker = () => {
    const el = hiddenPickerRef.current;
    if (!el) return;
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker();
        return;
      } catch {
        // fallback below
      }
    }
    el.focus();
    el.click();
  };

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(e) => onChange(maskFrDateInput(e.target.value))}
        placeholder={placeholder}
        required={required}
        maxLength={10}
        className={`w-full rounded-xl px-3 py-2 pr-9 text-xs font-mono border bg-white text-slate-900 focus:outline-none focus:ring-2 transition-all ${
          hasError
            ? 'border-rose-400 focus:ring-rose-200'
            : 'border-slate-200 focus:border-[#6B4EFF] focus:ring-[#6B4EFF]/20'
        }`}
      />
      <button
        type="button"
        onClick={openPicker}
        title="Choisir dans le calendrier"
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#6B4EFF] transition-colors"
      >
        <Calendar className="w-3.5 h-3.5" />
      </button>
      <input
        ref={hiddenPickerRef}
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

export const EmployeeFormModal: React.FC<EmployeeFormModalProps> = ({
  open,
  editingEmployee,
  existingEmployees,
  currency,
  onClose,
  onSubmit,
}) => {
  // 1. Identité & Sécurité sociale
  const [civilite, setCivilite] = useState('M.');
  const [nom, setNom] = useState('');
  const [autoMatricule, setAutoMatricule] = useState(true);
  const [matricule, setMatricule] = useState('');
  const [autoPreviewMatricule, setAutoPreviewMatricule] = useState('');
  const [loadingAutoMatricule, setLoadingAutoMatricule] = useState(false);
  const [regenCount, setRegenCount] = useState(0);
  const [numeroCNSS, setNumeroCNSS] = useState('');
  const [dateNaissanceFr, setDateNaissanceFr] = useState('');

  // 2. Poste & Affectation (+ Paramètres avancés)
  const [poste, setPoste] = useState('');
  const [departement, setDepartement] = useState('');
  const [qualification, setQualification] = useState('');
  const [showAdvancedPayroll, setShowAdvancedPayroll] = useState(false);
  const [categorie, setCategorie] = useState('');
  const [niveau, setNiveau] = useState('');
  const [coefficient, setCoefficient] = useState('');
  const [indice, setIndice] = useState('');
  const [horaireUnite, setHoraireUnite] = useState<'jours' | 'heures'>('jours');
  const [horaire, setHoraire] = useState('30');

  // 3. Contrat & Rémunération
  const [typeContrat, setTypeContrat] = useState<'CDI' | 'CDD' | 'STAGE'>('CDI');
  const [dateEmbaucheFr, setDateEmbaucheFr] = useState('');
  const [dateFinContratFr, setDateFinContratFr] = useState('');
  const [salaireFormatted, setSalaireFormatted] = useState('');
  const [ccnSelect, setCcnSelect] = useState(CCN_OPTIONS[0]);
  const [ccnCustom, setCcnCustom] = useState('');
  const [modePaiement, setModePaiement] = useState('Virement');

  // 4. Coordonnées & Congés (Reprise d'ancienneté)
  const [adresse, setAdresse] = useState('');
  const [hasPriorLeave, setHasPriorLeave] = useState(false);
  const [congesAcquis, setCongesAcquis] = useState('0');
  const [congesPris, setCongesPris] = useState('0');

  // UI state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [batchSuccessMsg, setBatchSuccessMsg] = useState<string | null>(null);
  const [showSalaryTip, setShowSalaryTip] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const fetchNextAutoMatricule = async (bumpOffset = 0) => {
    const localFallback = computeLocalNextMatricule(existingEmployees, bumpOffset);
    setAutoPreviewMatricule(localFallback);
    setLoadingAutoMatricule(true);
    try {
      const res = await api.getNextEmployeeMatricule();
      if (res?.matricule) {
        if (bumpOffset === 0) {
          setAutoPreviewMatricule(res.matricule);
        } else {
          // Si l'utilisateur clique sur Régénérer, on propose le numéro suivant disponible
          const m = /^(EMP-\d{4}-)(\d+)$/i.exec(res.matricule);
          if (m) {
            const nextNum = Number(m[2]) + bumpOffset;
            setAutoPreviewMatricule(`${m[1]}${String(nextNum).padStart(4, '0')}`);
          } else {
            setAutoPreviewMatricule(res.matricule);
          }
        }
      }
    } catch {
      // garde le localFallback déjà affiché
    } finally {
      setLoadingAutoMatricule(false);
    }
  };

  const resetForCreate = () => {
    setCivilite('M.');
    setNom('');
    setAutoMatricule(true);
    setMatricule('');
    setRegenCount(0);
    setNumeroCNSS('');
    setDateNaissanceFr('');
    setPoste('');
    setDepartement('');
    setQualification('');
    setShowAdvancedPayroll(false);
    setCategorie('');
    setNiveau('');
    setCoefficient('');
    setIndice('');
    setHoraireUnite('jours');
    setHoraire('30');
    setTypeContrat('CDI');
    setDateEmbaucheFr('');
    setDateFinContratFr('');
    setSalaireFormatted('');
    setCcnSelect(CCN_OPTIONS[0]);
    setCcnCustom('');
    setModePaiement('Virement');
    setAdresse('');
    setHasPriorLeave(false);
    setCongesAcquis('0');
    setCongesPris('0');
    setSubmitError(null);
  };

  useEffect(() => {
    if (!open) return;
    setBatchSuccessMsg(null);
    setSubmitError(null);

    if (editingEmployee) {
      setCivilite(editingEmployee.civilite || 'M.');
      setNom(editingEmployee.nom || '');
      setAutoMatricule(false);
      setMatricule(editingEmployee.matricule || '');
      setNumeroCNSS(editingEmployee.numeroCNSS || '');
      setDateNaissanceFr(isoToFrDate(editingEmployee.dateNaissance));
      setPoste(editingEmployee.poste || '');
      setDepartement(editingEmployee.departement || '');
      setQualification(editingEmployee.qualification || '');

      const hasAdv = Boolean(
        editingEmployee.categorie ||
          editingEmployee.niveau ||
          editingEmployee.coefficient ||
          (editingEmployee.indice && editingEmployee.indice !== '0'),
      );
      setShowAdvancedPayroll(hasAdv);
      setCategorie(editingEmployee.categorie || '');
      setNiveau(editingEmployee.niveau || '');
      setCoefficient(editingEmployee.coefficient || '');
      setIndice(editingEmployee.indice && editingEmployee.indice !== '0' ? editingEmployee.indice : '');
      const unit = editingEmployee.horaireUnite === 'heures' ? 'heures' : 'jours';
      setHoraireUnite(unit);
      setHoraire(String(editingEmployee.horaire ?? (unit === 'heures' ? 173.33 : 30)));

      const tc = editingEmployee.typeContrat;
      setTypeContrat(tc === 'CDD' || tc === 'STAGE' ? tc : 'CDI');
      setDateEmbaucheFr(isoToFrDate(editingEmployee.dateEmbauche));
      setDateFinContratFr(isoToFrDate(editingEmployee.dateFinContrat));
      setSalaireFormatted(
        editingEmployee.salaireBase ? formatThousands(String(Math.round(Number(editingEmployee.salaireBase)))) : '',
      );

      const savedCcn = editingEmployee.conventionCollective || CCN_OPTIONS[0];
      if (CCN_OPTIONS.includes(savedCcn)) {
        setCcnSelect(savedCcn);
        setCcnCustom('');
      } else {
        setCcnSelect('AUTRE');
        setCcnCustom(savedCcn);
      }
      setModePaiement(editingEmployee.modePaiement || 'Virement');
      setAdresse(editingEmployee.adresse || '');

      const acq = Number(editingEmployee.congesAcquis ?? 0);
      const pris = Number(editingEmployee.congesPris ?? 0);
      setHasPriorLeave(acq > 0 || pris > 0);
      setCongesAcquis(String(acq));
      setCongesPris(String(pris));
    } else {
      resetForCreate();
      fetchNextAutoMatricule(0);
    }
  }, [open, editingEmployee]);

  // ─── Validations en direct ─────────────────────────────────────────────────
  const effectiveCcn = ccnSelect === 'AUTRE' ? ccnCustom.trim() : ccnSelect;
  const salaryValue = parseSalaryDigits(salaireFormatted);

  const duplicateMatricule = useMemo(() => {
    if (autoMatricule) return false;
    const trimmed = matricule.trim().toLowerCase();
    if (!trimmed) return false;
    return existingEmployees.some(
      (e) =>
        e.id !== editingEmployee?.id &&
        !e.id.startsWith('emp-') &&
        (e.matricule || '').trim().toLowerCase() === trimmed,
    );
  }, [autoMatricule, matricule, existingEmployees, editingEmployee]);

  const cnpsDigits = numeroCNSS.replace(/\D/g, '');
  const cnpsInvalid = numeroCNSS.trim().length > 0 && (cnpsDigits.length < 11 || cnpsDigits.length > 13);

  const embaucheParsed = parseFrDateToIso(dateEmbaucheFr);
  const embaucheInvalid = dateEmbaucheFr.trim().length > 0 && !embaucheParsed.valid;
  const todayIso = new Date().toISOString().slice(0, 10);
  const embaucheIsFuture = Boolean(embaucheParsed.iso && embaucheParsed.iso > todayIso);

  const naissanceParsed = parseFrDateToIso(dateNaissanceFr);
  const naissanceInvalid = dateNaissanceFr.trim().length > 0 && !naissanceParsed.valid;

  const finContratParsed = parseFrDateToIso(dateFinContratFr);
  const finContratInvalid =
    typeContrat !== 'CDI' &&
    dateFinContratFr.trim().length > 0 &&
    (!finContratParsed.valid || Boolean(embaucheParsed.iso && finContratParsed.iso && finContratParsed.iso < embaucheParsed.iso));

  const salaryInvalid = salaireFormatted.trim().length > 0 && salaryValue <= 0;

  const indiceWarning =
    Boolean(effectiveCcn && categorie.trim()) && (!indice.trim() || Number(indice) === 0);

  const remainingLeave = Math.max(
    0,
    Math.round(((Number(congesAcquis) || 0) - (Number(congesPris) || 0)) * 100) / 100,
  );

  const hasBlockingErrors =
    !nom.trim() ||
    !poste.trim() ||
    !embaucheParsed.iso ||
    salaryValue <= 0 ||
    !effectiveCcn ||
    !modePaiement ||
    duplicateMatricule ||
    cnpsInvalid ||
    embaucheInvalid ||
    naissanceInvalid ||
    finContratInvalid;

  const applyCategoryPreset = (preset: (typeof CCN_CATEGORY_PRESETS)[number]) => {
    setCategorie(preset.categorie);
    setNiveau(preset.niveau);
    setCoefficient(preset.coefficient);
    setIndice(preset.indice);
    if (!qualification.trim()) {
      setQualification(preset.qualification);
    }
  };

  const handleSave = async (keepOpenForNext: boolean) => {
    setSubmitError(null);
    setBatchSuccessMsg(null);

    if (!nom.trim() || !poste.trim()) {
      setSubmitError("Veuillez renseigner le nom complet et l'emploi occupé.");
      return;
    }
    if (!embaucheParsed.iso) {
      setSubmitError("Veuillez saisir une date d'embauche valide au format jj/mm/aaaa.");
      return;
    }
    if (salaryValue <= 0) {
      setSubmitError('Le salaire mensuel de base doit être strictement supérieur à 0.');
      return;
    }
    if (!effectiveCcn) {
      setSubmitError('Veuillez indiquer la Convention collective (CCN).');
      return;
    }
    if (duplicateMatricule) {
      setSubmitError(`Le matricule « ${matricule.trim()} » est déjà attribué à un autre salarié.`);
      return;
    }
    if (cnpsInvalid) {
      setSubmitError('Le numéro CNPS doit contenir entre 11 et 13 chiffres.');
      return;
    }
    if (naissanceInvalid || finContratInvalid) {
      setSubmitError('Veuillez corriger les dates saisies (format jj/mm/aaaa).');
      return;
    }

    const dto: CreateEmployeeDto = {
      matricule: autoMatricule
        ? (regenCount > 0 && autoPreviewMatricule ? autoPreviewMatricule : undefined)
        : matricule.trim() || undefined,
      civilite,
      nom: nom.trim(),
      poste: poste.trim(),
      dateEmbauche: embaucheParsed.iso,
      salaireBase: salaryValue,
      numeroCNSS: cnpsDigits || undefined,
      dateNaissance: naissanceParsed.iso || undefined,
      typeContrat,
      dateFinContrat: typeContrat !== 'CDI' ? finContratParsed.iso || undefined : undefined,
      horaireUnite,
      horaire: Number(horaire) || (horaireUnite === 'heures' ? 173.33 : 30),
      niveau: niveau.trim() || undefined,
      coefficient: coefficient.trim() || undefined,
      indice: indice.trim() || undefined,
      categorie: categorie.trim() || undefined,
      departement: departement.trim() || undefined,
      qualification: qualification.trim() || undefined,
      conventionCollective: effectiveCcn,
      modePaiement,
      adresse: adresse.trim() || undefined,
      congesAcquis: hasPriorLeave ? Number(congesAcquis) || 0 : 0,
      congesPris: hasPriorLeave ? Number(congesPris) || 0 : 0,
    };

    setSubmitting(true);
    try {
      const savedName = dto.nom;
      await onSubmit(dto, editingEmployee?.id || null);
      if (keepOpenForNext && !editingEmployee) {
        resetForCreate();
        setBatchSuccessMsg(`« ${savedName} » a été enregistré. Vous pouvez saisir le salarié suivant.`);
        fetchNextAutoMatricule(0);
        setTimeout(() => nameInputRef.current?.focus(), 60);
      } else {
        onClose();
      }
    } catch (err: any) {
      setSubmitError(err?.message || "Erreur lors de l'enregistrement du salarié.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  const inputBase =
    'w-full rounded-xl px-3 py-2 text-xs border border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#6B4EFF] focus:ring-2 focus:ring-[#6B4EFF]/20 transition-all';

  return (
    <div
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col border border-slate-200 shadow-2xl overflow-hidden">
        {/* ─── EN-TÊTE FIXE ─── */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div>
            <h3 className="text-base font-extrabold text-[#1E1060]">
              {editingEmployee ? 'Modifier la fiche salarié' : 'Nouvel employé'}
            </h3>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Fiche salarié conforme paie SYSCOHADA & CNPS · les champs marqués <span className="text-rose-600 font-bold">*</span> sont obligatoires
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition-colors"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ─── CORPS SCROLLABLE (4 SECTIONS CLAIRES) ─── */}
        <form
          id="melo-employee-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSave(false);
          }}
          className="flex-1 overflow-y-auto px-6 py-5 space-y-6"
        >
          {batchSuccessMsg && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl px-3.5 py-2.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{batchSuccessMsg}</span>
            </div>
          )}

          {submitError && (
            <div className="flex items-start gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl px-3.5 py-2.5 font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          {/* ══ SECTION 1 : IDENTITÉ & SÉCURITÉ SOCIALE ══════════════════════ */}
          <section className="space-y-3.5">
            <div className="flex items-center gap-2 pb-1.5 border-b border-slate-100">
              <UserCheck className="w-3.5 h-3.5 text-[#6B4EFF]" />
              <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                1. Identité &amp; Sécurité sociale
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Civilité</label>
                <select
                  value={civilite}
                  onChange={(e) => setCivilite(e.target.value)}
                  className={inputBase}
                >
                  <option value="M.">M.</option>
                  <option value="Mme">Mme</option>
                  <option value="Mlle">Mlle</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nom &amp; Prénom(s) <span className="text-rose-600">*</span>
                </label>
                <input
                  ref={nameInputRef}
                  type="text"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  required
                  placeholder="Nom de famille et prénom(s)"
                  className={inputBase}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">Matricule</label>
                  {!editingEmployee && (
                    <button
                      type="button"
                      onClick={() => {
                        if (autoMatricule) {
                          setAutoMatricule(false);
                          setMatricule(autoPreviewMatricule || '');
                        } else {
                          setAutoMatricule(true);
                          setMatricule('');
                          setRegenCount(0);
                          fetchNextAutoMatricule(0);
                        }
                      }}
                      className="text-[10px] font-bold text-[#6B4EFF] hover:underline flex items-center gap-0.5"
                    >
                      {autoMatricule ? 'Personnaliser' : (
                        <>
                          <RotateCcw className="w-2.5 h-2.5" /> Mode Auto
                        </>
                      )}
                    </button>
                  )}
                </div>
                {autoMatricule ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs border border-violet-200 bg-violet-50/50 text-slate-800">
                    <span className="font-mono font-bold text-xs tracking-wide truncate">
                      {autoPreviewMatricule || computeLocalNextMatricule(existingEmployees)}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="px-1.5 py-0.5 rounded-md bg-violet-100 text-violet-700 font-extrabold text-[10px]">
                        AUTO
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextOffset = regenCount + 1;
                          setRegenCount(nextOffset);
                          fetchNextAutoMatricule(nextOffset);
                        }}
                        title="Régénérer le matricule automatique"
                        className="p-1 rounded-md text-violet-700 hover:bg-violet-100 transition-colors"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${loadingAutoMatricule ? 'animate-spin' : ''}`} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      value={matricule}
                      onChange={(e) => setMatricule(e.target.value)}
                      placeholder="Ex : 137 ou EMP-01"
                      className={`${inputBase} font-mono ${
                        duplicateMatricule ? 'border-rose-400 focus:ring-rose-200' : ''
                      }`}
                    />
                    {duplicateMatricule && (
                      <p className="text-[10px] text-rose-600 font-semibold mt-1">
                        Ce matricule existe déjà dans le registre.
                      </p>
                    )}
                  </>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">N° CNPS / Sécurité sociale</label>
                  {cnpsDigits.length > 0 && (
                    <span
                      className={`text-[10px] font-mono font-bold ${
                        cnpsInvalid ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {cnpsDigits.length} chiffres
                    </span>
                  )}
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  value={numeroCNSS}
                  onChange={(e) => setNumeroCNSS(e.target.value.replace(/[^\d\s-]/g, ''))}
                  placeholder="11 à 13 chiffres"
                  maxLength={17}
                  className={`${inputBase} font-mono ${
                    cnpsInvalid ? 'border-rose-400 focus:ring-rose-200' : ''
                  }`}
                />
                {cnpsInvalid && (
                  <p className="text-[10px] text-rose-600 font-semibold mt-1">
                    Format attendu : 11 à 13 chiffres (sans slash).
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Date de naissance</label>
                <FrDateInput
                  value={dateNaissanceFr}
                  onChange={setDateNaissanceFr}
                  hasError={naissanceInvalid}
                />
                {naissanceInvalid && (
                  <p className="text-[10px] text-rose-600 font-semibold mt-1">Format jj/mm/aaaa requis.</p>
                )}
              </div>
            </div>
          </section>

          {/* ══ SECTION 2 : POSTE & AFFECTATION ══════════════════════════════ */}
          <section className="space-y-3.5">
            <div className="flex items-center gap-2 pb-1.5 border-b border-slate-100">
              <Briefcase className="w-3.5 h-3.5 text-[#6B4EFF]" />
              <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                2. Poste &amp; Affectation
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Emploi occupé <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={poste}
                  onChange={(e) => setPoste(e.target.value)}
                  required
                  placeholder="Ex : Comptable, Chauffeur, Assistant(e)"
                  className={inputBase}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Département</label>
                <input
                  type="text"
                  value={departement}
                  onChange={(e) => setDepartement(e.target.value)}
                  placeholder="Ex : Finance, Commercial, Direction"
                  className={inputBase}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Qualification</label>
                <input
                  type="text"
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  placeholder="Ex : Cadre, Agent de maîtrise, Employé"
                  className={inputBase}
                />
              </div>
            </div>

            {/* Accordéon Paramètres avancés de paie (Catégorie, Échelon, Coefficient, Indice, Horaire) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAdvancedPayroll((v) => !v)}
                className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-slate-100/80 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span className="text-xs font-bold text-slate-800">
                    Paramètres avancés de paie
                  </span>
                  <span className="text-[11px] text-slate-500 truncate hidden sm:inline">
                    — {categorie ? `Cat. ${categorie}` : 'Classification grille'}
                    {niveau ? ` · Éch. ${niveau}` : ''}
                    {coefficient ? ` · Coef. ${coefficient}` : ''} · {horaire || (horaireUnite === 'heures' ? '173,33' : '30')}{' '}
                    {horaireUnite === 'heures' ? 'heures/mois' : 'jours/mois'}
                  </span>
                </div>
                {showAdvancedPayroll ? (
                  <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                )}
              </button>

              {showAdvancedPayroll && (
                <div className="px-4 pb-4 pt-3 border-t border-slate-200 bg-white space-y-3.5">
                  {/* Suggestions rapides cohérentes avec la CCN */}
                  <div>
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Pré-remplissage rapide (grille {effectiveCcn ? effectiveCcn.slice(0, 32) : 'CCN'})
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {CCN_CATEGORY_PRESETS.map((p) => (
                        <button
                          key={p.categorie}
                          type="button"
                          onClick={() => applyCategoryPreset(p)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                            categorie === p.categorie
                              ? 'bg-[#6B4EFF] text-white border-[#6B4EFF]'
                              : 'bg-slate-50 hover:bg-violet-50 text-slate-700 border-slate-200 hover:border-violet-300'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Catégorie prof.
                      </label>
                      <input
                        type="text"
                        value={categorie}
                        onChange={(e) => setCategorie(e.target.value)}
                        placeholder="1 à 12"
                        className={`${inputBase} font-mono`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Échelon / Niveau
                      </label>
                      <input
                        type="text"
                        value={niveau}
                        onChange={(e) => setNiveau(e.target.value)}
                        placeholder="Ex : A, B, 8"
                        className={`${inputBase} font-mono`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Coefficient</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={coefficient}
                        onChange={(e) => setCoefficient(e.target.value)}
                        placeholder="Numérique"
                        className={`${inputBase} font-mono`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Indice</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={indice}
                        onChange={(e) => setIndice(e.target.value)}
                        placeholder="0"
                        className={`${inputBase} font-mono`}
                      />
                    </div>
                  </div>

                  {indiceWarning && (
                    <div className="flex items-center gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>
                        La catégorie {categorie} est renseignée avec un indice vide ou à 0 — vérifiez la grille de votre CCN.
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Unité d&apos;horaire</label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setHoraireUnite('jours');
                            if (!horaire || horaire === '173.33') setHoraire('30');
                          }}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                            horaireUnite === 'jours'
                              ? 'bg-violet-50 border-[#6B4EFF] text-[#1E1060]'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          Jours / mois
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setHoraireUnite('heures');
                            if (!horaire || horaire === '30') setHoraire('173.33');
                          }}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all ${
                            horaireUnite === 'heures'
                              ? 'bg-violet-50 border-[#6B4EFF] text-[#1E1060]'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          Heures / mois
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Horaire mensuel ({horaireUnite === 'heures' ? 'heures/mois' : 'jours/mois'})
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={horaire}
                          onChange={(e) => setHoraire(e.target.value)}
                          className={`${inputBase} font-mono pr-24`}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-slate-500 pointer-events-none">
                          {horaireUnite === 'heures' ? 'heures/mois' : 'jours/mois'}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* ══ SECTION 3 : CONTRAT & RÉMUNÉRATION ═══════════════════════════ */}
          <section className="space-y-3.5">
            <div className="flex items-center gap-2 pb-1.5 border-b border-slate-100">
              <FileSignature className="w-3.5 h-3.5 text-[#6B4EFF]" />
              <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                3. Contrat &amp; Rémunération
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Type de contrat</label>
                <select
                  value={typeContrat}
                  onChange={(e) => setTypeContrat(e.target.value as 'CDI' | 'CDD' | 'STAGE')}
                  className={inputBase}
                >
                  <option value="CDI">CDI (Durée indéterminée)</option>
                  <option value="CDD">CDD (Durée déterminée)</option>
                  <option value="STAGE">Stage / Période d&apos;essai</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Date d&apos;embauche <span className="text-rose-600">*</span>
                </label>
                <FrDateInput
                  value={dateEmbaucheFr}
                  onChange={setDateEmbaucheFr}
                  required
                  hasError={embaucheInvalid}
                />
                {embaucheInvalid && (
                  <p className="text-[10px] text-rose-600 font-semibold mt-1">
                    Date invalide — format jj/mm/aaaa.
                  </p>
                )}
                {!embaucheInvalid && embaucheIsFuture && (
                  <p className="text-[10px] text-amber-700 font-semibold mt-1 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" /> Embauche future planifiée.
                  </p>
                )}
              </div>

              {typeContrat !== 'CDI' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date de fin de contrat
                  </label>
                  <FrDateInput
                    value={dateFinContratFr}
                    onChange={setDateFinContratFr}
                    hasError={finContratInvalid}
                  />
                  {finContratInvalid && (
                    <p className="text-[10px] text-rose-600 font-semibold mt-1">
                      Doit être postérieure à la date d&apos;embauche.
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      Salaire de base ({currency}) <span className="text-rose-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowSalaryTip((v) => !v)}
                      title="Base 30 jours/mois ou 173,33 h/mois"
                      className="text-slate-400 hover:text-[#6B4EFF]"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={salaireFormatted}
                      onChange={(e) => setSalaireFormatted(formatThousands(e.target.value))}
                      required
                      placeholder="Ex : 350 000"
                      className={`${inputBase} font-mono pr-12 ${
                        salaryInvalid ? 'border-rose-400 focus:ring-rose-200' : ''
                      }`}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-500 pointer-events-none">
                      {currency}
                    </span>
                  </div>
                  {salaryInvalid && (
                    <p className="text-[10px] text-rose-600 font-semibold mt-1">
                      Le salaire doit être supérieur à 0.
                    </p>
                  )}
                </div>
              )}

              {typeContrat !== 'CDI' && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      Salaire de base ({currency}) <span className="text-rose-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowSalaryTip((v) => !v)}
                      title="Base 30 jours/mois ou 173,33 h/mois"
                      className="text-slate-400 hover:text-[#6B4EFF]"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={salaireFormatted}
                      onChange={(e) => setSalaireFormatted(formatThousands(e.target.value))}
                      required
                      placeholder="Ex : 350 000"
                      className={`${inputBase} font-mono pr-12 ${
                        salaryInvalid ? 'border-rose-400 focus:ring-rose-200' : ''
                      }`}
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-500 pointer-events-none">
                      {currency}
                    </span>
                  </div>
                  {salaryInvalid && (
                    <p className="text-[10px] text-rose-600 font-semibold mt-1">
                      Le salaire doit être supérieur à 0.
                    </p>
                  )}
                </div>
              )}

              <div className={typeContrat !== 'CDI' ? '' : 'sm:col-span-2'}>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Convention collective (CCN) <span className="text-rose-600">*</span>
                </label>
                <select
                  value={ccnSelect}
                  onChange={(e) => setCcnSelect(e.target.value)}
                  className={inputBase}
                >
                  {CCN_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt === 'AUTRE' ? 'Autre convention (saisie libre)...' : opt}
                    </option>
                  ))}
                </select>
                {ccnSelect === 'AUTRE' && (
                  <input
                    type="text"
                    value={ccnCustom}
                    onChange={(e) => setCcnCustom(e.target.value)}
                    required
                    placeholder="Intitulé de la convention collective"
                    className={`${inputBase} mt-2`}
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mode de paiement <span className="text-rose-600">*</span>
                </label>
                <select
                  value={modePaiement}
                  onChange={(e) => setModePaiement(e.target.value)}
                  required
                  className={inputBase}
                >
                  <option value="Virement">Virement bancaire</option>
                  <option value="Espèces">Espèces</option>
                  <option value="Chèque">Chèque</option>
                  <option value="Mobile Money">Mobile Money</option>
                </select>
              </div>
            </div>

            {showSalaryTip && (
              <div className="text-[11px] text-slate-700 bg-violet-50 border border-violet-200 rounded-xl px-3.5 py-2">
                <strong>Repère paie SYSCOHADA :</strong> indiquez le salaire mensuel brut de base (hors primes et indemnités) correspondant à la base légale de{' '}
                <strong>{horaireUnite === 'heures' ? `${horaire || '173,33'} heures/mois` : `${horaire || '30'} jours/mois`}</strong>.
              </div>
            )}
          </section>

          {/* ══ SECTION 4 : COORDONNÉES & CONGÉS ═════════════════════════════ */}
          <section className="space-y-3.5">
            <div className="flex items-center gap-2 pb-1.5 border-b border-slate-100">
              <MapPin className="w-3.5 h-3.5 text-[#6B4EFF]" />
              <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                4. Coordonnées &amp; Congés
              </h4>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Adresse du salarié</label>
              <input
                type="text"
                value={adresse}
                onChange={(e) => setAdresse(e.target.value)}
                placeholder="Quartier, BP, Ville"
                className={inputBase}
              />
            </div>

            {/* Carte Reprise d'ancienneté (optionnel) */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={hasPriorLeave}
                    onChange={(e) => {
                      setHasPriorLeave(e.target.checked);
                      if (!e.target.checked) {
                        setCongesAcquis('0');
                        setCongesPris('0');
                      }
                    }}
                    className="w-4 h-4 rounded border-slate-300 text-[#6B4EFF] focus:ring-[#6B4EFF]"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-800 block">
                      Reprise d&apos;ancienneté (optionnel)
                    </span>
                    <span className="text-[11px] text-slate-600">
                      Le salarié dispose déjà d&apos;un solde de congés antérieur
                    </span>
                  </div>
                </label>

                {!hasPriorLeave && (
                  <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600">
                    Congés initiaux : 0 j (calculés automatiquement)
                  </span>
                )}
              </div>

              {hasPriorLeave && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Congés acquis (jours)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={congesAcquis}
                      onChange={(e) => setCongesAcquis(e.target.value)}
                      className={`${inputBase} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Congés pris (jours)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={congesPris}
                      onChange={(e) => setCongesPris(e.target.value)}
                      className={`${inputBase} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Reste à prendre</label>
                    <div className="rounded-xl px-3 py-2 text-xs font-mono font-bold border border-emerald-200 bg-emerald-50 text-emerald-800">
                      {remainingLeave.toFixed(2).replace('.', ',')} j
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>
        </form>

        {/* ─── BARRE D'ACTION FIXE EN BAS ─── */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition-colors"
          >
            Annuler
          </button>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {!editingEmployee && (
              <button
                type="button"
                disabled={submitting || hasBlockingErrors}
                onClick={() => handleSave(true)}
                className="px-4 py-2 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Enregistrer et nouveau
              </button>
            )}
            <button
              type="submit"
              form="melo-employee-form"
              disabled={submitting || hasBlockingErrors}
              className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition-colors"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingEmployee ? 'Enregistrer les modifications' : 'Enregistrer'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
