import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../../context/StoreContext';
import { Lock, Mail, Key, ShieldCheck, Factory, AlertCircle } from 'lucide-react';

export const AdminLoginModal = ({ isOpen, onClose, onOpenRegister }) => {
  const { loginAsAdmin, requestPasswordReset } = useStore();
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      setResetMessage('');
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!emailInput.trim() || !passwordInput) {
      setErrorMsg('Informe o e-mail e a senha do administrador.');
      return;
    }
    setIsSubmitting(true);
    try {
      const success = await loginAsAdmin(emailInput.trim(), passwordInput);
      if (success) {
        setPasswordInput('');
        onClose();
      } else {
        setErrorMsg('Credenciais inválidas ou conta sem permissão administrativa.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[9990] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col p-5 sm:p-7 shadow-2xl relative animate-fade-in my-auto">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3 mb-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center font-bold">
              <Lock size={22} />
            </div>
            <div>
              <span className="badge-gold uppercase tracking-wider text-[10px] mb-1 inline-block">
                ACESSO RESTRITO DE FÁBRICA
              </span>
              <h3 className="text-xl font-bold text-[var(--text-main)] font-['Outfit']">
                Login de Administrador
              </h3>
            </div>
          </div>
          <button onClick={onClose} className="text-[var(--text-muted)] hover:text-[var(--text-main)] font-bold p-1">
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto pr-1 space-y-4 text-xs">
          {errorMsg && (
            <div className="bg-red-500/10 border border-red-500/30 p-3 rounded-xl text-xs text-red-600 dark:text-red-400 mb-4 flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block font-bold text-[var(--text-muted)] uppercase mb-1">
                Email do Administrador da Fábrica
              </label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-3 text-[var(--text-muted)]" />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="admin@smddrop.com.br"
                  className="input-field pl-10 font-mono font-semibold"
                />
              </div>
              <span className="text-[10px] text-[var(--text-muted)] mt-1 block">
                Autenticação segura via Supabase Auth (JWT).
              </span>
            </div>

            {resetMessage && (
              <div className="bg-emerald-500/10 border border-emerald-500/30 p-3 rounded-xl text-xs text-emerald-600 dark:text-emerald-400">
                {resetMessage}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-bold text-[var(--text-muted)] uppercase">
                  Senha de Acesso
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    setErrorMsg('');
                    setResetMessage('');
                    if (!emailInput.trim() || !emailInput.includes('@')) {
                      setErrorMsg('Informe seu e-mail de administrador acima para receber o link de redefinição.');
                      return;
                    }
                    const res = await requestPasswordReset(emailInput.trim());
                    if (res?.success) {
                      setResetMessage(`Link de redefinição enviado para ${emailInput.trim()}. Verifique seu e-mail.`);
                    } else {
                      setErrorMsg(res?.error || 'Não foi possível enviar o link de recuperação.');
                    }
                  }}
                  className="text-[11px] font-bold text-amber-500 hover:underline"
                >
                  Esqueci minha senha
                </button>
              </div>
              <div className="relative">
                <Key size={16} className="absolute left-3 top-3 text-[var(--text-muted)]" />
                <input
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pl-10 font-mono"
                />
              </div>
            </div>

            <div className="pt-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full btn-gold justify-center py-3 text-sm font-bold shadow-lg disabled:opacity-50"
              >
                <ShieldCheck size={18} /> {isSubmitting ? 'Autenticando...' : 'Autenticar como Administrador'}
              </button>
            </div>

            <p className="text-[11px] text-center text-[var(--text-muted)] pt-3 border-t border-[var(--border-color)]">
              É um revendedor?{' '}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (onOpenRegister) onOpenRegister();
                }}
                className="text-amber-500 font-bold underline hover:text-amber-400"
              >
                Cadastre sua loja de revenda aqui
              </button>
            </p>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
};
