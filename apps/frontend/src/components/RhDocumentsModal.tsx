import React, { useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  Download,
  FileBadge,
  Loader2,
  Plus,
  Printer,
  Receipt,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { BulletinPaie, Company, Employee } from '@financepro/shared';
import { api } from '../services/api';

export type RhDocumentType =
  | 'certificat-travail'
  | 'solde-tout-compte'
  | 'attestation-salaire'
  | 'attestation-travail';

interface RhDocumentsModalProps {
  open: boolean;
  employee: Employee | null;
  company: Company | null;
  latestBulletin: BulletinPaie | null;
  initialType?: RhDocumentType;
  onClose: () => void;
  onSuccessToast?: (msg: string) => void;
}

function fmtDateLongFr(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
}

function isoToFr(iso?: string): string {
  if (!iso) return '';
  const p = iso.slice(0, 10).split('-');
  if (p.length !== 3) return '';
  return `${p[2]}/${p[1]}/${p[0]}`;
}

function maskFrDate(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

function frToIso(fr: string): string | undefined {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(fr.trim());
  if (!m) return undefined;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export const RhDocumentsModal: React.FC<RhDocumentsModalProps> = ({
  open,
  employee,
  company,
  latestBulletin,
  initialType = 'certificat-travail',
  onClose,
  onSuccessToast,
}) => {
  const [docType, setDocType] = useState<RhDocumentType>(initialType);
  const todayIso = new Date().toISOString().slice(0, 10);

  const [dateSortieFr, setDateSortieFr] = useState(() => isoToFr(todayIso));
  const [postesSuccessifs, setPostesSuccessifs] = useState<Array<{ poste: string; debut: string; fin: string }>>([]);
  const [destinataire, setDestinataire] = useState('');
  const [includeNet, setIncludeNet] = useState(true);
  const [signataireNom, setSignataireNom] = useState('');
  const [signataireFonction, setSignataireFonction] = useState('Directeur Général / Responsable RH');
  const [lieuSignature, setLieuSignature] = useState('');
  const [dateSignatureFr, setDateSignatureFr] = useState(() => isoToFr(todayIso));
  const [soldeModePaiement, setSoldeModePaiement] = useState('Virement bancaire');
  const [soldeItems, setSoldeItems] = useState<Array<{ label: string; amount: number; isDeduction?: boolean }>>([]);

  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !employee) return;
    setDocType(initialType);
    setError(null);
    setDateSortieFr(isoToFr(employee.dateFinContrat || todayIso));
    setPostesSuccessifs([
      {
        poste: employee.poste || '',
        debut: isoToFr(employee.dateEmbauche),
        fin: isoToFr(employee.dateFinContrat || todayIso),
      },
    ]);
    setDestinataire('');
    setIncludeNet(true);
    setSignataireNom(
      company?.branding?.signatoryName ||
        company?.posteHolders?.dirigeant ||
        company?.posteHolders?.rh ||
        'La Direction Générale',
    );
    setSignataireFonction(
      company?.branding?.signatoryTitle || 'La Direction Générale / Ressources Humaines',
    );
    setLieuSignature(company?.city || 'Douala');
    setDateSignatureFr(isoToFr(todayIso));
    setSoldeModePaiement(employee.modePaiement || 'Virement bancaire');
    const restConges = Math.max(0, Number(employee.congesAcquis ?? 0) - Number(employee.congesPris ?? 0));
    const baseNet = Math.round(Number(latestBulletin?.net ?? employee.salaireBase ?? 0));
    const indConges = restConges > 0 ? Math.round((Number(employee.salaireBase ?? 0) / 30) * restConges) : 0;
    const defaultSoldeItems: Array<{ label: string; amount: number; isDeduction?: boolean }> = [
      { label: 'Dernier salaire net dû (prorata période travaillée)', amount: baseNet, isDeduction: false },
    ];
    if (indConges > 0) {
      defaultSoldeItems.push({
        label: `Indemnité compensatrice de congés payés non pris (${restConges} j)`,
        amount: indConges,
        isDeduction: false,
      });
    } else {
      defaultSoldeItems.push({
        label: 'Indemnité compensatrice de congés payés',
        amount: 0,
        isDeduction: false,
      });
    }
    defaultSoldeItems.push({
      label: 'Indemnité de préavis / licenciement / fin de contrat (si applicable)',
      amount: 0,
      isDeduction: false,
    });
    defaultSoldeItems.push({
      label: 'Retenues / avances ou acomptes à déduire',
      amount: 0,
      isDeduction: true,
    });
    setSoldeItems(defaultSoldeItems);
  }, [open, employee, initialType, company, latestBulletin]);

  if (!open || !employee) return null;

  const cur = company?.currency || 'XAF';
  const brandPrimary = company?.branding?.primaryColor || '#1E1060';
  const brandSecondary = company?.branding?.secondaryColor || '#1E3A5F';
  const brandSlogan = company?.branding?.slogan || '';
  const brandShowLogo = company?.branding?.showLogoOnDocuments !== false;
  const brandShowStamp = company?.branding?.showStampOnDocuments !== false;
  const brandFontFamily =
    company?.branding?.fontStyle === 'CLASSIQUE'
      ? 'Georgia, "Times New Roman", serif'
      : company?.branding?.fontStyle === 'TECHNIQUE'
        ? '"Courier New", Courier, monospace'
        : 'Arial, Helvetica, sans-serif';
  const brandFooter = company?.branding?.footerMentions || '';
  const fmtMoney = (n: number) =>
    `${Math.round(n || 0)
      .toString()
      .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} ${cur}`;

  const compName = (company?.legalName || company?.name || 'ENTREPRISE').toUpperCase();
  const civ = employee.civilite || 'M.';
  const empName = (employee.nom || '').toUpperCase();
  const dateEntreeLong = fmtDateLongFr(employee.dateEmbauche);
  const dateSortieIso = frToIso(dateSortieFr) || todayIso;
  const dateSortieLong = fmtDateLongFr(dateSortieIso);
  const dateSigIso = frToIso(dateSignatureFr) || todayIso;
  const dateSigLong = fmtDateLongFr(dateSigIso);

  // Composition salariale pour l'Attestation de salaire
  const d = latestBulletin?.details || {};
  const salaireBase = Number(latestBulletin?.salaireBase ?? employee.salaireBase ?? 0);
  const primeAnc = Number(d.primeAnciennete ?? 0);
  const indLogement = Number(d.indemniteLogement ?? 0);
  const indTransport = Number(d.indemniteTransport ?? 0);
  const indRep = Number(d.indemniteRepresentation ?? 0);
  const brutMensuel = Number(latestBulletin?.brut ?? salaireBase);
  const netMensuel = Number(latestBulletin?.net ?? salaireBase);
  const autresPrimes = Math.max(0, brutMensuel - salaireBase - primeAnc - indLogement - indTransport - indRep);
  const soldeTotalNet = soldeItems.reduce(
    (acc, item) => acc + (item.isDeduction ? -Math.abs(Number(item.amount || 0)) : Math.abs(Number(item.amount || 0))),
    0,
  );

  const handleDownloadPdf = async () => {
    if (employee.id.startsWith('emp-')) {
      onSuccessToast?.('Aperçu exemple : utilisez « Imprimer » ou créez un vrai salarié pour le PDF serveur.');
      window.print();
      return;
    }
    setDownloading(true);
    setError(null);
    try {
      const safeName = (employee.nom || 'salarie')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]+/g, '_');
      const normalizedPostes = postesSuccessifs
        .filter((p) => p.poste.trim())
        .map((p) => ({
          poste: p.poste.trim(),
          debut: frToIso(p.debut) || p.debut,
          fin: frToIso(p.fin) || p.fin,
        }));

      await api.downloadRhDocumentPdf(
        employee.id,
        {
          type: docType,
          dateSortie: dateSortieIso,
          postesSuccessifs: docType === 'certificat-travail' ? normalizedPostes : undefined,
          destinataire: destinataire.trim() || undefined,
          signataireNom: signataireNom.trim() || undefined,
          signataireFonction: signataireFonction.trim() || undefined,
          lieuSignature: lieuSignature.trim() || undefined,
          dateSignature: dateSigIso,
          includeNet,
          modePaiement: docType === 'solde-tout-compte' ? soldeModePaiement : undefined,
          soldeItems:
            docType === 'solde-tout-compte'
              ? soldeItems
                  .filter((i) => i.label.trim() && Number(i.amount || 0) > 0)
                  .map((i) => ({ label: i.label.trim(), amount: Math.abs(Number(i.amount || 0)), isDeduction: Boolean(i.isDeduction) }))
              : undefined,
        },
        `${docType}-${safeName}.pdf`,
      );
      onSuccessToast?.('Document RH PDF téléchargé.');
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de la génération du PDF.');
    } finally {
      setDownloading(false);
    }
  };

  const docTitle =
    docType === 'certificat-travail'
      ? 'CERTIFICAT DE TRAVAIL'
      : docType === 'solde-tout-compte'
        ? 'REÇU POUR SOLDE DE TOUT COMPTE'
        : docType === 'attestation-salaire'
          ? 'ATTESTATION DE SALAIRE'
          : 'ATTESTATION DE TRAVAIL';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && !downloading) onClose();
      }}
    >
      <div className="bg-slate-100 rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col shadow-2xl border border-slate-300 overflow-hidden">
        <style>{`
          @media print {
            @page { size: A4 portrait; margin: 12mm; }
            body * { visibility: hidden !important; }
            #melo-rh-doc-print-area,
            #melo-rh-doc-print-area * { visibility: visible !important; }
            #melo-rh-doc-print-area {
              position: fixed !important;
              inset: 0 !important;
              width: 100% !important;
              margin: 0 !important;
              padding: 10mm !important;
              box-shadow: none !important;
              border: none !important;
            }
          }
        `}</style>

        {/* Barre supérieure */}
        <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            {(
              [
                { id: 'certificat-travail', label: 'Certificat de travail', icon: Award },
                { id: 'solde-tout-compte', label: 'Solde de tout compte', icon: Receipt },
                { id: 'attestation-salaire', label: 'Attestation de salaire', icon: FileBadge },
                { id: 'attestation-travail', label: 'Attestation de travail', icon: Briefcase },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDocType(t.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                    docType === t.id
                      ? 'bg-[#6B4EFF] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" /> Imprimer
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloading}
              className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
            >
              {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              Télécharger PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corps : Options à gauche + Aperçu A4 à droite */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Panneau paramètres */}
          <div className="lg:col-span-4 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 p-5 space-y-4">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Salarié concerné</div>
              <div className="text-sm font-extrabold text-[#1E1060] mt-0.5">
                {civ} {employee.nom}
              </div>
              <div className="text-xs text-slate-600">
                Matricule {employee.matricule} · {employee.poste}
              </div>
            </div>

            {error && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl p-3">{error}</div>
            )}

            {docType === 'certificat-travail' && (
              <>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-900 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Code du travail camerounais (art. 44) :</strong> document obligatoire en fin de contrat. Contient exclusivement les dates d&apos;entrée/sortie et la nature des emplois occupés (aucune mention négative autorisée).
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Date de sortie (jj/mm/aaaa)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={dateSortieFr}
                    onChange={(e) => {
                      const val = maskFrDate(e.target.value);
                      setDateSortieFr(val);
                      if (postesSuccessifs.length === 1) {
                        setPostesSuccessifs([{ ...postesSuccessifs[0], fin: val }]);
                      }
                    }}
                    placeholder="jj/mm/aaaa"
                    maxLength={10}
                    className="w-full rounded-xl px-3 py-2 text-xs font-mono border border-slate-200"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">Postes successifs occupés</label>
                    <button
                      type="button"
                      onClick={() =>
                        setPostesSuccessifs((prev) => [
                          ...prev,
                          { poste: '', debut: isoToFr(employee.dateEmbauche), fin: dateSortieFr },
                        ])
                      }
                      className="text-[10px] font-bold text-[#6B4EFF] hover:underline flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" /> Ajouter un poste
                    </button>
                  </div>
                  {postesSuccessifs.map((p, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={p.poste}
                          onChange={(e) =>
                            setPostesSuccessifs((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, poste: e.target.value } : item)),
                            )
                          }
                          placeholder="Intitulé du poste"
                          className="flex-1 rounded-lg px-2.5 py-1.5 text-xs border border-slate-200 bg-white"
                        />
                        {postesSuccessifs.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setPostesSuccessifs((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={p.debut}
                          onChange={(e) =>
                            setPostesSuccessifs((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, debut: maskFrDate(e.target.value) } : item,
                              ),
                            )
                          }
                          placeholder="Du (jj/mm/aaaa)"
                          maxLength={10}
                          className="rounded-lg px-2 py-1 text-[11px] font-mono border border-slate-200 bg-white"
                        />
                        <input
                          type="text"
                          value={p.fin}
                          onChange={(e) =>
                            setPostesSuccessifs((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, fin: maskFrDate(e.target.value) } : item,
                              ),
                            )
                          }
                          placeholder="Au (jj/mm/aaaa)"
                          maxLength={10}
                          className="rounded-lg px-2 py-1 text-[11px] font-mono border border-slate-200 bg-white"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {docType === 'solde-tout-compte' && (
              <>
                <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 text-[11px] text-sky-900 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Document pratique au départ (non obligatoire) :</strong> l&apos;employeur ne peut pas imposer sa signature, mais il permet de constater clairement l&apos;ensemble des sommes versées lors de la rupture du contrat.
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Date de fin de contrat</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={dateSortieFr}
                      onChange={(e) => setDateSortieFr(maskFrDate(e.target.value))}
                      placeholder="jj/mm/aaaa"
                      maxLength={10}
                      className="w-full rounded-xl px-3 py-2 text-xs font-mono border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Mode de règlement</label>
                    <select
                      value={soldeModePaiement}
                      onChange={(e) => setSoldeModePaiement(e.target.value)}
                      className="w-full rounded-xl px-2.5 py-2 text-xs border border-slate-200 bg-white"
                    >
                      <option value="Virement bancaire">Virement bancaire</option>
                      <option value="Chèque bancaire">Chèque bancaire</option>
                      <option value="Espèces">Espèces</option>
                      <option value="Mobile Money (OM / MoMo)">Mobile Money (OM / MoMo)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700">Détail des sommes versées / retenues</label>
                    <button
                      type="button"
                      onClick={() =>
                        setSoldeItems((prev) => [...prev, { label: '', amount: 0, isDeduction: false }])
                      }
                      className="text-[10px] font-bold text-[#6B4EFF] hover:underline flex items-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" /> Ajouter une ligne
                    </button>
                  </div>
                  {soldeItems.map((item, idx) => (
                    <div key={idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={item.label}
                          onChange={(e) =>
                            setSoldeItems((prev) =>
                              prev.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it)),
                            )
                          }
                          placeholder="Libellé (ex: Indemnité de licenciement)"
                          className="flex-1 rounded-lg px-2.5 py-1.5 text-xs border border-slate-200 bg-white"
                        />
                        {soldeItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setSoldeItems((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                            title="Supprimer la ligne"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={item.isDeduction ? 'retenue' : 'gain'}
                          onChange={(e) =>
                            setSoldeItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, isDeduction: e.target.value === 'retenue' } : it,
                              ),
                            )
                          }
                          className="rounded-lg px-2 py-1 text-[11px] font-semibold border border-slate-200 bg-white"
                        >
                          <option value="gain">+ Somme versée</option>
                          <option value="retenue">− Retenue / Avance</option>
                        </select>
                        <input
                          type="number"
                          min={0}
                          value={item.amount || ''}
                          onChange={(e) =>
                            setSoldeItems((prev) =>
                              prev.map((it, i) =>
                                i === idx ? { ...it, amount: Math.max(0, Number(e.target.value || 0)) } : it,
                              ),
                            )
                          }
                          placeholder={`Montant (${cur})`}
                          className="rounded-lg px-2 py-1 text-[11px] font-mono border border-slate-200 bg-white text-right"
                        />
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                    <span className="font-bold text-emerald-900">Net total à verser</span>
                    <span className="font-black font-mono text-emerald-800">{fmtMoney(Math.max(0, soldeTotalNet))}</span>
                  </div>
                </div>
              </>
            )}

            {docType === 'attestation-salaire' && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Usage / Destinataire (optionnel)
                  </label>
                  <input
                    type="text"
                    value={destinataire}
                    onChange={(e) => setDestinataire(e.target.value)}
                    placeholder="Ex : Dossier de prêt bancaire, Demande de visa, Bailleur…"
                    className="w-full rounded-xl px-3 py-2 text-xs border border-slate-200"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeNet}
                    onChange={(e) => setIncludeNet(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-[#6B4EFF]"
                  />
                  Afficher aussi le Salaire Net mensuel à payer
                </label>
                {!latestBulletin && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                    Aucun bulletin généré pour ce salarié — l&apos;attestation utilise son salaire mensuel de base ({fmtMoney(salaireBase)}).
                  </p>
                )}
              </>
            )}

            {docType === 'attestation-travail' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Usage / Destinataire (optionnel)
                </label>
                <input
                  type="text"
                  value={destinataire}
                  onChange={(e) => setDestinataire(e.target.value)}
                  placeholder="Ex : Démarches administratives, Ambassade, Banque…"
                  className="w-full rounded-xl px-3 py-2 text-xs border border-slate-200"
                />
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Signature</div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nom du signataire</label>
                <input
                  type="text"
                  value={signataireNom}
                  onChange={(e) => setSignataireNom(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Fonction / Qualité</label>
                <input
                  type="text"
                  value={signataireFonction}
                  onChange={(e) => setSignataireFonction(e.target.value)}
                  className="w-full rounded-xl px-3 py-2 text-xs border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Fait à</label>
                  <input
                    type="text"
                    value={lieuSignature}
                    onChange={(e) => setLieuSignature(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-xs border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Le (jj/mm/aaaa)</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={dateSignatureFr}
                    onChange={(e) => setDateSignatureFr(maskFrDate(e.target.value))}
                    maxLength={10}
                    className="w-full rounded-xl px-3 py-2 text-xs font-mono border border-slate-200"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Aperçu document officiel A4 (aux couleurs, logo, cachet & charte graphique de l'entreprise) */}
          <div className="lg:col-span-8 p-5 sm:p-7 overflow-y-auto">
            <div
              id="melo-rh-doc-print-area"
              className="bg-white border border-slate-300 shadow-lg mx-auto max-w-[700px] p-8 sm:p-10 text-slate-900 space-y-6"
              style={{ fontFamily: brandFontFamily }}
            >
              {/* En-tête société */}
              <div
                className="border-t-4 pt-4 pb-4 border-b border-slate-200 flex items-start justify-between gap-4"
                style={{ borderTopColor: brandPrimary }}
              >
                <div className={company?.branding?.headerLayout === 'CENTRE' && !(brandShowLogo && company?.logo) ? 'w-full text-center' : 'flex-1'}>
                  <div className="text-lg font-black tracking-wide" style={{ color: brandPrimary }}>
                    {compName}
                  </div>
                  {brandSlogan && (
                    <div className="text-[11px] font-semibold mt-0.5" style={{ color: brandSecondary }}>
                      {brandSlogan}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                    <div>{[company?.address, company?.city, company?.country].filter(Boolean).join(' — ')}</div>
                    <div>
                      {[
                        company?.rccm ? `RCCM : ${company.rccm}` : '',
                        company?.nif || company?.taxNumber ? `NIU : ${company.nif || company.taxNumber}` : '',
                        company?.acsStatus?.cnpsEmployerNumber
                          ? `N° Employeur CNPS : ${company.acsStatus.cnpsEmployerNumber}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join('  |  ')}
                    </div>
                  </div>
                </div>
                {brandShowLogo && company?.logo && (
                  <img
                    src={company.logo}
                    alt={compName}
                    className="h-14 max-w-[110px] object-contain shrink-0"
                  />
                )}
              </div>

              {/* Titre officiel */}
              <div className="text-center py-2">
                <div
                  className="inline-block px-8 py-2.5 rounded-lg border-2 bg-slate-50 text-base font-black tracking-widest"
                  style={{ borderColor: brandSecondary, color: brandPrimary }}
                >
                  {docTitle}
                </div>
              </div>

              {/* Corps selon le type */}
              {docType === 'certificat-travail' && (
                <div className="space-y-4 text-xs leading-relaxed text-justify">
                  <p>
                    Nous soussignés, <strong>{compName}</strong>, représentée par{' '}
                    <strong>{signataireNom}</strong> ({signataireFonction}), certifions que :
                  </p>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                    <div className="text-sm font-bold text-slate-900">
                      {civ} {empName}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Matricule : <strong className="font-mono">{employee.matricule}</strong>
                      {employee.numeroCNSS ? `   |   N° CNPS : ${employee.numeroCNSS}` : ''}
                    </div>
                  </div>
                  <p>
                    a été employé(e) au sein de notre entreprise du <strong>{dateEntreeLong}</strong> au{' '}
                    <strong>{dateSortieLong}</strong> en qualité de :
                  </p>
                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-[#1E1060] text-left">
                        <th className="border border-slate-300 px-3 py-2">Nature de l&apos;emploi occupé</th>
                        <th className="border border-slate-300 px-3 py-2">Date d&apos;entrée</th>
                        <th className="border border-slate-300 px-3 py-2">Date de sortie</th>
                      </tr>
                    </thead>
                    <tbody>
                      {postesSuccessifs.map((p, idx) => (
                        <tr key={idx}>
                          <td className="border border-slate-300 px-3 py-2 font-semibold">{p.poste || employee.poste}</td>
                          <td className="border border-slate-300 px-3 py-2 font-mono">{p.debut || isoToFr(employee.dateEmbauche)}</td>
                          <td className="border border-slate-300 px-3 py-2 font-mono">{p.fin || dateSortieFr}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p>
                    {civ} {empName} nous quitte ce jour, libre de tout engagement.
                  </p>
                  <p>
                    Le présent certificat de travail est délivré à l&apos;intéressé(e) conformément aux dispositions du
                    Code du travail en vigueur, pour servir et valoir ce que de droit.
                  </p>
                </div>
              )}

              {docType === 'solde-tout-compte' && (
                <div className="space-y-4 text-xs leading-relaxed text-justify">
                  <p>
                    Je soussigné(e), <strong>{civ} {empName}</strong> (Matricule :{' '}
                    <strong className="font-mono">{employee.matricule}</strong>
                    {employee.numeroCNSS ? ` — N° CNPS : ${employee.numeroCNSS}` : ''}), ayant occupé le poste de{' '}
                    <strong>{employee.poste}</strong> du <strong>{dateEntreeLong}</strong> au{' '}
                    <strong>{dateSortieLong}</strong> au sein de <strong>{compName}</strong>, reconnais avoir reçu ce
                    jour pour solde de tout compte, par <strong>{soldeModePaiement}</strong>, la somme nette totale de{' '}
                    <strong>{fmtMoney(Math.max(0, soldeTotalNet))}</strong>, décomposée comme suit :
                  </p>
                  <table className="w-full border-collapse border border-slate-300 text-xs tabular-nums">
                    <thead>
                      <tr className="bg-slate-100 text-[#1E1060]">
                        <th className="border border-slate-300 px-3 py-2 text-left">Nature des sommes</th>
                        <th className="border border-slate-300 px-3 py-2 text-right">Montant ({cur})</th>
                      </tr>
                    </thead>
                    <tbody>
                      {soldeItems
                        .filter((i) => i.label.trim() && Number(i.amount || 0) > 0)
                        .map((item, idx) => (
                          <tr key={idx}>
                            <td className="border border-slate-300 px-3 py-1.5">
                              {item.isDeduction ? `Déduction : ${item.label}` : item.label}
                            </td>
                            <td className="border border-slate-300 px-3 py-1.5 text-right font-mono">
                              {item.isDeduction ? `- ${fmtMoney(item.amount)}` : fmtMoney(item.amount)}
                            </td>
                          </tr>
                        ))}
                      <tr className="font-extrabold" style={{ backgroundColor: '#D9EAD9' }}>
                        <td className="border border-slate-300 px-3 py-2">NET TOTAL PERÇU POUR SOLDE DE TOUT COMPTE</td>
                        <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                          {fmtMoney(Math.max(0, soldeTotalNet))}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <p>
                    Cette somme m&apos;est versée pour règlement définitif de tous salaires, primes, heures
                    supplémentaires, indemnités de congés payés et toutes autres indemnités dus au titre de
                    l&apos;exécution et de la cessation de mon contrat de travail.
                  </p>
                  <p className="text-[11px] text-slate-600 italic">
                    Établi en deux (2) exemplaires originaux dont un remis au salarié. Document à caractère facultatif
                    établi pour constater le règlement des sommes dues au départ.
                  </p>
                  <div className="pt-2 text-right text-xs">
                    Fait à <strong>{lieuSignature || 'Douala'}</strong>, le <strong>{dateSigLong}</strong>
                  </div>
                  <div className="grid grid-cols-2 gap-6 pt-3">
                    <div className="border border-slate-300 rounded-lg p-3 text-center min-h-[115px] flex flex-col justify-between">
                      <div>
                        <div className="font-bold text-slate-900">Pour l&apos;Employeur</div>
                        <div className="text-[10px] text-slate-500">{signataireFonction}</div>
                      </div>
                      <div className="text-[11px] font-bold text-slate-800 pt-8">{signataireNom}</div>
                    </div>
                    <div className="border border-slate-300 rounded-lg p-3 text-center min-h-[115px] flex flex-col justify-between">
                      <div>
                        <div className="font-bold text-slate-900">Le Salarié</div>
                        <div className="text-[10px] text-slate-500 italic">
                          Mention manuscrite « Lu et approuvé, bon pour solde de tout compte »
                        </div>
                      </div>
                      <div className="text-[11px] font-bold text-slate-800 pt-6">
                        {civ} {empName}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {docType === 'attestation-salaire' && (
                <div className="space-y-4 text-xs leading-relaxed text-justify">
                  <p>
                    Nous soussignés, <strong>{compName}</strong>, certifions par la présente que :
                  </p>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-1">
                    <div className="text-sm font-bold text-slate-900">
                      {civ} {empName}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Emploi : <strong>{employee.poste}</strong> · Matricule :{' '}
                      <strong className="font-mono">{employee.matricule}</strong> · Date d&apos;embauche :{' '}
                      <strong>{dateEntreeLong}</strong>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      N° CNPS : <strong className="font-mono">{employee.numeroCNSS || "En cours d'immatriculation"}</strong> ·
                      Contrat : <strong>{employee.typeContrat || 'CDI'}</strong>
                    </div>
                  </div>
                  <p>
                    est effectivement employé(e) au sein de notre entreprise et perçoit une rémunération mensuelle
                    composée comme suit :
                  </p>
                  <table className="w-full border-collapse border border-slate-300 text-xs tabular-nums">
                    <thead>
                      <tr className="bg-slate-100 text-[#1E1060]">
                        <th className="border border-slate-300 px-3 py-2 text-left">Éléments de rémunération</th>
                        <th className="border border-slate-300 px-3 py-2 text-right">Montant mensuel ({cur})</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-slate-300 px-3 py-1.5">Salaire mensuel de base</td>
                        <td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{fmtMoney(salaireBase)}</td>
                      </tr>
                      {primeAnc > 0 && (
                        <tr>
                          <td className="border border-slate-300 px-3 py-1.5">Prime d&apos;ancienneté</td>
                          <td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{fmtMoney(primeAnc)}</td>
                        </tr>
                      )}
                      {indRep > 0 && (
                        <tr>
                          <td className="border border-slate-300 px-3 py-1.5">Indemnité de représentation</td>
                          <td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{fmtMoney(indRep)}</td>
                        </tr>
                      )}
                      {indTransport > 0 && (
                        <tr>
                          <td className="border border-slate-300 px-3 py-1.5">Indemnité de transport</td>
                          <td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{fmtMoney(indTransport)}</td>
                        </tr>
                      )}
                      {indLogement > 0 && (
                        <tr>
                          <td className="border border-slate-300 px-3 py-1.5">Indemnité de logement</td>
                          <td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{fmtMoney(indLogement)}</td>
                        </tr>
                      )}
                      {autresPrimes > 0 && (
                        <tr>
                          <td className="border border-slate-300 px-3 py-1.5">Autres primes &amp; indemnités</td>
                          <td className="border border-slate-300 px-3 py-1.5 text-right font-mono">{fmtMoney(autresPrimes)}</td>
                        </tr>
                      )}
                      <tr className="bg-slate-100 font-bold">
                        <td className="border border-slate-300 px-3 py-2">SALAIRE BRUT MENSUEL TOTAL</td>
                        <td className="border border-slate-300 px-3 py-2 text-right font-mono">{fmtMoney(brutMensuel)}</td>
                      </tr>
                      {includeNet && latestBulletin && (
                        <tr className="font-extrabold" style={{ backgroundColor: '#D9EAD9' }}>
                          <td className="border border-slate-300 px-3 py-2">SALAIRE NET MENSUEL À PAYER</td>
                          <td className="border border-slate-300 px-3 py-2 text-right font-mono">{fmtMoney(netMensuel)}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                  <p>
                    La présente attestation de salaire est délivrée à l&apos;intéressé(e) à sa demande
                    {destinataire.trim() ? ` (${destinataire.trim()})` : ''}, pour servir et valoir ce que de droit.
                  </p>
                </div>
              )}

              {docType === 'attestation-travail' && (
                <div className="space-y-4 text-xs leading-relaxed text-justify">
                  <p>
                    Nous soussignés, <strong>{compName}</strong>, représentée par{' '}
                    <strong>{signataireNom}</strong> ({signataireFonction}), attestons par la présente que :
                  </p>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-1">
                    <div className="text-sm font-bold text-slate-900">
                      {civ} {empName}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Matricule : <strong className="font-mono">{employee.matricule}</strong>
                      {employee.numeroCNSS ? `   |   N° CNPS : ${employee.numeroCNSS}` : ''}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      Emploi occupé : <strong>{employee.poste}</strong>
                      {employee.departement ? ` (${employee.departement})` : ''} · Contrat :{' '}
                      <strong>{employee.typeContrat || 'CDI'}</strong>
                    </div>
                  </div>
                  <p>
                    est actuellement en service au sein de notre entreprise depuis le{' '}
                    <strong>{dateEntreeLong}</strong> et y exerce ses fonctions de manière régulière.
                  </p>
                  <p>
                    La présente attestation de travail lui est délivrée à sa demande
                    {destinataire.trim() ? ` (${destinataire.trim()})` : ''}, pour servir et valoir ce que de droit.
                  </p>
                </div>
              )}

              {/* Bloc signature (hors Solde de tout compte qui a un double bloc Employeur + Salarié) */}
              {docType !== 'solde-tout-compte' && (
                <div className="pt-6 flex justify-end">
                  <div className="text-center text-xs w-72 space-y-1">
                    <div>
                      Fait à <strong>{lieuSignature || 'Douala'}</strong>, le <strong>{dateSigLong}</strong>
                    </div>
                    <div className="font-bold pt-2">{signataireFonction}</div>
                    {brandShowStamp && (company?.branding?.stampImage || company?.branding?.signatureImage) ? (
                      <div className="flex items-center justify-center gap-3 py-2 min-h-[60px]">
                        {company?.branding?.stampImage && (
                          <img
                            src={company.branding.stampImage}
                            alt="Cachet officiel"
                            className="h-14 max-w-[110px] object-contain"
                          />
                        )}
                        {company?.branding?.signatureImage && (
                          <img
                            src={company.branding.signatureImage}
                            alt="Signature"
                            className="h-12 max-w-[120px] object-contain"
                          />
                        )}
                      </div>
                    ) : (
                      <div className="text-[10px] text-slate-500 italic pt-1 pb-8">(Cachet et signature)</div>
                    )}
                    <div className="font-bold text-slate-900">{signataireNom}</div>
                  </div>
                </div>
              )}

              {brandFooter && (
                <div className="pt-4 border-t border-slate-200 text-center text-[10px] text-slate-500">
                  {brandFooter}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
