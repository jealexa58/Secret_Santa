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
  onOpenPersonalAccess: (accessCode: string) => void;
  onOpenAdmin: () => void;
}

function extractAccessCode(raw: string): string {
  const trimmed = raw.trim();
  // Check if user pasted a URL or a WhatsApp message containing ?token=...
  const urlMatch = trimmed.match(/https?:\/\/[^\s]+/i);
  if (urlMatch) {
    try {
      const parsed = new URL(urlMatch[0]);
      const token = parsed.searchParams.get('token')?.trim();
      if (token) return token;
    } catch {
      // ignore URL parse error
    }
  }
  // Check if user pasted a WhatsApp message containing a PIN like NOEL-XXXX
  const pinMatch = trimmed.match(/\bNOEL-[A-Z0-9]{4}\b/i);
  if (pinMatch) {
    return pinMatch[0].toUpperCase();
  }
  return trimmed;
}

export function HomeView({ onOpenPersonalAccess, onOpenAdmin }: HomeViewProps) {
  const [codeInput, setCodeInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const extracted = extractAccessCode(codeInput);
    if (!extracted) return;

    setBusy(true);
    try {
      await santaService.accessParticipantByCode(extracted);
      onOpenPersonalAccess(extracted);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Clave o enlace no válido. Verifica los datos que te envió el organizador.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative z-10 mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <section className="relative overflow-hidden rounded-[2.25rem] border border-[#E8B85A]/30 bg-gradient-to-br from-[#0F382A]/92 via-[#123F30]/92 to-[#2B1018]/92 p-7 text-white shadow-2xl backdrop-blur-md sm:p-12">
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
              Navidad 2026 · Intercambio Familiar Privado
            </span>

            <h1 className="mt-5 font-display text-4xl leading-[1.15] tracking-wide text-[#FFFBF2] sm:text-5xl">
              ¡Feliz Navidad! Descubre tu{' '}
              <span className="text-[#F5D799]">Amigo Secreto</span>
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-[#D8E5DE] sm:text-base">
              Ingresa con la <strong>clave personal</strong> o el <strong>enlace</strong> que te envió el organizador. Completa tus gustos de <strong>regalo</strong> y <strong>postre</strong> y descubre al instante quién te salió.
            </p>

            <div className="mt-7 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl border border-white/12 bg-white/8 p-3 backdrop-blur-xs">
                <Gift className="mx-auto h-5 w-5 text-[#F5D799]" />
                <p className="mt-1.5 text-xs font-semibold text-[#FFF8EA]">Tu regalo</p>
                <p className="mt-0.5 text-[10px] text-[#C4D6CC]">Gustos, tallas e ideas</p>
              </div>
              <div className="rounded-2xl border border-white/12 bg-white/8 p-3 backdrop-blur-xs">
                <CakeSlice className="mx-auto h-5 w-5 text-[#FF9AA8]" />
                <p className="mt-1.5 text-xs font-semibold text-[#FFF8EA]">Tu postre</p>
                <p className="mt-0.5 text-[10px] text-[#C4D6CC]">Sabores y alergias</p>
              </div>
              <div className="rounded-2xl border border-white/12 bg-white/8 p-3 backdrop-blur-xs">
                <Lock className="mx-auto h-5 w-5 text-emerald-300" />
                <p className="mt-1.5 text-xs font-semibold text-[#FFF8EA]">100% secreto</p>
                <p className="mt-0.5 text-[10px] text-[#C4D6CC]">Acceso único personal</p>
              </div>
            </div>
          </div>

          {/* Right Personal Key Entry Card */}
          <div className="lg:col-span-6">
            <div className="festive-card overflow-hidden rounded-3xl text-[#1C2420]">
              <div className="candy-stripe-top h-2 w-full" />
              <div className="p-6 sm:p-8">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#9B2335]/12 text-[#9B2335]">
                  <KeyRound className="h-6 w-6" />
                </div>

                <h2 className="mt-4 font-display text-2xl font-semibold text-[#0F3D2E]">
                  Ingresa tu clave personal
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#54635B]">
                  Escribe la clave única que te compartió el organizador (ej.{' '}
                  <code className="rounded bg-[#EFE8DC] px-1.5 py-0.5 font-mono font-bold text-[#0F3D2E]">
                    NOEL-4829
                  </code>
                  ) o pega tu enlace personal de WhatsApp.
                </p>

                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#2A3530]">
                      Clave personal o enlace de ingreso
                    </label>
                    <input
                      type="text"
                      required
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      placeholder="Ej. NOEL-4829"
                      className="w-full rounded-2xl border border-[#0F3D2E]/20 bg-white px-4 py-3.5 font-mono text-base uppercase tracking-wider outline-none focus:border-[#9B2335] focus:ring-2 focus:ring-[#9B2335]/15"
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
                      <Sparkles className="h-4 w-4 text-[#F5D799]" />
                    )}
                    Entrar a mi Amigo Secreto
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>

                <p className="mt-4 text-center text-[11px] text-[#66756D]">
                  🔒 Tu acceso es personal y privado. Nadie más puede ver tu resultado.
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
          ¿Eres el administrador? Gestionar listas familiares →
        </button>
      </div>
    </main>
  );
}
