import { useCallback, useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  AlertTriangle,
  ArrowLeft,
  CakeSlice,
  Calendar,
  Check,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  Heart,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Wallet,
} from 'lucide-react';
import {
  DESSERT_FLAVORS,
  DESSERT_TYPES,
  DIETARY_RESTRICTIONS,
  formatBudget,
  formatDate,
  getOptionLabel,
  GIFT_CATEGORIES,
  GIFT_STYLES,
  PAIRING_DRINKS,
  SWEETNESS_LEVELS,
} from '../data/questionnaireOptions';
import { santaService } from '../lib/santaService';
import { buildPersonalAccessUrl } from '../lib/urlHelpers';
import type { ParticipantSelfData, RevealResult } from '../types/santa';
import { QuestionnaireWizard } from './QuestionnaireWizard';

interface PersonalAccessViewProps {
  accessCode: string;
  onBackHome: () => void;
}

export function PersonalAccessView({ accessCode, onBackHome }: PersonalAccessViewProps) {
  const [selfData, setSelfData] = useState<ParticipantSelfData | null>(null);
  const [revealData, setRevealData] = useState<RevealResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [revealing, setRevealing] = useState(false);
  const [isUnwrapped, setIsUnwrapped] = useState(false);
  const [privacyHidden, setPrivacyHidden] = useState(false);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const loadSelf = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await santaService.accessParticipantByCode(accessCode);
      setSelfData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo validar tu clave o enlace.');
    } finally {
      setLoading(false);
    }
  }, [accessCode]);

  useEffect(() => {
    loadSelf();
  }, [loadSelf]);

  const triggerReveal = useCallback(async (tokenOrCode: string) => {
    setRevealing(true);
    setError('');
    try {
      const res = await santaService.revealSecretSantaByCode(tokenOrCode);
      setRevealData(res);
      if (res.drawn) {
        setIsUnwrapped(true);
        setPrivacyHidden(false);
        confetti({
          particleCount: 110,
          spread: 80,
          origin: { y: 0.55 },
          colors: ['#0F3D2E', '#9B2335', '#D4A359', '#FAF6F0'],
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo revelar tu Amigo Secreto.');
    } finally {
      setRevealing(false);
    }
  }, []);

  const copyPersonalLink = async () => {
    if (!selfData) return;
    await navigator.clipboard.writeText(
      buildPersonalAccessUrl(selfData.participant.access_token)
    );
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (loading) {
    return (
      <div className="relative z-10 mx-auto flex max-w-4xl items-center justify-center px-4 py-24">
        <Loader2 className="h-9 w-9 animate-spin text-[#F5D799]" />
      </div>
    );
  }

  if (error || !selfData) {
    return (
      <div className="relative z-10 mx-auto max-w-lg px-4 py-16 text-center">
        <div className="festive-card rounded-3xl p-8">
          <p className="font-display text-xl font-semibold text-[#9B2335]">
            Acceso no válido
          </p>
          <p className="mt-2 text-sm text-[#54635B]">{error}</p>
          <button
            type="button"
            onClick={onBackHome}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#0F3D2E] px-5 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al inicio
          </button>
        </div>
      </div>
    );
  }

  const { list, participant } = selfData;

  // MANDATORY FIRST STEP: If they haven't filled out their Gift & Dessert tastes yet, show the questionnaire first!
  if (!participant.profile_completed || editing) {
    const isFirstTime = !participant.profile_completed;
    return (
      <QuestionnaireWizard
        selfData={selfData}
        isFirstTime={isFirstTime}
        onCancel={editing ? () => setEditing(false) : undefined}
        onSaved={async (updated) => {
          setSelfData(updated);
          setEditing(false);
          // Immediately reveal their Secret Santa right after completing tastes if drawn!
          if (isFirstTime && updated.list.status === 'drawn') {
            await triggerReveal(updated.participant.access_token);
          }
        }}
      />
    );
  }

  const receiver = revealData?.receiver;
  const receiverProfileReady = Boolean(receiver?.profile_completed);

  const hasDietaryAlert =
    receiver &&
    receiverProfileReady &&
    ((receiver.dessert_profile?.dietaryRestrictions || []).some((r) => r !== 'ninguna') ||
      Boolean(receiver.dessert_profile?.customAllergies?.trim()));

  return (
    <main className="relative z-10 mx-auto max-w-4xl px-4 py-7 sm:px-6 sm:py-10">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6E5DD] hover:text-[#F5D799]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Salir / cambiar clave
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyPersonalLink}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E8B85A]/35 bg-white/95 px-3 py-1.5 text-xs font-semibold text-[#0F3D2E] hover:bg-white"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedLink ? 'Enlace copiado' : `Clave: ${participant.pin_code}`}
          </button>

          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#E8B85A] px-3.5 py-1.5 text-xs font-bold text-[#14261E] hover:bg-[#F3C872]"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Editar mis gustos
          </button>
        </div>
      </div>

      {/* Greeting Header */}
      <section className="festive-card rounded-[2rem] p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0F3D2E]/8 px-3 py-1 text-xs font-semibold text-[#0F3D2E]">
              <KeyRound className="h-3.5 w-3.5" />
              Espacio privado de {participant.full_name}
            </span>
            <h1 className="mt-3 font-display text-2xl text-[#0F3D2E] sm:text-3xl">
              {list.name} · {list.family_name}
            </h1>
            {list.description && (
              <p className="mt-1.5 text-xs text-[#54635B]">{list.description}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#54635B]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-[#0F3D2E]" />
                {formatDate(list.event_date)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-[#C9963B]" />
                Presupuesto: {formatBudget(list.budget_amount, list.budget_currency)}
              </span>
            </div>
          </div>

          {isUnwrapped && (
            <button
              type="button"
              onClick={() => setPrivacyHidden((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-[#0F3D2E]/15 bg-[#FAF6F0] px-4 py-2 text-xs font-semibold text-[#0F3D2E] hover:bg-[#0F3D2E]/8"
            >
              {privacyHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
              {privacyHidden ? 'Mostrar resultado' : 'Ocultar por privacidad'}
            </button>
          )}
        </div>
      </section>

      {/* Main Secret Santa Area */}
      <section className="mt-6">
        {list.status !== 'drawn' ? (
          <div className="festive-card rounded-[2rem] p-8 text-center sm:p-12">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#D4A359]/20 text-[#7A5415] animate-float-slow">
              <Gift className="h-8 w-8" />
            </div>
            <h2 className="mt-4 font-display text-2xl text-[#0F3D2E]">
              ¡Tus gustos de regalo y postre ya quedaron guardados!
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#54635B]">
              El organizador todavía está terminando de configurar el sorteo de {list.family_name}. Apenas lo lance, vuelve a entrar con este mismo enlace o tu clave personal para descubrir a tu Amigo Secreto.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF6F0] border border-[#0F3D2E]/15 px-4 py-2 font-mono text-xs font-bold text-[#0F3D2E]">
                🔑 Tu clave: {participant.pin_code}
              </span>
              <button
                type="button"
                onClick={loadSelf}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#15523E]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Verificar si ya sortearon
              </button>
            </div>
          </div>
        ) : !isUnwrapped ? (
          <div className="relative overflow-hidden rounded-[2rem] border border-[#E8B85A]/35 bg-gradient-to-br from-[#8C1D2E] via-[#9B2335] to-[#681220] p-8 text-center text-white shadow-xl sm:p-14">
            <div
              className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-[#F5D799]/20 blur-3xl"
              aria-hidden
            />
            <div className="relative flex flex-col items-center">
              <button
                type="button"
                disabled={revealing}
                onClick={() => triggerReveal(participant.access_token)}
                className="group flex h-28 w-28 items-center justify-center rounded-[2rem] border-2 border-[#F5D799]/60 bg-white/10 text-[#F5D799] shadow-2xl backdrop-blur-sm transition hover:scale-105 hover:bg-white/20 animate-gift-shake"
              >
                {revealing ? (
                  <Loader2 className="h-12 w-12 animate-spin" />
                ) : (
                  <Gift className="h-14 w-14" />
                )}
              </button>

              <span className="mt-6 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-[#F5D799]">
                ✨ ¡Tu sobre secreto está listo!
              </span>
              <h2 className="mt-3 font-display text-3xl sm:text-4xl">
                Asegúrate de que nadie esté mirando tu pantalla
              </h2>
              <p className="mt-2 max-w-md text-sm text-white/85">
                Toca el regalo para descubrir a quién te corresponde regalar y conocer su guía de <strong>regalo</strong> y <strong>postre favorito</strong>.
              </p>

              <button
                type="button"
                disabled={revealing}
                onClick={() => triggerReveal(participant.access_token)}
                className="mt-7 inline-flex items-center gap-2 rounded-2xl bg-[#D4A359] px-7 py-3.5 text-sm font-bold text-[#14261E] shadow-lg transition hover:bg-[#E2B66F]"
              >
                <Sparkles className="h-4 w-4" />
                {revealing ? 'Abriendo sobre secreto...' : 'Descubrir a mi Amigo Secreto'}
              </button>
            </div>
          </div>
        ) : privacyHidden ? (
          <div className="festive-card rounded-[2rem] p-12 text-center">
            <EyeOff className="mx-auto h-10 w-10 text-[#0F3D2E]/45" />
            <h2 className="mt-3 font-display text-xl text-[#0F3D2E]">
              Resultado oculto por privacidad
            </h2>
            <p className="mt-1 text-xs text-[#54635B]">
              Toca el botón cuando estés solo/a para volver a ver a tu Amigo Secreto.
            </p>
            <button
              type="button"
              onClick={() => setPrivacyHidden(false)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#0F3D2E] px-5 py-2.5 text-sm font-semibold text-white"
            >
              <Eye className="h-4 w-4" />
              Mostrar de nuevo
            </button>
          </div>
        ) : receiver ? (
          <div className="space-y-6">
            {/* Revealed Recipient Banner */}
            <div className="relative overflow-hidden rounded-[2rem] border border-[#E8B85A]/40 bg-gradient-to-br from-[#0F3D2E] via-[#15503C] to-[#0B2D22] p-7 text-center text-white shadow-xl sm:p-9">
              <div
                className="pointer-events-none absolute -bottom-24 -right-20 h-60 w-60 rounded-full bg-[#D4A359]/25 blur-3xl"
                aria-hidden
              />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-1 text-xs font-semibold text-[#F5D799]">
                🎄 Tu Amigo Secreto esta Navidad es...
              </span>
              <h2 className="mt-3 font-display text-4xl tracking-wide sm:text-5xl">
                {receiver.full_name}
              </h2>
              {receiver.household && (
                <p className="mt-2 text-sm text-white/80">🏠 {receiver.household}</p>
              )}
            </div>

            {!receiverProfileReady ? (
              <div className="festive-card rounded-[2rem] p-7 text-center sm:p-10">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-800">
                  <Clock className="h-7 w-7" />
                </div>
                <h3 className="mt-4 font-display text-2xl text-[#0F3D2E]">
                  {receiver.full_name} aún no ha llenado sus gustos
                </h3>
                <p className="mx-auto mt-2 max-w-lg text-sm text-[#54635B]">
                  ¡Ya sabes que te tocó <strong>{receiver.full_name}</strong>! En cuanto ingrese con su enlace y complete sus preferencias de regalo y postre, aparecerán aquí automáticamente.
                </p>
                <button
                  type="button"
                  onClick={() => triggerReveal(participant.access_token)}
                  className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-[#0F3D2E] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#15523E]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Actualizar para ver si ya respondió
                </button>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-2">
                {/* GIFT CARD */}
                <article className="festive-card flex flex-col rounded-[2rem] p-6">
                  <div className="flex items-center gap-3 border-b border-[#0F3D2E]/10 pb-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0F3D2E] text-[#F5D799]">
                      <Gift className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-xl text-[#0F3D2E]">Guía de Regalo</h3>
                      <p className="text-xs text-[#54635B]">
                        Lo que más ilusión le hace a {receiver.full_name}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-4 text-sm">
                    {receiver.gift_profile?.giftStyle && (
                      <div className="rounded-2xl bg-[#FAF6F0] p-3.5">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#54635B]">
                          Estilo preferido
                        </p>
                        <p className="mt-1 font-semibold text-[#0F3D2E]">
                          {getOptionLabel(GIFT_STYLES, receiver.gift_profile.giftStyle)}
                        </p>
                      </div>
                    )}

                    {receiver.gift_profile?.categories?.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-[#54635B]">Categorías favoritas</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {receiver.gift_profile.categories.map((cat) => (
                            <span
                              key={cat}
                              className="rounded-full bg-[#0F3D2E]/8 px-3 py-1 text-xs font-semibold text-[#0F3D2E]"
                            >
                              {getOptionLabel(GIFT_CATEGORIES, cat)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {(receiver.gift_profile?.clothingSize ||
                      receiver.gift_profile?.shoeSize ||
                      receiver.gift_profile?.favoriteColors) && (
                      <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#0F3D2E]/10 p-3 text-center">
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-[#66756D]">Ropa</p>
                          <p className="mt-0.5 text-xs font-bold text-[#18221D]">
                            {receiver.gift_profile.clothingSize || '—'}
                          </p>
                        </div>
                        <div className="border-x border-[#0F3D2E]/10">
                          <p className="text-[10px] font-semibold uppercase text-[#66756D]">
                            Calzado
                          </p>
                          <p className="mt-0.5 text-xs font-bold text-[#18221D]">
                            {receiver.gift_profile.shoeSize || '—'}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold uppercase text-[#66756D]">
                            Colores
                          </p>
                          <p className="mt-0.5 text-xs font-bold text-[#18221D]">
                            {receiver.gift_profile.favoriteColors || '—'}
                          </p>
                        </div>
                      </div>
                    )}

                    {receiver.gift_profile?.hobbiesAndClues && (
                      <div>
                        <p className="text-xs font-semibold text-[#54635B]">
                          Pistas y pasatiempos
                        </p>
                        <p className="mt-1 rounded-2xl bg-[#FAF6F0] p-3.5 text-xs leading-relaxed text-[#26322C]">
                          “{receiver.gift_profile.hobbiesAndClues}”
                        </p>
                      </div>
                    )}

                    {receiver.gift_profile?.wishlist?.length > 0 && (
                      <div className="rounded-2xl border border-[#D4A359]/40 bg-[#FFFBF2] p-4">
                        <p className="flex items-center gap-1.5 text-xs font-bold text-[#7A5415]">
                          <Heart className="h-3.5 w-3.5" />
                          Ideas de su lista de deseos
                        </p>
                        <ul className="mt-2 space-y-2">
                          {receiver.gift_profile.wishlist.map((item, idx) => (
                            <li
                              key={idx}
                              className="flex items-center justify-between gap-2 text-xs font-medium text-[#2A3530]"
                            >
                              <span>• {item.title}</span>
                              {item.link && (
                                <a
                                  href={item.link}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#7A5415]/10 px-2 py-0.5 text-[11px] font-semibold text-[#7A5415] hover:bg-[#7A5415]/20"
                                >
                                  Ver enlace
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {receiver.gift_profile?.avoidGifts && (
                      <div className="rounded-2xl border border-red-200/80 bg-red-50/70 p-3.5 text-xs text-red-900">
                        <p className="font-bold">🚫 Evitar regalar:</p>
                        <p className="mt-0.5">{receiver.gift_profile.avoidGifts}</p>
                      </div>
                    )}
                  </div>
                </article>

                {/* DESSERT CARD */}
                <article className="festive-card flex flex-col rounded-[2rem] p-6">
                  <div className="flex items-center gap-3 border-b border-[#9B2335]/10 pb-4">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#9B2335] text-white">
                      <CakeSlice className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-xl text-[#9B2335]">Guía de Postre</h3>
                      <p className="text-xs text-[#54635B]">
                        El toque dulce navideño para {receiver.full_name}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-4 text-sm">
                    {hasDietaryAlert ? (
                      <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-amber-950">
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900">
                          <ShieldAlert className="h-4 w-4 shrink-0" />
                          ¡Atención! Restricciones / Alergias
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(receiver.dessert_profile.dietaryRestrictions || [])
                            .filter((r) => r !== 'ninguna')
                            .map((r) => (
                              <span
                                key={r}
                                className="rounded-full bg-amber-800 px-2.5 py-0.5 text-[11px] font-semibold text-white"
                              >
                                {getOptionLabel(DIETARY_RESTRICTIONS, r)}
                              </span>
                            ))}
                        </div>
                        {receiver.dessert_profile.customAllergies && (
                          <p className="mt-2 text-xs font-medium">
                            {receiver.dessert_profile.customAllergies}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                        ✅ Sin restricciones alimentarias ni alergias reportadas.
                      </div>
                    )}

                    {receiver.dessert_profile?.dreamDessert && (
                      <div className="rounded-2xl border border-[#9B2335]/20 bg-[#FFF7F8] p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9B2335]">
                          ✨ Postre soñado / favorito
                        </p>
                        <p className="mt-1 font-display text-lg text-[#2A1418]">
                          {receiver.dessert_profile.dreamDessert}
                        </p>
                      </div>
                    )}

                    {receiver.dessert_profile?.flavors?.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-[#54635B]">Sabores favoritos</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {receiver.dessert_profile.flavors.map((fl) => (
                            <span
                              key={fl}
                              className="rounded-full bg-[#9B2335]/10 px-3 py-1 text-xs font-semibold text-[#8C1D2E]"
                            >
                              {getOptionLabel(DESSERT_FLAVORS, fl)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {receiver.dessert_profile?.dessertTypes?.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-[#54635B]">Tipo de postre ideal</p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {receiver.dessert_profile.dessertTypes.map((tp) => (
                            <span
                              key={tp}
                              className="rounded-full border border-[#0F3D2E]/12 bg-[#FAF6F0] px-3 py-1 text-xs font-medium text-[#2A3530]"
                            >
                              {getOptionLabel(DESSERT_TYPES, tp)}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#0F3D2E]/10 p-3.5 text-xs">
                      <div>
                        <p className="text-[10px] font-semibold uppercase text-[#66756D]">
                          Nivel de dulzor
                        </p>
                        <p className="mt-1 font-bold text-[#18221D]">
                          {SWEETNESS_LEVELS.find(
                            (s) => s.id === receiver.dessert_profile?.sweetnessLevel
                          )?.emoji || '✨'}{' '}
                          {SWEETNESS_LEVELS.find(
                            (s) => s.id === receiver.dessert_profile?.sweetnessLevel
                          )?.label || 'Equilibrado'}
                        </p>
                      </div>
                      <div className="border-l border-[#0F3D2E]/10 pl-3">
                        <p className="text-[10px] font-semibold uppercase text-[#66756D]">
                          Bebida ideal
                        </p>
                        <p className="mt-1 font-bold text-[#18221D]">
                          {getOptionLabel(
                            PAIRING_DRINKS,
                            receiver.dessert_profile?.favoriteDrink || 'cualquiera'
                          )}
                        </p>
                      </div>
                    </div>

                    {receiver.dessert_profile?.avoidDesserts && (
                      <div className="rounded-2xl border border-red-200/80 bg-red-50/70 p-3.5 text-xs text-red-900">
                        <p className="flex items-center gap-1 font-bold">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          No le gusta en postres:
                        </p>
                        <p className="mt-0.5">{receiver.dessert_profile.avoidDesserts}</p>
                      </div>
                    )}
                  </div>
                </article>
              </div>
            )}
          </div>
        ) : null}
      </section>
    </main>
  );
}
