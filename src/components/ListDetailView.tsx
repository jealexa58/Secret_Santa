import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  CakeSlice,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  KeyRound,
  Loader2,
  Lock,
  MessageCircle,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { formatBudget, formatDate, THEME_STYLES } from '../data/questionnaireOptions';
import { santaService } from '../lib/santaService';
import { buildListInviteUrl, buildWhatsAppShareUrl } from '../lib/urlHelpers';
import type { PublicListDetail } from '../types/santa';

interface ListDetailViewProps {
  slug: string;
  onBackHome: () => void;
  onStartJoin: (detail: PublicListDetail) => void;
  onOpenPersonalAccess: (slug: string, accessCode: string) => void;
}

type TabKey = 'participants' | 'reveal';

export function ListDetailView({
  slug,
  onBackHome,
  onStartJoin,
  onOpenPersonalAccess,
}: ListDetailViewProps) {
  const [detail, setDetail] = useState<PublicListDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('participants');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [checkingPin, setCheckingPin] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await santaService.getListPublic(slug);
      setDetail(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cargar esta lista familiar.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleCopyInvite = async () => {
    await navigator.clipboard.writeText(buildListInviteUrl(slug));
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const handleCheckPin = async (e: FormEvent) => {
    e.preventDefault();
    setPinError('');
    const code = pinInput.trim();
    if (!code) return;
    setCheckingPin(true);
    try {
      await santaService.getParticipantByAccess(slug, code);
      onOpenPersonalAccess(slug, code);
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'PIN inválido.');
    } finally {
      setCheckingPin(false);
    }
  };

  if (loading) {
    return (
      <div className="relative z-10 mx-auto flex max-w-5xl items-center justify-center px-4 py-24">
        <Loader2 className="h-9 w-9 animate-spin text-[#F5D799]" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="relative z-10 mx-auto max-w-xl px-4 py-16 text-center">
        <div className="festive-card rounded-3xl p-8">
          <p className="font-display text-xl font-semibold text-[#9B2335]">
            Lista familiar no encontrada
          </p>
          <p className="mt-2 text-sm text-[#54635B]">{error}</p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0F3D2E] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al portal de inicio
          </button>
        </div>
      </div>
    );
  }

  const { list, participants } = detail;
  const theme = THEME_STYLES[list.theme_color] || THEME_STYLES.pine;

  const inviteWhatsApp = buildWhatsAppShareUrl(
    `🎄 ¡Únete al Amigo Secreto de *${list.family_name}* (${list.name})!\n\nLlena el cuestionario para contar qué regalo te gustaría recibir y cuál es tu postre favorito 🎁🍰:\n${buildListInviteUrl(list.slug)}`
  );

  return (
    <main className="relative z-10 mx-auto max-w-5xl px-4 py-7 sm:px-6 sm:py-10">
      <button
        type="button"
        onClick={onBackHome}
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6E5DD] transition hover:text-[#F5D799]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Cambiar código de acceso
      </button>

      {/* Festive Banner */}
      <section
        className={`relative overflow-hidden rounded-[2rem] border border-[#E8B85A]/35 bg-gradient-to-br ${theme.banner} p-6 text-white shadow-2xl sm:p-8`}
      >
        <div
          className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[#F5D799]/20 blur-3xl"
          aria-hidden
        />
        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#F5D799]/35 bg-white/15 px-3.5 py-1 text-xs font-semibold text-[#F5D799]">
                🎄 {list.family_name}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  list.status === 'drawn'
                    ? 'bg-emerald-400/25 text-emerald-100'
                    : 'bg-amber-300/25 text-amber-100'
                }`}
              >
                {list.status === 'drawn' ? '✨ Sorteo realizado' : '📝 Inscripciones abiertas'}
              </span>
            </div>

            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {list.name}
            </h1>

            {list.description && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/85">
                {list.description}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-3 text-xs text-white/95">
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-black/20 px-3 py-1.5 backdrop-blur-xs">
                <Calendar className="h-3.5 w-3.5 text-[#F5D799]" />
                {formatDate(list.event_date)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-black/20 px-3 py-1.5 backdrop-blur-xs">
                <Wallet className="h-3.5 w-3.5 text-[#F5D799]" />
                {formatBudget(list.budget_amount, list.budget_currency)}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-black/20 px-3 py-1.5 backdrop-blur-xs">
                <Users className="h-3.5 w-3.5 text-[#F5D799]" />
                {participants.length} inscritos
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {list.status === 'open' && (
              <button
                type="button"
                onClick={() => onStartJoin(detail)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#E8B85A] px-5 py-3 text-sm font-bold text-[#14261E] shadow-md transition hover:bg-[#F2C66E]"
              >
                <UserPlus className="h-4 w-4" />
                Unirme y llenar cuestionario
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/25 bg-white/12 px-4 py-3 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              {copiedInvite ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copiedInvite ? 'Enlace copiado' : 'Compartir invitación'}
            </button>

            <a
              href={inviteWhatsApp}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-white/25 bg-white/12 px-4 py-3 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/20"
            >
              <MessageCircle className="h-4 w-4" />
              WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* Navigation Tabs (ONLY Family Participants & PIN Reveal — NO Admin tab here) */}
      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('participants')}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === 'participants'
              ? 'bg-[#E8B85A] text-[#14261E] shadow-md'
              : 'border border-white/15 bg-white/10 text-white/90 hover:bg-white/18'
          }`}
        >
          <Users className="h-4 w-4" />
          Familia inscrita ({participants.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reveal')}
          className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === 'reveal'
              ? 'bg-[#9B2335] text-white shadow-md ring-2 ring-[#F5D799]/40'
              : 'border border-white/15 bg-white/10 text-white/90 hover:bg-white/18'
          }`}
        >
          <KeyRound className="h-4 w-4" />
          Ver mi Amigo Secreto (PIN)
        </button>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'participants' && (
          <div className="space-y-5">
            {list.status === 'open' && (
              <div className="festive-card flex flex-col items-start justify-between gap-4 rounded-3xl p-5 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#9B2335]/12 text-[#9B2335]">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#0F3D2E]">
                      ¿Aún no llenas tus preferencias navideñas?
                    </h2>
                    <p className="mt-0.5 text-xs text-[#54635B]">
                      Responde nuestras preguntas de <strong>regalo ideal</strong> y{' '}
                      <strong>postre favorito</strong> (con alergias y sabores) para recibir tu PIN secreto.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartJoin(detail)}
                  className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-[#0F3D2E] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#15523E]"
                >
                  <UserPlus className="h-4 w-4" />
                  Inscribirme ahora
                </button>
              </div>
            )}

            {participants.length === 0 ? (
              <div className="festive-card rounded-3xl p-12 text-center">
                <Gift className="mx-auto h-10 w-10 text-[#9B2335]/60" />
                <p className="mt-3 font-display text-lg font-semibold text-[#0F3D2E]">
                  ¡Sé el primero en inscribirte!
                </p>
                <p className="mt-1 text-xs text-[#54635B]">
                  Llena el cuestionario de regalo y postre y comparte la invitación con tu familia.
                </p>
              </div>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {participants.map((p) => (
                  <div key={p.id} className="festive-card rounded-2xl p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#18221D]">{p.full_name}</p>
                        {p.household && (
                          <p className="mt-0.5 text-xs text-[#54635B]">🏠 {p.household}</p>
                        )}
                      </div>
                      {list.status === 'drawn' && p.has_revealed && (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          ✓ Ya miró
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#0F3D2E]/10 pt-3 text-[11px]">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D2E]/10 px-2.5 py-0.5 font-medium text-[#0F3D2E]">
                        <Gift className="h-3 w-3" />
                        {p.gift_completed ? 'Regalo listo' : 'Sin perfil'}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#9B2335]/10 px-2.5 py-0.5 font-medium text-[#9B2335]">
                        <CakeSlice className="h-3 w-3" />
                        {p.dessert_completed ? 'Postre listo' : 'Sin perfil'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'reveal' && (
          <div className="festive-card mx-auto max-w-lg overflow-hidden rounded-3xl">
            <div className="candy-stripe-top h-2 w-full" />
            <div className="p-6 sm:p-8">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#9B2335]/12 text-[#9B2335]">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-2xl font-semibold text-[#0F3D2E]">
                Acceso personal secreto
              </h2>
              <p className="mt-1 text-sm text-[#54635B]">
                Ingresa el <strong>código PIN</strong> que recibiste al inscribirte (ej.{' '}
                <code className="rounded bg-[#EFE8DC] px-1.5 py-0.5 font-mono text-xs text-[#0F3D2E]">
                  NOEL-4829
                </code>
                ) para descubrir a tu Amigo Secreto o editar tu cuestionario.
              </p>

              <form onSubmit={handleCheckPin} className="mt-5 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                    Tu código PIN o token personal
                  </label>
                  <input
                    type="text"
                    required
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Ej. NOEL-CAM1"
                    className="w-full rounded-2xl border border-[#0F3D2E]/20 bg-white px-4 py-3 font-mono text-base uppercase tracking-wider outline-none focus:border-[#9B2335] focus:ring-2 focus:ring-[#9B2335]/15"
                  />
                </div>

                {pinError && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                    {pinError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={checkingPin}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#9B2335] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#821B2B] disabled:opacity-60"
                >
                  {checkingPin ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Entrar a mi espacio secreto
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
