import { useState, type FormEvent } from 'react';
import { AlertTriangle, KeyRound, Loader2, Trash2, X } from 'lucide-react';
import { santaService } from '../lib/santaService';

interface DeleteListModalProps {
  target: { slug: string; name: string; family_name: string } | null;
  onClose: () => void;
  onDeleted: () => void;
}

export function DeleteListModal({ target, onClose, onDeleted }: DeleteListModalProps) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!target) return null;

  const handleClose = () => {
    if (busy) return;
    setPassword('');
    setError('');
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!password.trim()) {
      setError('Ingresa tu contraseña de administrador para confirmar.');
      return;
    }

    setBusy(true);
    try {
      await santaService.masterDeleteList(password, target.slug);
      setPassword('');
      setError('');
      onDeleted();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo eliminar la lista. Verifica tu clave.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-red-300/60 bg-[#FAF6F0] p-6 shadow-2xl">
        <button
          type="button"
          onClick={handleClose}
          className="absolute top-4 right-4 rounded-full p-2 text-[#54635B] hover:bg-black/5"
          aria-label="Cerrar"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100 text-red-700">
          <Trash2 className="h-6 w-6" />
        </div>

        <h2 className="mt-4 font-display text-2xl font-semibold text-red-950">
          Eliminar lista familiar
        </h2>

        <p className="mt-1.5 text-xs leading-relaxed text-[#4E5C55]">
          Estás a punto de eliminar permanentemente{' '}
          <strong className="text-[#18221D]">{target.name}</strong> ({target.family_name}), junto con todos sus integrantes, reglas y sorteo. Esta acción no se puede deshacer.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-red-950">
              <KeyRound className="h-3.5 w-3.5" />
              Confirma con tu clave de administrador *
            </label>
            <input
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ingresa tu contraseña maestra"
              className="w-full rounded-2xl border border-red-200 bg-white px-4 py-3 text-sm outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={handleClose}
              disabled={busy}
              className="rounded-xl px-4 py-2.5 text-xs font-semibold text-[#54635B] hover:bg-black/5"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-red-700 disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              Eliminar definitivamente
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
