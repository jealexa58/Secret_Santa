import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CakeSlice,
  Gift,
  Link as LinkIcon,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  createEmptyDessertProfile,
  createEmptyGiftProfile,
  DESSERT_FLAVORS,
  DESSERT_TYPES,
  DIETARY_RESTRICTIONS,
  GIFT_CATEGORIES,
  GIFT_STYLES,
  PAIRING_DRINKS,
  SWEETNESS_LEVELS,
} from '../data/questionnaireOptions';
import { santaService } from '../lib/santaService';
import type { DessertProfile, GiftProfile, ParticipantSelfData } from '../types/santa';

interface QuestionnaireWizardProps {
  selfData: ParticipantSelfData;
  isFirstTime: boolean;
  onCancel?: () => void;
  onSaved: (updated: ParticipantSelfData) => void;
}

export function QuestionnaireWizard({
  selfData,
  isFirstTime,
  onCancel,
  onSaved,
}: QuestionnaireWizardProps) {
  const { list, participant } = selfData;
  const [step, setStep] = useState<1 | 2>(1);

  const [giftProfile, setGiftProfile] = useState<GiftProfile>(() => {
    const base = createEmptyGiftProfile();
    const existing = participant.gift_profile;
    if (!existing || Object.keys(existing).length === 0) return base;
    return {
      ...base,
      ...existing,
      wishlist:
        existing.wishlist && existing.wishlist.length > 0
          ? existing.wishlist
          : [{ title: '', link: '' }],
    };
  });

  const [dessertProfile, setDessertProfile] = useState<DessertProfile>(() => {
    const base = createEmptyDessertProfile();
    const existing = participant.dessert_profile;
    if (!existing || Object.keys(existing).length === 0) return base;
    return { ...base, ...existing };
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const toggleMulti = (current: string[], value: string, max?: number): string[] => {
    if (current.includes(value)) {
      return current.filter((item) => item !== value);
    }
    if (max && current.length >= max) {
      return [...current.slice(1), value];
    }
    return [...current, value];
  };

  const toggleDietary = (value: string) => {
    setDessertProfile((prev) => {
      if (value === 'ninguna') {
        return { ...prev, dietaryRestrictions: ['ninguna'] };
      }
      const withoutNone = prev.dietaryRestrictions.filter((r) => r !== 'ninguna');
      const next = withoutNone.includes(value)
        ? withoutNone.filter((r) => r !== value)
        : [...withoutNone, value];
      return {
        ...prev,
        dietaryRestrictions: next.length === 0 ? ['ninguna'] : next,
      };
    });
  };

  const updateWishlistItem = (index: number, field: 'title' | 'link', value: string) => {
    setGiftProfile((prev) => {
      const next = [...prev.wishlist];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, wishlist: next };
    });
  };

  const addWishlistSlot = () => {
    if (giftProfile.wishlist.length >= 3) return;
    setGiftProfile((prev) => ({
      ...prev,
      wishlist: [...prev.wishlist, { title: '', link: '' }],
    }));
  };

  const removeWishlistSlot = (index: number) => {
    setGiftProfile((prev) => ({
      ...prev,
      wishlist:
        prev.wishlist.length <= 1
          ? [{ title: '', link: '' }]
          : prev.wishlist.filter((_, idx) => idx !== index),
    }));
  };

  const goNextStep = () => {
    setError('');
    if (
      giftProfile.categories.length === 0 &&
      !giftProfile.hobbiesAndClues.trim() &&
      !giftProfile.wishlist.some((w) => w.title.trim())
    ) {
      setError(
        'Selecciona al menos una categoría o escribe una pista/idea para ayudar a tu Amigo Secreto con tu regalo.'
      );
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (dessertProfile.flavors.length === 0 && !dessertProfile.dreamDessert.trim()) {
      setError(
        'Cuéntanos al menos un sabor que te guste o cuál es tu postre soñado para continuar.'
      );
      return;
    }

    const cleanedGift: GiftProfile = {
      ...giftProfile,
      wishlist: giftProfile.wishlist
        .map((item) => ({ title: item.title.trim(), link: item.link?.trim() || '' }))
        .filter((item) => item.title.length > 0),
    };

    setSubmitting(true);
    try {
      const updated = await santaService.saveParticipantPreferences(
        participant.access_token,
        cleanedGift,
        dessertProfile
      );
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error al guardar tus gustos.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-7 sm:px-6 sm:py-10">
      {onCancel && !isFirstTime && (
        <button
          type="button"
          onClick={onCancel}
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#D6E5DD] hover:text-[#F5D799]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver a mi Amigo Secreto
        </button>
      )}

      <div className="festive-card overflow-hidden rounded-[2rem]">
        {/* Top wizard header */}
        <div className="bg-gradient-to-r from-[#0F3D2E] via-[#16523E] to-[#0D3427] px-6 py-6 text-white sm:px-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#F5D799]">
            🎄 {list.family_name} · {list.name}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl">
            {isFirstTime
              ? `¡Hola, ${participant.full_name}! Cuéntanos tus gustos`
              : `Actualizar gustos de ${participant.full_name}`}
          </h1>
          <p className="mt-1 text-xs text-white/85 sm:text-sm">
            {isFirstTime && list.status === 'drawn'
              ? 'Responde estas preguntas rápidas sobre tu regalo y postre y al finalizar descubrirás de inmediato quién es tu Amigo Secreto 🎁'
              : 'Responde con sinceridad para que tu Amigo Secreto acierte con tu regalo y tu postre navideño.'}
          </p>

          {/* 2-Step Indicator */}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            {[
              { num: 1 as const, label: '1. Tu Regalo', icon: Gift },
              { num: 2 as const, label: '2. Tu Postre', icon: CakeSlice },
            ].map((item) => {
              const Icon = item.icon;
              const isCurrent = step === item.num;
              const isDone = step > item.num;
              return (
                <button
                  key={item.num}
                  type="button"
                  onClick={() => {
                    if (item.num < step || !isFirstTime) setStep(item.num);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition ${
                    isCurrent
                      ? 'bg-white text-[#0F3D2E] shadow-sm'
                      : isDone
                      ? 'bg-[#D4A359]/25 text-[#F5D799]'
                      : 'bg-white/10 text-white/70'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8">
          {error && (
            <div className="mb-5 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs font-medium text-red-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: GIFT QUESTIONNAIRE */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#0F3D2E]/8 px-2.5 py-0.5 text-xs font-semibold text-[#0F3D2E]">
                  🎁 Perfil de Regalo
                </span>
                <h2 className="mt-2 font-display text-xl text-[#0F3D2E]">
                  ¿Qué te haría ilusión recibir de regalo?
                </h2>
                <p className="mt-1 text-xs text-[#54635B]">
                  Tus respuestas le darán pistas claras a tu Amigo Secreto sin arruinar la sorpresa.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#2A3530]">
                  1. ¿Qué categorías de regalo te gustan más? (elige hasta 4)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {GIFT_CATEGORIES.map((cat) => {
                    const selected = giftProfile.categories.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setGiftProfile((prev) => ({
                            ...prev,
                            categories: toggleMulti(prev.categories, cat.id, 4),
                          }))
                        }
                        className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                          selected
                            ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white shadow-sm'
                            : 'border-[#0F3D2E]/12 bg-[#FAF6F0] text-[#26322C] hover:border-[#0F3D2E]/35 hover:bg-white'
                        }`}
                      >
                        <span className="text-base">{cat.emoji}</span>
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#2A3530]">
                  2. ¿Qué tipo de detalle prefieres?
                </label>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {GIFT_STYLES.map((style) => {
                    const selected = giftProfile.giftStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() =>
                          setGiftProfile((prev) => ({ ...prev, giftStyle: style.id }))
                        }
                        className={`rounded-2xl border p-3.5 text-left transition ${
                          selected
                            ? 'border-[#0F3D2E] bg-[#0F3D2E]/6 ring-2 ring-[#0F3D2E]/20'
                            : 'border-[#0F3D2E]/12 bg-white hover:border-[#0F3D2E]/30'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#0F3D2E]">
                          {style.emoji} {style.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#54635B]">{style.hint}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                    3. Talla de ropa
                  </label>
                  <input
                    type="text"
                    value={giftProfile.clothingSize}
                    onChange={(e) =>
                      setGiftProfile((prev) => ({ ...prev, clothingSize: e.target.value }))
                    }
                    placeholder="Ej. M / L / 10"
                    className="w-full rounded-xl border border-[#0F3D2E]/15 bg-[#FAF6F0] px-3 py-2.5 text-sm outline-none focus:border-[#0F3D2E] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                    Talla de calzado
                  </label>
                  <input
                    type="text"
                    value={giftProfile.shoeSize}
                    onChange={(e) =>
                      setGiftProfile((prev) => ({ ...prev, shoeSize: e.target.value }))
                    }
                    placeholder="Ej. 38 / 42"
                    className="w-full rounded-xl border border-[#0F3D2E]/15 bg-[#FAF6F0] px-3 py-2.5 text-sm outline-none focus:border-[#0F3D2E] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#2A3530]">
                    Colores favoritos
                  </label>
                  <input
                    type="text"
                    value={giftProfile.favoriteColors}
                    onChange={(e) =>
                      setGiftProfile((prev) => ({ ...prev, favoriteColors: e.target.value }))
                    }
                    placeholder="Ej. Verde, beige, negro"
                    className="w-full rounded-xl border border-[#0F3D2E]/15 bg-[#FAF6F0] px-3 py-2.5 text-sm outline-none focus:border-[#0F3D2E] focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#2A3530]">
                  4. Cuéntanos sobre tus pasatiempos, gustos o qué coleccionas
                </label>
                <textarea
                  rows={2}
                  value={giftProfile.hobbiesAndClues}
                  onChange={(e) =>
                    setGiftProfile((prev) => ({ ...prev, hobbiesAndClues: e.target.value }))
                  }
                  placeholder="Ej. Amo preparar café filtrado, leer novelas de misterio, hacer senderismo o cuidar plantas..."
                  className="w-full rounded-2xl border border-[#0F3D2E]/15 bg-[#FAF6F0] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D2E] focus:bg-white"
                />
              </div>

              <div className="rounded-2xl border border-[#D4A359]/35 bg-[#FFFBF2] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-bold text-[#7A5415]">
                      5. Lista de deseos (hasta 3 ideas concretas)
                    </label>
                    <p className="text-[11px] text-[#7D6538]">
                      Opcional: escribe ideas específicas o pega un enlace de referencia.
                    </p>
                  </div>
                  {giftProfile.wishlist.length < 3 && (
                    <button
                      type="button"
                      onClick={addWishlistSlot}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#7A5415]/12 px-3 py-1.5 text-xs font-semibold text-[#7A5415] hover:bg-[#7A5415]/20"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Otra idea
                    </button>
                  )}
                </div>

                <div className="mt-3 space-y-2.5">
                  {giftProfile.wishlist.map((item, idx) => (
                    <div key={idx} className="grid gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => updateWishlistItem(idx, 'title', e.target.value)}
                        placeholder={`Idea de regalo #${idx + 1} (ej. Audífonos, vela aromática, libro...)`}
                        className="rounded-xl border border-[#D4A359]/35 bg-white px-3 py-2 text-xs outline-none focus:border-[#7A5415] sm:col-span-7"
                      />
                      <div className="relative flex items-center gap-1 sm:col-span-5">
                        <LinkIcon className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#8B7855]" />
                        <input
                          type="url"
                          value={item.link || ''}
                          onChange={(e) => updateWishlistItem(idx, 'link', e.target.value)}
                          placeholder="Enlace opcional (https://...)"
                          className="w-full rounded-xl border border-[#D4A359]/35 bg-white py-2 pr-2 pl-8 text-xs outline-none focus:border-[#7A5415]"
                        />
                        {giftProfile.wishlist.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeWishlistSlot(idx)}
                            className="rounded-lg p-1.5 text-[#8B7855] hover:bg-red-50 hover:text-red-700"
                            aria-label="Eliminar idea"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#2A3530]">
                  6. ¿Algo que prefieras EVITAR recibir? (opcional)
                </label>
                <input
                  type="text"
                  value={giftProfile.avoidGifts}
                  onChange={(e) =>
                    setGiftProfile((prev) => ({ ...prev, avoidGifts: e.target.value }))
                  }
                  placeholder="Ej. Perfumes muy dulces, ropa formal, tazas (ya tengo muchas)..."
                  className="w-full rounded-2xl border border-[#0F3D2E]/15 bg-[#FAF6F0] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D2E] focus:bg-white"
                />
              </div>
            </div>
          )}

          {/* STEP 2: DESSERT QUESTIONNAIRE */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#9B2335]/10 px-2.5 py-0.5 text-xs font-semibold text-[#9B2335]">
                  🍰 Perfil de Postre Navideño
                </span>
                <h2 className="mt-2 font-display text-xl text-[#0F3D2E]">
                  ¿Cuál es tu postre ideal?
                </h2>
                <p className="mt-1 text-xs text-[#54635B]">
                  Ayuda a tu Amigo Secreto a elegir o preparar un postre delicioso que puedas disfrutar sin preocupaciones.
                </p>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#2A3530]">
                  1. ¿Qué sabores de postre te encantan?
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DESSERT_FLAVORS.map((flavor) => {
                    const selected = dessertProfile.flavors.includes(flavor.id);
                    return (
                      <button
                        key={flavor.id}
                        type="button"
                        onClick={() =>
                          setDessertProfile((prev) => ({
                            ...prev,
                            flavors: toggleMulti(prev.flavors, flavor.id),
                          }))
                        }
                        className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                          selected
                            ? 'border-[#9B2335] bg-[#9B2335] text-white shadow-sm'
                            : 'border-[#0F3D2E]/12 bg-[#FAF6F0] text-[#26322C] hover:border-[#9B2335]/40 hover:bg-white'
                        }`}
                      >
                        <span className="text-base">{flavor.emoji}</span>
                        <span>{flavor.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#2A3530]">
                  2. ¿Qué formato de postre prefieres?
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {DESSERT_TYPES.map((type) => {
                    const selected = dessertProfile.dessertTypes.includes(type.id);
                    return (
                      <button
                        key={type.id}
                        type="button"
                        onClick={() =>
                          setDessertProfile((prev) => ({
                            ...prev,
                            dessertTypes: toggleMulti(prev.dessertTypes, type.id),
                          }))
                        }
                        className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                          selected
                            ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white'
                            : 'border-[#0F3D2E]/12 bg-[#FAF6F0] text-[#26322C] hover:bg-white'
                        }`}
                      >
                        <span>{type.emoji}</span>
                        <span>{type.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#2A3530]">
                  3. ¿Qué nivel de dulzor disfrutas más?
                </label>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {SWEETNESS_LEVELS.map((lvl) => {
                    const selected = dessertProfile.sweetnessLevel === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() =>
                          setDessertProfile((prev) => ({ ...prev, sweetnessLevel: lvl.id }))
                        }
                        className={`rounded-2xl border p-3 text-left transition ${
                          selected
                            ? 'border-[#9B2335] bg-[#9B2335]/8 ring-2 ring-[#9B2335]/15'
                            : 'border-[#0F3D2E]/12 bg-white hover:border-[#9B2335]/35'
                        }`}
                      >
                        <p className="text-xs font-bold text-[#1D2823]">
                          {lvl.emoji} {lvl.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#54635B]">{lvl.hint}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-amber-300/60 bg-amber-50/70 p-4">
                <label className="block text-xs font-bold text-amber-950">
                  4. Restricciones alimentarias y alergias (¡muy importante!)
                </label>
                <p className="mt-0.5 text-[11px] text-amber-900/80">
                  Esta alerta aparecerá destacada para quien te regale.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  {DIETARY_RESTRICTIONS.map((rest) => {
                    const selected = dessertProfile.dietaryRestrictions.includes(rest.id);
                    return (
                      <button
                        key={rest.id}
                        type="button"
                        onClick={() => toggleDietary(rest.id)}
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? rest.id === 'ninguna'
                              ? 'border-emerald-700 bg-emerald-700 text-white'
                              : 'border-amber-800 bg-amber-800 text-white'
                            : 'border-amber-900/15 bg-white text-amber-950 hover:bg-amber-100/70'
                        }`}
                      >
                        {rest.emoji} {rest.label}
                      </button>
                    );
                  })}
                </div>

                <input
                  type="text"
                  value={dessertProfile.customAllergies}
                  onChange={(e) =>
                    setDessertProfile((prev) => ({ ...prev, customAllergies: e.target.value }))
                  }
                  placeholder="¿Alguna alergia o indicación específica? (ej. alérgico a las fresas, intolerante a la lactosa...)"
                  className="mt-3 w-full rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs outline-none focus:border-amber-700"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#2A3530]">
                  5. ¿Con qué bebida te gusta acompañar tu postre?
                </label>
                <div className="flex flex-wrap gap-2">
                  {PAIRING_DRINKS.map((drink) => {
                    const selected = dessertProfile.favoriteDrink === drink.id;
                    return (
                      <button
                        key={drink.id}
                        type="button"
                        onClick={() =>
                          setDessertProfile((prev) => ({ ...prev, favoriteDrink: drink.id }))
                        }
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'border-[#0F3D2E] bg-[#0F3D2E] text-white'
                            : 'border-[#0F3D2E]/15 bg-[#FAF6F0] text-[#26322C] hover:bg-white'
                        }`}
                      >
                        {drink.emoji} {drink.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#2A3530]">
                  6. ¿Cuál es tu postre soñado o favorito absoluto? *
                </label>
                <input
                  type="text"
                  value={dessertProfile.dreamDessert}
                  onChange={(e) =>
                    setDessertProfile((prev) => ({ ...prev, dreamDessert: e.target.value }))
                  }
                  placeholder="Ej. Torta de zanahoria con queso crema, Tiramisú, Cheesecake de maracuyá..."
                  className="w-full rounded-2xl border border-[#9B2335]/25 bg-[#FFF9FA] px-4 py-3 text-sm outline-none focus:border-[#9B2335] focus:bg-white focus:ring-2 focus:ring-[#9B2335]/15"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[#2A3530]">
                  7. Ingredientes o postres que NO te gustan (opcional)
                </label>
                <input
                  type="text"
                  value={dessertProfile.avoidDesserts}
                  onChange={(e) =>
                    setDessertProfile((prev) => ({ ...prev, avoidDesserts: e.target.value }))
                  }
                  placeholder="Ej. Uvas pasas, coco rallado, gelatina, licor en el postre..."
                  className="w-full rounded-2xl border border-[#0F3D2E]/15 bg-[#FAF6F0] px-4 py-2.5 text-sm outline-none focus:border-[#0F3D2E] focus:bg-white"
                />
              </div>
            </div>
          )}

          {/* Footer buttons */}
          <div className="mt-8 flex items-center justify-between gap-3 border-t border-[#0F3D2E]/10 pt-5">
            {step === 2 ? (
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep(1);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F3D2E]/15 bg-white px-4 py-2.5 text-sm font-semibold text-[#0F3D2E] hover:bg-[#FAF6F0]"
              >
                <ArrowLeft className="h-4 w-4" />
                Volver a Regalo
              </button>
            ) : onCancel && !isFirstTime ? (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-xl px-4 py-2.5 text-sm font-semibold text-[#54635B] hover:bg-black/5"
              >
                Cancelar
              </button>
            ) : (
              <div />
            )}

            {step === 1 ? (
              <button
                type="button"
                onClick={goNextStep}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#0F3D2E] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#15523E]"
              >
                Siguiente: Preguntas de Postre
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#9B2335] px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#821B2B] disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4 text-[#F5D799]" />
                )}
                {isFirstTime && list.status === 'drawn'
                  ? 'Guardar gustos y descubrir mi Amigo Secreto 🎁'
                  : 'Guardar mis preferencias'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
