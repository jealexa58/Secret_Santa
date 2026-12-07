import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  CakeSlice,
  Gift,
  KeyRound,
  Loader2,
  Lock,
  Shield,
  Sparkles,
  TreePine,
} from 'lucide-react';
import { santaService } from '../lib/santaService';

interface HomeViewProps {
  onSelectList: (slug: string) => void;
  onOpenPersonalAccess: (slug: string, accessCode: string) => void;
  onOpenAdmin: () => void;
}

function extractSlugFromInput(raw: string): { slug: string; token: string | null } {
  const trimmed = raw.trim();
  try {
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      const parsed = new URL(trimmed);
      return {
        slug: parsed.searchParams.get('list')?.trim() || trimmed,
        token: parsed.searchParams.get('token')?.trim() || null,
      };
    }
  } catch {
    // ignore URL parse error
  }
  return { slug: trimmed, token: null };
}

export function HomeView({
  onSelectList,
  onOpenPersonalAccess,
  onOpenAdmin,
}: HomeViewProps) {
  const [entryMode, setEntryMode] = useState<'family' | 'pin'>('family');
  const [codeInput, setCodeInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFamilySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!codeInput.trim()) return;

    const { slug, token } = extractSlugFromInput(codeInput);
    setBusy(true);
    try {
      if (token) {
        await santaService.getParticipantByAccess(slug, token);
        onOpenPersonalAccess(slug, token);
        return;
      }
      await santaService.getListPublic(slug);
      onSelectList(slug);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No encontramos esa lista familiar. Verifica el código enviado por tu organizador.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!codeInput.trim() || !pinInput.trim()) return;

    const { slug } = extractSlugFromInput(codeInput);
    const pin = pinInput.trim();
    setBusy(true);
    try {
      await santaService.getParticipantByAccess(slug, pin);
      onOpenPersonalAccess(slug, pin);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código de familia o PIN incorrecto.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative z-10 mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      {/* Main Festive Portal Card */}
      <section className="relative overflow-hidden rounded-[2.25rem] border border-[#E8B85A]/30 bg-gradient-to-br from-[#0F382A]/92 via-[#123F30]/92 to-[#2B1018]/92 p-7 text-white shadow-2xl backdrop-blur-md sm:p-12">
        {/* Decorative Christmas glow */}
        <div
          className="pointer-events-none absolute -top-24 -left-20 h-72 w-72 rounded-full bg-[#E8B85A]/18 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-[#B5263C]/28 blur-3xl"
          aria-hidden
        />

        <div className="relative grid items-center gap-10 lg:grid-cols-12">
          {/* Left Festive Welcome */}
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#F5D799]/35 bg-white/10 px-4 py-1.5 text-xs font-semibold text-[#F5D799]">
              <TreePine className="h-3.5 w-3.5" />
              Navidad 2026 · Intercambio Privado por Familia
            </span>

            <p className="mt-4 font-script text-4xl text-[#F5D799] drop-shadow-sm sm:text-5xl">
              ¡Feliz Navidad!
            </p>
            <h1 className="mt-1 font-display text-3xl leading-[1.15] font-bold tracking-wide text-[#FFFBF2] sm:text-5xl">
              Descubre tu{' '}
              <span className="text-[#F5D799]">Amigo Secreto</span>
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-[#D8E5DE] sm:text-base">
              Ingresa con el enlace o código privado que te compartió el organizador de tu familia. Responde las preguntas de <strong>regalo</strong> y <strong>postre</strong> y mantén la magia navideña 100% en secreto.
            </p>

            <div className="mt-7 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl border border-white/12 bg-white/8 p-3 backdrop-blur-xs">
                <Gift className="mx-auto h-5 w-5 text-[#F5D799]" />
                <p className="mt-1.5 text-xs font-semibold text-[#FFF8EA]">Regalo ideal</p>
                <p className="mt-0.5 text-[10px] text-[#C4D6CC]">Gustos, tallas e ideas</p>
              </div>
              <div className="rounded-2xl border border-white/12 bg-white/8 p-3 backdrop-blur-xs">
                <CakeSlice className="mx-auto h-5 w-5 text-[#FF9AA8]" />
                <p className="mt-1.5 text-xs font-semibold text-[#FFF8EA]">Postre favorito</p>
                <p className="mt-0.5 text-[10px] text-[#C4D6CC]">Sabores y alergias</p>
              </div>
              <div className="rounded-2xl border border-white/12 bg-white/8 p-3 backdrop-blur-xs">
                <Lock className="mx-auto h-5 w-5 text-emerald-300" />
                <p className="mt-1.5 text-xs font-semibold text-[#FFF8EA]">Total privacidad</p>
                <p className="mt-0.5 text-[10px] text-[#C4D6CC]">Solo tu familia</p>
              </div>
            </div>
          </div>

          {/* Right Private Access Card */}
          <div className="lg:col-span-6">
            <div className="festive-card overflow-hidden rounded-3xl text-[#1C2420]">
              <div className="candy-stripe-top h-2 w-full" />
              <div className="p-6 sm:p-7">
                <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#EFE8DC] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEntryMode('family');
                      setError('');
                    }}
                    className={`rounded-xl py-2 text-xs font-bold transition ${
                      entryMode === 'family'
                        ? 'bg-[#0F3D2E] text-white shadow-sm'
                        : 'text-[#4B5B53] hover:text-[#0F3D2E]'
                    }`}
                  >
                    🎄 Código de Familia
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEntryMode('pin');
                      setError('');
                    }}
                    className={`rounded-xl py-2 text-xs font-bold transition ${
                      entryMode === 'pin'
                        ? 'bg-[#9B2335] text-white shadow-sm'
                        : 'text-[#4B5B53] hover:text-[#9B2335]'
                    }`}
                  >
                    🔑 Entrar con mi PIN
                  </button>
                </div>

                {entryMode === 'family' ? (
                  <form onSubmit={handleFamilySubmit} className="mt-5 space-y-4">
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[#0F3D2E]">
                        Entra a tu lista familiar
                      </h2>
                      <p className="mt-1 text-xs text-[#54635B]">
                        Pega el enlace de invitación o escribe el código único de tu familia para inscribirte o revisar el estado del sorteo.
                      </p>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-semibold text-[#2A3530]">
                        Código o enlace de tu familia
                      </label>
                      <input
                        type="text"
                        required
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value)}
                        placeholder="Ej. familia-morales-navidad"
                        className="w-full rounded-2xl border border-[#0F3D2E]/20 bg-white px-4 py-3 text-sm outline-none focus:border-[#0F3D2E] focus:ring-2 focus:ring-[#0F3D2E]/15"
                      />
                    </div>

                    {error && (
                      <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0F3D2E] to-[#175B44] px-5 py-3.5 text-sm font-bold text-white shadow-md transition hover:brightness-110 disabled:opacity-60"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4 text-[#F5D799]" />
                      )}
                      Ingresar a mi familia
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handlePinSubmit} className="mt-5 space-y-3.5">
                    <div>
                      <h2 className="font-display text-xl font-semibold text-[#9B2335]">
                        Acceso directo a mi sobre secreto
                      </h2>
                      <p className="mt-1 text-xs text-[#54635B]">
                        Si ya te inscribiste, ingresa el código de tu familia y tu PIN personal para descubrir a tu Amigo Secreto.
                      </p>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                        Código de tu familia
                      </label>
                      <input
                        type="text"
                        required
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value)}
                        placeholder="Ej. familia-morales-navidad"
                        className="w-full rounded-2xl border border-[#0F3D2E]/20 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#9B2335]"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                        Tu PIN personal
                      </label>
                      <input
                        type="text"
                        required
                        value={pinInput}
                        onChange={(e) => setPinInput(e.target.value)}
                        placeholder="Ej. NOEL-4829"
                        className="w-full rounded-2xl border border-[#0F3D2E]/20 bg-white px-4 py-2.5 font-mono text-sm uppercase tracking-wider outline-none focus:border-[#9B2335]"
                      />
                    </div>

                    {error && (
                      <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#9B2335] to-[#B82940] px-5 py-3.5 text-sm font-bold text-white shadow-md transition hover:brightness-110 disabled:opacity-60"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <KeyRound className="h-4 w-4 text-[#F5D799]" />
                      )}
                      Abrir mi espacio secreto
                    </button>
                  </form>
                )}

                <p className="mt-4 text-center text-[11px] text-[#66756D]">
                  🔒 Por privacidad, cada familia solo puede acceder a su propia lista mediante invitación directa.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Subtle Admin Entrance */}
      <div className="mt-8 flex justify-center">
        <button
          type="button"
          onClick={onOpenAdmin}
          className="inline-flex items-center gap-2 rounded-full border border-[#E8B85A]/30 bg-[#0A251C]/80 px-5 py-2.5 text-xs font-semibold text-[#F5D799] shadow-md backdrop-blur-sm transition hover:border-[#E8B85A]/60 hover:bg-[#0F382A]"
        >
          <Shield className="h-4 w-4" />
          ¿Organizas las listas de Navidad? Ingresar al Perfil Administrador →
        </button>
      </div>
    </main>
  );
}
