import React, { useState } from 'react';
import { useOrders } from '../../context/useOrders';
import { useAuth } from '../../context/useAuth';
import { isOfflineMode } from '../../lib/supabase';
import type { Order } from '../../types';
import { ShieldAlert, X, Lock, CheckCircle2 } from 'lucide-react';

interface CancelOrderModalProps {
  order: Order;
  onClose: () => void;
}

export const CancelOrderModal: React.FC<CancelOrderModalProps> = ({ order, onClose }) => {
  const { updateOrderStatus } = useOrders();
  const { profile } = useAuth();
  const [adminPassword, setAdminPassword] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!isOfflineMode) {
      // Online com Neon Auth: valida autorização via sessão autenticada e RLS no servidor
      if (profile?.role !== 'ADMIN' || profile.store_id !== order.store_id) {
        setError('Apenas administradores autenticados desta loja podem cancelar pedidos.');
        return;
      }
    } else {
      // Modo offline local: exige PIN configurado no dispositivo (sem senha hardcoded no código)
      if (!adminPassword.trim()) {
        setError('Por favor, informe o PIN de administrador configurado no terminal.');
        return;
      }
      const customAdminPin = localStorage.getItem(`op_pin_ADMIN_${order.store_id}`) || localStorage.getItem('op_pin_ADMIN');
      if (!customAdminPin || adminPassword.trim() !== customAdminPin.trim()) {
        setError('PIN de administrador incorreto ou não configurado neste terminal.');
        return;
      }
    }

    try {
      setLoading(true);
      await updateOrderStatus(order.id, 'CANCELADO', reason.trim() || 'Cancelado pelo Administrador');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cancelar o pedido. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#100810] border border-red-500/30 rounded-3xl max-w-md w-full p-6 text-white relative animate-slide-up shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-gray-400 hover:text-white transition-colors"
        >
          <X size={20} />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-red-950/60 border border-red-500/40 flex items-center justify-center text-red-400">
            <ShieldAlert size={24} />
          </div>
          <div>
            <h3 className="text-lg font-serif font-bold text-red-400">Cancelar Pedido #{order.order_number}</h3>
            <p className="text-xs text-[#9B8E7D]">
              {isOfflineMode ? 'Requer PIN de Administrador configurado no terminal' : 'Confirmado via sessão administrativa autenticada'}
            </p>
          </div>
        </div>

        <form onSubmit={handleCancel} className="space-y-4">
          {isOfflineMode && (
            <div>
              <label className="block text-xs font-bold text-[#C9963C] mb-1 flex items-center gap-1.5">
                <Lock size={12} /> PIN do Administrador *
              </label>
              <input
                type="password"
                placeholder="Digite o PIN de Admin"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                className="w-full bg-[#080508] border border-[#C9963C]/30 rounded-xl px-4 py-3 text-sm text-white outline-none focus:border-red-500 tracking-wider font-bold"
                autoFocus
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#9B8E7D] mb-1">
              Motivo do Cancelamento (Opcional)
            </label>
            <textarea
              rows={2}
              placeholder="Ex: Cliente desistiu, item esgotado..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-[#080508] border border-white/10 rounded-xl p-3 text-xs text-white outline-none focus:border-[#C9963C] resize-none"
              autoFocus={!isOfflineMode}
            />
          </div>

          {error && (
            <div className="p-3 bg-red-950/70 border border-red-500/50 text-red-300 text-xs rounded-xl text-center font-medium animate-shake">
              {error}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-gray-300 font-bold rounded-xl text-xs transition-colors"
            >
              Voltar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-3 bg-red-600 hover:bg-red-700 text-white font-extrabold rounded-xl text-xs transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={16} />
              <span>{loading ? 'Cancelando...' : 'Confirmar Cancelamento'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
