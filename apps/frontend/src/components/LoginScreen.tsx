import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, AlertCircle, Loader2, LogIn, KeyRound, Briefcase } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../services/api';
import { AuthLayout } from './AuthLayout';
import { WORK_POSTES, WorkPosteId, saveWorkPoste } from '../utils/workPostes';

export const LoginScreen: React.FC = () => {
  const { login, loginWithPosteKey } = useAuth();
  const [loginMode, setLoginMode] = useState<'account' | 'poste-key'>('account');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  const [selectedPoste, setSelectedPoste] = useState<string>('');
  const [posteKey, setPosteKey] = useState('');
  const [showPosteKey, setShowPosteKey] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      if (loginMode === 'poste-key') {
        const { posteId } = await loginWithPosteKey(posteKey.trim(), selectedPoste || undefined);
        if (posteId) {
          saveWorkPoste(posteId as WorkPosteId);
        }
      } else {
        await login(email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Identifiants incorrects ou erreur de serveur');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title={loginMode === 'poste-key' ? 'Accès par clé de poste' : 'Ravi de vous revoir'}
      subtitle={
        loginMode === 'poste-key'
          ? 'Connectez-vous directement à votre espace de travail dédié'
          : 'Accédez à votre espace comptable SYSCOHADA'
      }
      showNavToggle={true}
    >
      {/* Sélecteur de mode de connexion : Compte classique ou Clé de poste */}
      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 border border-slate-200/80 mb-5">
        <button
          type="button"
          onClick={() => {
            setLoginMode('account');
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all ${
            loginMode === 'account'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Mail className="w-3.5 h-3.5" />
          <span>Compte principal</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setLoginMode('poste-key');
            setError(null);
          }}
          className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-extrabold transition-all ${
            loginMode === 'poste-key'
              ? 'bg-white text-[#2563eb] shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Clé de poste</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="flex items-center space-x-2 bg-red-50 border border-red-200 text-red-700 text-xs rounded-2xl p-4 font-medium animate-shake">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        {loginMode === 'poste-key' ? (
          <>
            {/* Poste selector (optionnel : détection auto ou ciblage explicite) */}
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5 uppercase tracking-wider">
                Poste de travail
              </label>
              <div className="relative group">
                <Briefcase className="w-4 h-4 text-slate-400 group-focus-within:text-[#2563eb] absolute left-4 top-1/2 -translate-y-1/2 transition-colors pointer-events-none" />
                <select
                  value={selectedPoste}
                  onChange={(e) => setSelectedPoste(e.target.value)}
                  className="w-full bg-[#f8fafc] border border-slate-200 focus:bg-white focus:border-[#2563eb] focus:ring-4 focus:ring-blue-500/10 rounded-2xl pl-11 pr-4 py-3.5 text-xs text-slate-900 font-bold outline-none transition-all duration-200"
                >
                  <option value="">Détection automatique depuis ma clé</option>
                  {WORK_POSTES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} — {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Security Key Field */}
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5 uppercase tracking-wider">
                <span className="text-red-500 mr-0.5">*</span>Clé de sécurité du poste
              </label>
              <div className="relative group">
                <KeyRound className="w-4 h-4 text-slate-400 group-focus-within:text-[#2563eb] absolute left-4 top-1/2 -translate-y-1/2 transition-colors" />
                <input
                  type={showPosteKey ? 'text' : 'password'}
                  value={posteKey}
                  onChange={(e) => setPosteKey(e.target.value)}
                  required
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Ex. CPT-849-XK2"
                  className="w-full bg-[#f8fafc] border border-slate-200 focus:bg-white focus:border-[#2563eb] focus:ring-4 focus:ring-blue-500/10 rounded-2xl pl-11 pr-12 py-3.5 text-xs font-mono text-slate-900 font-bold outline-none transition-all duration-200 placeholder:font-sans placeholder:text-slate-400 placeholder:font-normal"
                />
                <button
                  type="button"
                  onClick={() => setShowPosteKey(!showPosteKey)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1.5 rounded-xl transition-all"
                  title={showPosteKey ? 'Masquer la clé' : 'Afficher la clé'}
                >
                  {showPosteKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                Demandez votre clé personnelle à l’administrateur (<em>Administrateur → Sécurité</em>). Vous accéderez directement à votre espace dédié.
              </p>
            </div>
          </>
        ) : (
          <>
            {/* Email Field */}
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5 uppercase tracking-wider">
                <span className="text-red-500 mr-0.5">*</span>Adresse e-mail
              </label>
              <div className="relative group">
                <Mail className="w-4 h-4 text-slate-400 group-focus-within:text-[#2563eb] absolute left-4 top-1/2 -translate-y-1/2 transition-colors" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="votre.email@entreprise.cg"
                  className="w-full bg-[#f8fafc] border border-slate-200 focus:bg-white focus:border-[#2563eb] focus:ring-4 focus:ring-blue-500/10 rounded-2xl pl-11 pr-4 py-3.5 text-xs text-slate-900 font-bold outline-none transition-all duration-200 placeholder:text-slate-400 placeholder:font-normal"
                />
              </div>
            </div>

            {/* Password Field with Eye Toggle */}
            <div>
              <label className="block text-xs font-extrabold text-slate-700 mb-1.5 uppercase tracking-wider">
                <span className="text-red-500 mr-0.5">*</span>Mot de passe
              </label>
              <div className="relative group">
                <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-[#2563eb] absolute left-4 top-1/2 -translate-y-1/2 transition-colors" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  placeholder="Mot de passe"
                  className="w-full bg-[#f8fafc] border border-slate-200 focus:bg-white focus:border-[#2563eb] focus:ring-4 focus:ring-blue-500/10 rounded-2xl pl-11 pr-12 py-3.5 text-xs text-slate-900 font-bold outline-none transition-all duration-200 placeholder:text-slate-400 placeholder:font-normal"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 p-1.5 rounded-xl transition-all"
                  title={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Remember me & Forgot password */}
            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center space-x-2 text-slate-600 font-semibold cursor-pointer group">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-[#2563eb] focus:ring-[#2563eb] cursor-pointer"
                />
                <span className="group-hover:text-slate-900 transition-colors">Se souvenir de moi</span>
              </label>

              <Link
                to="/forgot-password"
                className="text-xs font-extrabold text-[#2563eb] hover:text-[#1d4ed8] hover:underline transition-all"
              >
                Mot de passe oublié ?
              </Link>
            </div>
          </>
        )}

        {/* Primary Action Button */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-4 px-6 rounded-full bg-gradient-to-r from-[#3b82f6] to-[#2563eb] hover:from-[#2563eb] hover:to-[#1d4ed8] active:scale-[0.99] text-white font-extrabold text-xs shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-500/40 transition-all duration-200 flex items-center justify-center space-x-2 mt-3 disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting ? (
            <Loader2 className="w-4 h-4 animate-spin text-white" />
          ) : (
            <>
              {loginMode === 'poste-key' ? <KeyRound className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              <span>{loginMode === 'poste-key' ? 'Accéder à mon espace de travail' : 'Se connecter'}</span>
            </>
          )}
        </button>

        {/* Back to landing link */}
        <div className="text-center pt-3">
          <Link to="/" className="text-slate-400 hover:text-slate-700 text-xs font-semibold transition-colors">
            ← Voir la landing page
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
};

export default LoginScreen;
