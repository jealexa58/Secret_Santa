import { useState, type FormEvent } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import { CURRENCIES, THEME_STYLES } from '../data/questionnaireOptions';
import { santaService } from '../lib/santaService';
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
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [budgetCurrency, setBudgetCurrency] = useState('COP');
  const [preventSameHousehold, setPreventSameHousehold] = useState(true);
  const [themeColor, setThemeColor] = useState<ThemeColor>('pine');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const resetAndClose = () => {
    setName('');
    setFamilyName('');
    setDescription('');
    setEventDate('2026-12-24');
    setBudgetMin('');
    setBudgetMax('');
    setBudgetCurrency('COP');
    setPreventSameHousehold(true);
    setThemeColor('pine');
    setError('');
    onClose();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !familyName.trim()) {
      setError('Por favor ingresa el nombre del intercambio y el de la familia.');
      return;
    }

    const parsedMin = budgetMin.trim() ? Number(budgetMin) : null;
    const parsedMax = budgetMax.trim() ? Number(budgetMax) : null;
    if (
      parsedMin != null &&
      !Number.isNaN(parsedMin) &&
      parsedMax != null &&
      !Number.isNaN(parsedMax) &&
      parsedMin > parsedMax
    ) {
      setError('El presupuesto mínimo no puede ser mayor que el presupuesto máximo.');
      return;
    }

    setSubmitting(true);
    try {
      const list = await santaService.masterCreateList(adminPassword, {
        name: name.trim(),
        family_name: familyName.trim(),
        description: description.trim(),
        event_date: eventDate || null,
        budget_min: parsedMin != null && !Number.isNaN(parsedMin) ? parsedMin : null,
        budget_amount: parsedMax != null && !Number.isNaN(parsedMax) ? parsedMax : null,
        budget_currency: budgetCurrency,
        prevent_same_household: preventSameHousehold,
        theme_color: themeColor,
      });
      resetAndClose();
      onCreated(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la lista.');
    } finally {
      setSubmitting(false);
    }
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#9B2335]/10 px-2.5 py-1 text-xs font-semibold text-[#9B2335]">
              🎄 Nueva lista familiar privada
            </span>
            <h2 className="mt-2 font-display text-2xl font-semibold text-[#0F3D2E]">
              Crear Amigo Secreto de Navidad
            </h2>
            <p className="mt-1 text-xs text-[#54635B]">
              Al crearla pasarás directo a registrar a las personas de la familia, definir las reglas de exclusión y generar su clave/enlace personal.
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
              placeholder="Ej. Traer regalo envuelto y el postre favorito de tu Amigo Secreto."
              className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#0F3D2E]"
            />
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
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
              <label className="mb-1 block text-xs font-semibold text-[#2A3530]">Moneda</label>
              <select
                value={budgetCurrency}
                onChange={(e) => setBudgetCurrency(e.target.value)}
                className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                Presupuesto mínimo del regalo
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={budgetMin}
                onChange={(e) => setBudgetMin(e.target.value)}
                placeholder="Ej. 50000"
                className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                Presupuesto máximo del regalo
              </label>
              <input
                type="number"
                min={0}
                step="any"
                value={budgetMax}
                onChange={(e) => setBudgetMax(e.target.value)}
                placeholder="Ej. 100000"
                className="w-full rounded-xl border border-[#0F3D2E]/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0F3D2E]"
              />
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
                Evitar sorteos dentro del mismo hogar / pareja
              </p>
              <p className="text-xs text-[#54635B]">
                Quienes compartan hogar o pareja no podrán sacarse entre sí.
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
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 text-[#F5D799]" />
              )}
              Crear y agregar familiares →
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
