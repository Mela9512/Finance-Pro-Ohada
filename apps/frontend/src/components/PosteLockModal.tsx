import React, { useEffect, useState } from 'react';
import { Lock, KeyRound, Eye, EyeOff, AlertCircle, Loader2, ShieldCheck, X, ArrowRight } from 'lucide-react';
import { api, ApiError } from '../services/api';
import {
  WORK_POSTES,
  WorkPosteId,
  PosteHoldersMap,
  PosteKeysStatusMap,
  getWorkPosteConfig,
} from '../utils/workPostes';

interface PosteLockModalProps {
  mode: 'modal' | 'overlay';
  posteId: WorkPosteId;
  posteHolders: PosteHoldersMap;
  posteKeysStatus?: PosteKeysStatusMap;
  onUnlocked: (posteId: WorkPosteId) => void;
  onCancel?: () => void;
  onPickOtherPoste?: (posteId: WorkPosteId) => void;
}

export const PosteLockModal: React.FC<PosteLockModalProps> = ({
  mode,
  posteId,
  posteHolders,
  posteKeysStatus,
  onUnlocked,
  onCancel,
  onPickOtherPoste,
}) => {
  const [securityKey, setSecurityKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const cfg = getWorkPosteConfig(posteId);
  const holderName = posteHolders[posteId];

  useEffect(() => {
    setSecurityKey('');
    setError(null);
    setShowKey(false);
  }, [posteId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = securityKey.trim();
    if (!cleaned) {
      setError('Veuillez saisir la clé de sécurité du poste.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await api.verifyPosteKey(posteId, cleaned);
      setSecurityKey('');
      onUnlocked(posteId);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Clé de sécurité incorrecte. Veuillez réessayer.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const card = (
    <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200/90 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0B0625] via-[#1E1060] to-[#2563EB] px-6 py-5 text-white relative">
        {mode === 'modal' && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="absolute top-4 right-4 p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
            title="Annuler"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 shadow-inner">
            <Lock className="w-5 h-5 text-blue-200" />
          </div>
          <div className="min-w-0 pr-6">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md bg-white/15 text-blue-100">
                {cfg.code}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
                Accès protégé
              </span>
            </div>
            <h3 className="text-base font-black tracking-tight mt-1 truncate">{cfg.label}</h3>
            {holderName && (
              <p className="text-[11px] text-white/75 font-medium truncate">{holderName}</p>
            )}
          </div>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <p className="text-xs text-slate-600 leading-relaxed">
          Cet espace de travail est sécurisé par une <strong>clé de sécurité personnelle</strong>.
          Saisissez la clé attribuée au poste <strong>{cfg.label}</strong> pour y accéder.
        </p>

        {error && (
          <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-2xl px-3.5 py-3 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-extrabold text-slate-700 uppercase tracking-wider mb-1.5">
            Clé de sécurité du poste
          </label>
          <div className="relative">
            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type={showKey ? 'text' : 'password'}
              value={securityKey}
              onChange={(e) => setSecurityKey(e.target.value)}
              autoFocus
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder={`Ex. ${cfg.code}-XXX-XXX`}
              className="w-full bg-slate-50 border border-slate-200 focus:bg-white focus:border-[#2563EB] focus:ring-4 focus:ring-blue-500/10 rounded-2xl pl-10 pr-11 py-3 text-sm font-mono font-bold text-slate-900 outline-none transition-all placeholder:font-sans placeholder:font-normal placeholder:text-slate-400"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              title={showKey ? 'Masquer la clé' : 'Afficher la clé'}
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          {mode === 'modal' && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-4 py-3 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold transition-colors"
            >
              Annuler
            </button>
          )}
          <button
            type="submit"
            disabled={submitting || !securityKey.trim()}
            className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-[#2563EB] to-[#4F46E5] hover:from-[#1D4ED8] hover:to-[#4338CA] text-white font-extrabold text-xs shadow-lg shadow-blue-500/25 inline-flex items-center justify-center gap-2 transition-all disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>Accéder à l’espace {cfg.code}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </div>

        {mode === 'overlay' && onPickOtherPoste && (
          <div className="pt-4 border-t border-slate-100 space-y-2">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Ou changer de poste de travail
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WORK_POSTES.filter((p) => p.id !== posteId).map((p) => {
                const isLocked = Boolean(posteKeysStatus?.[p.id]?.isProtected);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onPickOtherPoste(p.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 text-[11px] font-bold transition-colors"
                  >
                    {isLocked && <Lock className="w-3 h-3 text-slate-400" />}
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </form>
    </div>
  );

  if (mode === 'modal') {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
        {card}
      </div>
    );
  }

  return (
    <div className="flex-1 flex items-center justify-center min-h-[75vh] p-4">
      {card}
    </div>
  );
};
