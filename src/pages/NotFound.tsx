import React from 'react';
import { Link } from 'react-router-dom';
import { Home, Flame, GlassWater } from 'lucide-react';

export const NotFound: React.FC = () => {
  return (
    <main
      className="min-h-screen flex items-center justify-center p-6 text-white"
      style={{ backgroundColor: '#050505' }}
    >
      <div className="max-w-md w-full rounded-3xl border border-[#F2BC1B]/30 bg-[#0D151D] p-8 text-center shadow-2xl space-y-6">
        <p className="text-xs font-black uppercase tracking-[0.25em] text-[#F2BC1B]">
          Erro 404
        </p>
        <div className="space-y-2">
          <h1 className="text-3xl font-serif font-bold text-white">
            Página não encontrada
          </h1>
          <p className="text-sm text-[#C4B9AB]">
            O endereço acessado não existe ou foi movido. Escolha um dos catálogos abaixo para continuar.
          </p>
        </div>

        <div className="flex flex-col gap-3 pt-2">
          <Link
            to="/"
            className="w-full py-3.5 px-5 rounded-xl font-bold text-sm text-black flex items-center justify-center gap-2 transition-transform hover:scale-[1.02]"
            style={{ background: 'linear-gradient(135deg, #F2BC1B, #FFD700)' }}
          >
            <Home size={18} />
            Voltar ao Início
          </Link>
          <div className="grid grid-cols-2 gap-3">
            <Link
              to="/adega"
              className="py-3 px-4 rounded-xl font-bold text-xs border border-[#F2BC1B]/30 text-[#F2BC1B] hover:bg-white/5 flex items-center justify-center gap-2 transition-colors"
            >
              <GlassWater size={16} />
              Adega
            </Link>
            <Link
              to="/tabacaria"
              className="py-3 px-4 rounded-xl font-bold text-xs border border-[#F2BC1B]/30 text-[#F2BC1B] hover:bg-white/5 flex items-center justify-center gap-2 transition-colors"
            >
              <Flame size={16} />
              Tabacaria
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
};
