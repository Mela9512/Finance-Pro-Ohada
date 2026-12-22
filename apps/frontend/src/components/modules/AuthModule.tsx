import React, { useState } from 'react';
import {
  ShieldCheck, UserCheck, KeyRound, Lock, Unlock, Wand2, Copy, Check,
  Eye, EyeOff, Trash2, Loader2, AlertCircle, CheckCircle2,
} from 'lucide-react';
import { User } from '@financepro/shared';
import { api, ApiError } from '../../services/api';
import {
  WORK_POSTES,
  WorkPosteId,
  PosteHoldersMap,
  PosteKeysStatusMap,
  PosteKeyStatus,
  generateRandomPosteKey,
} from '../../utils/workPostes';

interface AuthModuleProps {
  currentUser: User;
  posteHolders: PosteHoldersMap;
  posteKeysStatus: PosteKeysStatusMap;
  onPosteKeyUpdated: (posteId: WorkPosteId, status: PosteKeyStatus) => void;
}

export const AuthModule: React.FC<AuthModuleProps> = ({
  currentUser,
  posteHolders,
  posteKeysStatus,
  onPosteKeyUpdated,
}) => {
  const isAdmin = currentUser.role === 'ADMIN';
  const [editingPoste, setEditingPoste] = useState<WorkPosteId | null>(null);
  const [draftKey, setDraftKey] = useState('');
  const [showDraftKey, setShowDraftKey] = useState(true);
  const [copiedKey, setCopiedKey] = useState(false);
  const [savingPoste, setSavingPoste] = useState<WorkPosteId | null>(null);
  const [bulkGenerating, setBulkGenerating] = useState(false);
  const [generatedSummary, setGeneratedSummary] = useState<Array<{ code: string; label: string; key: string }>>([]);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const protectedCount = WORK_POSTES.filter((p) => posteKeysStatus[p.id]?.isProtected).length;

  const handleGenerateMissingKeys = async () => {
    const missing = WORK_POSTES.filter((p) => !posteKeysStatus[p.id]?.isProtected);
    if (missing.length === 0) {
      setFeedback({ type: 'success', text: 'Tous les 10 postes disposent déjà d’une clé de sécurité.' });
      return;
    }
    setBulkGenerating(true);
    setFeedback(null);
    const created: Array<{ code: string; label: string; key: string }> = [];
    try {
      for (const poste of missing) {
        const key = generateRandomPosteKey(poste.code);
        const status = await api.setPosteKey(poste.id, key);
        onPosteKeyUpdated(poste.id, status);
        created.push({ code: poste.code, label: poste.label, key });
      }
      setGeneratedSummary(created);
      setCopiedSummary(false);
      setFeedback({
        type: 'success',
        text: `${created.length} clé(s) de sécurité générée(s) et enregistrée(s). Copiez le récapitulatif ci-dessous pour les remettre à chaque responsable.`,
      });
    } catch (err) {
      if (created.length > 0) setGeneratedSummary(created);
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Erreur lors de la génération automatique des clés.',
      });
    } finally {
      setBulkGenerating(false);
    }
  };

  const handleCopySummary = async () => {
    if (generatedSummary.length === 0) return;
    const text = generatedSummary.map((item) => `${item.code} (${item.label}) : ${item.key}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const openEditor = (posteId: WorkPosteId) => {
    setEditingPoste(posteId);
    setDraftKey('');
    setShowDraftKey(true);
    setCopiedKey(false);
    setFeedback(null);
  };

  const handleGenerate = (code: string) => {
    const generated = generateRandomPosteKey(code);
    setDraftKey(generated);
    setShowDraftKey(true);
    setCopiedKey(false);
  };

  const handleCopy = async () => {
    if (!draftKey.trim()) return;
    try {
      await navigator.clipboard.writeText(draftKey.trim());
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveKey = async (posteId: WorkPosteId) => {
    const cleaned = draftKey.trim();
    if (cleaned.length < 4) {
      setFeedback({ type: 'error', text: 'La clé de sécurité doit contenir au moins 4 caractères.' });
      return;
    }
    setSavingPoste(posteId);
    setFeedback(null);
    try {
      const status = await api.setPosteKey(posteId, cleaned);
      onPosteKeyUpdated(posteId, status);
      const label = WORK_POSTES.find((p) => p.id === posteId)?.label || posteId;
      setFeedback({
        type: 'success',
        text: `Clé de sécurité enregistrée pour le poste « ${label} ». Pensez à la transmettre au responsable concerné.`,
      });
      setEditingPoste(null);
      setDraftKey('');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : "Impossible d'enregistrer la clé de sécurité.",
      });
    } finally {
      setSavingPoste(null);
    }
  };

  const handleRemoveKey = async (posteId: WorkPosteId) => {
    setSavingPoste(posteId);
    setFeedback(null);
    try {
      const status = await api.removePosteKey(posteId);
      onPosteKeyUpdated(posteId, status);
      const label = WORK_POSTES.find((p) => p.id === posteId)?.label || posteId;
      setFeedback({
        type: 'success',
        text: `Clé retirée pour le poste « ${label} » (accès désormais libre).`,
      });
      if (editingPoste === posteId) {
        setEditingPoste(null);
        setDraftKey('');
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Impossible de retirer cette clé.',
      });
    } finally {
      setSavingPoste(null);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* ── 1. Clés de sécurité par poste de travail ── */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-gradient-to-r from-[#0B0625] via-[#1E1060] to-indigo-900 text-white">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5 text-blue-200" />
            </div>
            <div>
              <h3 className="text-base font-black tracking-tight">
                Clés de sécurité par poste de travail
              </h3>
              <p className="text-xs text-white/75 mt-0.5">
                Protégez chaque espace métier par une clé personnelle chiffrée (bcrypt) exigée à l’ouverture du poste.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {isAdmin && protectedCount < WORK_POSTES.length && (
              <button
                type="button"
                onClick={handleGenerateMissingKeys}
                disabled={bulkGenerating}
                className="px-3.5 py-2 rounded-xl bg-white text-[#1E1060] hover:bg-blue-50 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-60"
              >
                {bulkGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                <span>Générer toutes les clés manquantes</span>
              </button>
            )}
            <span className="px-3 py-1.5 rounded-xl bg-white/15 border border-white/20 text-xs font-extrabold">
              {protectedCount} / {WORK_POSTES.length} postes protégés
            </span>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {!isAdmin && (
            <div className="flex items-center gap-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl px-4 py-3 text-xs font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
              <span>
                Seul un administrateur peut créer, modifier ou supprimer les clés de sécurité des postes.
              </span>
            </div>
          )}

          {feedback && (
            <div
              className={`flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-semibold border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {generatedSummary.length > 0 && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div className="text-xs font-extrabold text-indigo-950">
                    Récapitulatif des clés générées (à copier maintenant)
                  </div>
                  <p className="text-[11px] text-indigo-700">
                    Chaque collaborateur peut utiliser sa clé directement sur la page de connexion (onglet « Clé de poste »).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5"
                >
                  {copiedSummary ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSummary ? 'Copié !' : 'Copier toutes les clés'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {generatedSummary.map((item) => (
                  <div
                    key={item.code}
                    className="flex items-center justify-between gap-2 bg-white border border-indigo-100 rounded-xl px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-slate-700 truncate">
                      {item.code} · {item.label}
                    </span>
                    <code className="font-mono font-extrabold text-indigo-700 shrink-0">{item.key}</code>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {WORK_POSTES.map((poste) => {
              const status = posteKeysStatus[poste.id];
              const isProtected = Boolean(status?.isProtected);
              const isEditing = editingPoste === poste.id;
              const isSaving = savingPoste === poste.id;
              const holderName = posteHolders[poste.id];

              return (
                <div
                  key={poste.id}
                  className={`rounded-2xl border p-4 transition-all ${
                    isEditing
                      ? 'border-blue-400 bg-blue-50/30 ring-4 ring-blue-500/10'
                      : isProtected
                        ? 'border-emerald-200/80 bg-emerald-50/20'
                        : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                          isProtected
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'bg-slate-900 text-white'
                        }`}
                      >
                        {poste.code}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-extrabold text-slate-900 truncate">
                            {poste.label}
                          </span>
                          {isProtected ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                              <Lock className="w-3 h-3" /> Protégé
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">
                              <Unlock className="w-3 h-3" /> Accès libre
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                          Responsable : <span className="text-slate-700 font-semibold">{holderName || 'Non assigné'}</span>
                          {status?.updatedAt && (
                            <span className="ml-2 text-slate-400">
                              · Màj {new Date(status.updatedAt).toLocaleDateString('fr-FR')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {isAdmin && !isEditing && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditor(poste.id)}
                          disabled={isSaving}
                          className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-blue-600 text-white text-[11px] font-bold transition-colors"
                        >
                          {isProtected ? 'Modifier la clé' : 'Définir une clé'}
                        </button>
                        {isProtected && (
                          <button
                            type="button"
                            onClick={() => handleRemoveKey(poste.id)}
                            disabled={isSaving}
                            title="Retirer la clé de sécurité (remettre en accès libre)"
                            className="p-1.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors"
                          >
                            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {isAdmin && isEditing && (
                    <div className="mt-4 pt-3.5 border-t border-slate-200/80 space-y-3">
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            type={showDraftKey ? 'text' : 'password'}
                            value={draftKey}
                            onChange={(e) => setDraftKey(e.target.value)}
                            placeholder={`Saisissez ou générez une clé (min. 4 car.)`}
                            autoComplete="off"
                            className="w-full bg-white border border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 rounded-xl pl-3 pr-16 py-2 text-xs font-mono font-bold text-slate-900 outline-none"
                          />
                          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => setShowDraftKey((v) => !v)}
                              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                              title={showDraftKey ? 'Masquer' : 'Afficher'}
                            >
                              {showDraftKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={handleCopy}
                              disabled={!draftKey.trim()}
                              className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 disabled:opacity-40"
                              title="Copier la clé"
                            >
                              {copiedKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleGenerate(poste.code)}
                          className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-extrabold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                          title="Générer une clé aléatoire sécurisée"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          <span>Générer</span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[10px] text-slate-500">
                          La clé est chiffrée en base : copiez-la avant d’enregistrer pour la remettre à l’utilisateur.
                        </span>
                        <div className="flex items-center gap-1.5 ml-auto">
                          <button
                            type="button"
                            onClick={() => { setEditingPoste(null); setDraftKey(''); }}
                            disabled={isSaving}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-[11px] font-bold"
                          >
                            Annuler
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveKey(poste.id)}
                            disabled={isSaving || draftKey.trim().length < 4}
                            className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                            <span>Enregistrer</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── 2. Session Active & Sécurité JWT ── */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center space-x-3 border-b border-slate-100 pb-3">
          <div className="w-9 h-9 rounded-xl bg-blue-900 text-white flex items-center justify-center font-bold">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-wider">Session Active & Sécurité JWT</h3>
            <p className="text-xs text-slate-500 font-medium">Authentification sécurisée par token signé et protocole RBAC</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 space-y-1">
            <span className="text-slate-400">Utilisateur Connecté:</span>
            <div className="text-emerald-400 font-bold text-sm">{currentUser.name} ({currentUser.email})</div>
          </div>

          <div className="p-3 bg-slate-900 rounded-lg border border-slate-800 space-y-1">
            <span className="text-slate-400">Rôle Actuel (RBAC):</span>
            <div className="text-indigo-400 font-bold text-sm flex items-center space-x-1.5">
              <UserCheck className="w-3.5 h-3.5" />
              <span>{currentUser.role}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── 3. Matrice RBAC ── */}
      <div className="glass-card rounded-xl p-6 space-y-4">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">Matrice des Permissions par Rôle (RBAC)</h3>
        <p className="text-xs text-slate-400">Règles appliquées côté serveur (guards NestJS), pas seulement côté interface</p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-slate-400 uppercase font-semibold text-[10px]">
              <tr>
                <th className="p-3">Module / Action</th>
                <th className="p-3">ADMIN</th>
                <th className="p-3">COMPTABLE</th>
                <th className="p-3">GESTIONNAIRE</th>
                <th className="p-3">LECTEUR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              <tr>
                <td className="p-3 text-slate-200 font-medium">Saisie Écritures Journal</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-rose-400">Non</td>
                <td className="p-3 text-rose-400">Non</td>
              </tr>
              <tr>
                <td className="p-3 text-slate-200 font-medium">Facturation Client</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-rose-400">Non</td>
              </tr>
              <tr>
                <td className="p-3 text-slate-200 font-medium">Validation Facture / Écriture</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-rose-400">Non</td>
                <td className="p-3 text-rose-400">Non</td>
              </tr>
              <tr>
                <td className="p-3 text-slate-200 font-medium">Administration & Clés de sécurité par poste</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-rose-400">Non</td>
                <td className="p-3 text-rose-400">Non</td>
                <td className="p-3 text-rose-400">Non</td>
              </tr>
              <tr>
                <td className="p-3 text-slate-200 font-medium">Consultation Bilan & Compte de Résultat</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-emerald-400">Oui</td>
                <td className="p-3 text-emerald-400">Oui (Lecture seule)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
