import { useState, type FormEvent } from 'react';
import { Check, Copy, Loader2, MessageCircle, Sparkles, X } from 'lucide-react';
import { CURRENCIES, THEME_STYLES } from '../data/questionnaireOptions';
import { santaService } from '../lib/santaService';
import { buildListInviteUrl, buildWhatsAppShareUrl } from '../lib/urlHelpers';
import type { SantaListSummary, ThemeColor } from '../types/santa';

interface CreateListModalProps {
  isOpen: boolean;
  adminPassword: string;
  onClose: () => void;
  onCreated: (list: SantaListSummary) => void;
}

export function CreateListModal({
  isOpen,
  adminPassword,
  onClose,
  onCreated,
}: CreateListModalProps) {
  const [name, setName] = useState('');
  const [familyName, setFamilyName] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('2026-12-24');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetCurrency, setBudgetCurrency] = useState('COP');
  const [preventSameHousehold, setPreventSameHousehold] = useState(true);
  const [themeColor, setThemeColor] = useState<ThemeColor>('pine');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdList, setCreatedList] = useState<SantaListSummary | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!isOpen) return null;

  const resetAndClose = () => {
    setName('');
    setFamilyName('');
    setDescription('');
    setEventDate('2026-12-24');
    setBudgetAmount('');
    setBudgetCurrency('COP');
    setPreventSameHousehold(true);
    setThemeColor('pine');
    setError('');
    setCreatedList(null);
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !familyName.trim()) {
      setError('Por favor ingresa el nombre del intercambio y el de la familia.');
      return;
    }

    setSubmitting(true);
    try {
      const parsedBudget = budgetAmount.trim() ? Number(budgetAmount) : null;
      const list = await santaService.masterCreateList(adminPassword, {
        name: name.trim(),
        family_name: familyName.trim(),
        description: description.trim(),
        event_date: eventDate || null,
        budget_amount: parsedBudget && !Number.isNaN(parsedBudget) ? parsedBudget : null,
        budget_currency: budgetCurrency,
        prevent_same_household: preventSameHousehold,
        theme_color: themeColor,
      });
      setCreatedList(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la lista.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyInvite = async () => {
    if (!createdList) return;
    await navigator.clipboard.writeText(buildListInviteUrl(createdList.slug));
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#E8B85A]/35 bg-[#FAF6F0] p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={resetAndClose}
          className="absolute top-5 right-5 rounded-full p-2 text-[#54635B] transition hover:bg-black/5"
          aria-label="Cerrar"
        >
          <X className="h-5 w-5" />
        </button>

        {createdList ? (
          <div className="space-y-5">
            <div className="flex flex-col items-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F3D2E] text-[#F5D799] shadow-md">
                <Sparkles className="h-7 w-7" />
              </div>
              <h2 className="mt-3 font-display text-2xl font-semibold text-[#0F3D2E]">
                ¡Lista familiar privada creada!
              </h2>
              <p className="mt-1 text-sm text-[#54635B]">
                Esta lista es completamente invisible para otras familias. Comparte el enlace o código únicamente con los miembros de <strong>{createdList.family_name}</strong>.
              </p>
            </div>

            <div className="rounded-2xl border border-[#0F3D2E]/15 bg-white p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#54635B]">
                Código exclusivo de la familia
              </p>
              <p className="mt-1 font-mono text-lg font-bold text-[#0F3D2E]">
                {createdList.slug}
              </p>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#0F3D2E]/10 pt-3">
                <span className="text-xs font-semibold text-[#54635B]">
                  Enlace directo de invitación
                </span>
                <button
                  type="button"
                  onClick={copyInvite}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#0F3D2E]/10 px-2.5 py-1 text-xs font-semibold text-[#0F3D2E] hover:bg-[#0F3D2E]/15"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedUrl ? 'Copiado' : 'Copiar enlace'}
                </button>
              </div>
              <p className="mt-2 break-all rounded-xl bg-[#FAF6F0] px-3 py-2 font-mono text-xs text-[#2B3731]">
                {buildListInviteUrl(createdList.slug)}
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-between">
              <a
                href={buildWhatsAppShareUrl(
                  `🎄 ¡Hola ${createdList.family_name}! Ya está abierta nuestra lista privada de *${createdList.name}*.\n\nEntra aquí para llenar tu cuestionario de regalo y postre 🎁🍰:\n${buildListInviteUrl(createdList.slug)}`
                )}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366]/15 px-4 py-2.5 text-sm font-semibold text-[#126D34] hover:bg-[#25D366]/25"
              >
                <MessageCircle className="h-4 w-4" />
                Invitar por WhatsApp
              </a>

              <button
                type="button"
                onClick={() => {
                  const res = createdList;
                  resetAndClose();
                  onCreated(res);
                }}
                className="rounded-xl bg-[#0F3D2E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#15523E]"
              >
                Administrar esta lista →
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#9B2335]/10 px-2.5 py-1 text-xs font-semibold text-[#9B2335]">
                🎄 Nueva lista familiar privada
              </span>
              <h2 className="mt-2 font-display text-2xl font-semibold text-[#0F3D2E]">
                Crear Amigo Secreto de Navidad
              </h2>
              <p className="mt-1 text-xs text-[#54635B]">
                Cada lista queda aislada para su propia familia y solo se gestiona desde tu Perfil Administrador.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                  Familia o grupo *
                </label>
                <input
                  type="text"
                  required
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  placeholder="Ej. Familia Rodríguez"
                  className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                  Nombre del intercambio *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Navidad Nochebuena 2026"
                  className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                Notas e instrucciones (opcional)
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ej. Traer regalo envuelto y el postre elegido para compartir después de la cena."
                className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0F3D2E]"
              />
            </div>

            <div className="grid gap-3.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                  Fecha del evento
                </label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                  Presupuesto sugerido
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={budgetAmount}
                  onChange={(e) => setBudgetAmount(e.target.value)}
                  placeholder="Ej. 100000"
                  className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#2A3530]">Moneda</label>
                <select
                  value={budgetCurrency}
                  onChange={(e) => setBudgetCurrency(e.target.value)}
                  className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#0F3D2E]/12 bg-white p-3.5 transition hover:border-[#0F3D2E]/25">
              <input
                type="checkbox"
                checked={preventSameHousehold}
                onChange={(e) => setPreventSameHousehold(e.target.checked)}
                className="mt-1 h-4 w-4 rounded accent-[#0F3D2E]"
              />
              <div>
                <p className="text-sm font-semibold text-[#0F3D2E]">
                  Evitar sorteos dentro del mismo hogar / sub-familia
                </p>
                <p className="text-xs text-[#54635B]">
                  Si dos personas registran el mismo hogar, no podrán sacarse entre sí.
                </p>
              </div>
            </label>

            <div>
              <label className="mb-2 block text-xs font-semibold text-[#2A3530]">
                Tema navideño de la lista
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(Object.keys(THEME_STYLES) as ThemeColor[]).map((color) => {
                  const style = THEME_STYLES[color];
                  const active = themeColor === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setThemeColor(color)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        active
                          ? 'border-[#0F3D2E] bg-white shadow-sm ring-2 ring-[#0F3D2E]/20'
                          : 'border-[#0F3D2E]/12 bg-white/60 hover:bg-white'
                      }`}
                    >
                      <span className={`h-3.5 w-3.5 rounded-full ${style.dot}`} />
                      <span className="truncate">{style.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={resetAndClose}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#54635B] hover:bg-black/5"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D2E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#15523E] disabled:opacity-60"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Crear lista privada
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
