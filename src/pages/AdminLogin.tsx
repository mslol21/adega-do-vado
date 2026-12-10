import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Flame, GlassWater, ArrowRight, ArrowLeft } from 'lucide-react';
import { supabase, isOfflineMode } from '../lib/supabase';

const STORES = [
  { id: 'tabacaria', label: 'Tabacaria do Vado', icon: <Flame size={24} />, color: '#F2BC1B', path: '/admin/tabacaria' },
  { id: 'adega', label: 'Adega do Vado', icon: <GlassWater size={24} />, color: '#F2BC1B', path: '/admin/adega' },
];

const ADMIN_PASSWORD = (import.meta.env.VITE_ADMIN_PASSWORD || '').trim();
const DEFAULT_LOGIN_DOMAIN = 'adegadovado.com.br';

/**
 * Converte um username simples (ex: "admin") para o identificador de conta no Neon Auth
 * (ex: "admin@adegadovado.com.br"). Se o operador já informar um e-mail completo, mantém como está.
 */
function resolveLoginEmail(rawInput: string): string {
  const cleaned = rawInput.trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned.includes('@')) return cleaned;
  return `${cleaned}@${DEFAULT_LOGIN_DOMAIN}`;
}

export const AdminLogin: React.FC = () => {
  const navigate = useNavigate();
  const [selectedStore, setSelectedStore] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStore || submitting) return;
    setError('');
    if (isOfflineMode) {
      if (!ADMIN_PASSWORD) {
        setError('Modo offline sem senha local configurada. Configure o Neon (VITE_NEON_URL / VITE_NEON_AUTH_URL) para login seguro.');
        return;
      }
      if (password === ADMIN_PASSWORD) {
        sessionStorage.setItem('admin_auth', 'true');
        navigate(STORES.find(s => s.id === selectedStore)?.path || '/admin/tabacaria');
      } else setError('Senha incorreta.');
      return;
    }

    const loginEmail = resolveLoginEmail(username);
    if (!loginEmail || !password) {
      setError('Informe usuário e senha.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: loginEmail,
        password,
      });
      if (signInError) throw signInError;
      const userId = data.user?.id || data.session?.user?.id;
      if (!userId) throw new Error('Sessão não confirmada.');
      const { data: profile, error: profileError } = await supabase.from('profiles')
        .select('role').eq('user_id', userId).eq('store_id', selectedStore).maybeSingle();
      if (profileError) throw profileError;
      if (profile?.role !== 'ADMIN') {
        await supabase.auth.signOut();
        throw new Error('Esta conta não tem autorização administrativa para essa loja.');
      }
      sessionStorage.setItem('admin_auth', 'true');
      navigate(STORES.find(s => s.id === selectedStore)?.path || '/admin/adega');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      const lower = raw.toLowerCase();
      if (lower.includes('invalid') && (lower.includes('password') || lower.includes('credentials') || lower.includes('email'))) {
        setError('Usuário ou senha incorretos.');
      } else if (lower.includes('not verified') || lower.includes('verify')) {
        setError('Esta conta ainda não teve o acesso liberado/verificado no Neon Auth.');
      } else {
        setError(raw || 'Não foi possível autenticar. Verifique suas credenciais.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: '#0D151D' }}>
      <div className="w-full max-w-md space-y-6 animate-slide-up">

        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center border"
            style={{ borderColor: '#F2BC1B40', background: '#F2BC1B10', color: '#F2BC1B' }}>
            <Lock size={28} />
          </div>
          <h1 className="text-2xl font-serif font-bold" style={{ color: '#F2BC1B' }}>Painel Administrativo</h1>
          <p className="text-sm mt-1" style={{ color: '#94A3B8' }}>Selecione a loja e entre com seu usuário e senha</p>
        </div>

        {/* Store selector */}
        <div className="grid grid-cols-2 gap-3">
          {STORES.map(s => (
            <button key={s.id} type="button" onClick={() => setSelectedStore(s.id)}
              className="p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-colors"
              style={{
                background: selectedStore === s.id ? `${s.color}20` : '#1D2B3A',
                borderColor: selectedStore === s.id ? s.color : `${s.color}30`,
                color: s.color,
              }}>
              {s.icon}
              <span className="text-xs font-bold">{s.label}</span>
            </button>
          ))}
        </div>

        {/* Login form */}
        {selectedStore && (
          <form onSubmit={handleLogin} className="space-y-4 animate-fade-in">
            {!isOfflineMode && (
              <input
                type="text"
                autoComplete="username"
                required
                placeholder="Usuário (ex: admin)"
                value={username}
                onChange={e => { setUsername(e.target.value); setError(''); }}
                autoFocus
                className="w-full rounded-xl p-4 text-center outline-none text-sm font-medium"
                style={{ background: '#1D2B3A', border: '1px solid #F2BC1B30', color: '#FFFFFF' }}
              />
            )}
            <input
              type="password"
              autoComplete={!isOfflineMode ? 'current-password' : 'off'}
              required
              placeholder="Senha de acesso"
              value={password}
              onChange={e => { setPassword(e.target.value); setError(''); }}
              autoFocus={isOfflineMode}
              className="w-full rounded-xl p-4 text-center outline-none text-sm font-medium"
              style={{ background: '#1D2B3A', border: '1px solid #F2BC1B30', color: '#FFFFFF' }}
            />
            {error && <p className="text-red-400 text-xs text-center">{error}</p>}
            <button type="submit" disabled={submitting}
              className="w-full py-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-transform hover:scale-[1.02] disabled:opacity-60"
              style={{ background: 'linear-gradient(135deg, #F2BC1B, #FFD700)', color: '#0D151D' }}>
              {submitting ? 'Verificando...' : 'Entrar no Painel'} <ArrowRight size={18} />
            </button>
          </form>
        )}

        <div className="text-center pt-2">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-[#F2BC1B] transition-colors"
          >
            <ArrowLeft size={14} />
            Voltar aos Catálogos
          </Link>
        </div>
      </div>
    </div>
  );
};
