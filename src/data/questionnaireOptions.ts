import type { DessertProfile, GiftProfile, ThemeColor } from '../types/santa';

export interface OptionItem {
  id: string;
  label: string;
  emoji: string;
  hint?: string;
}

export const GIFT_CATEGORIES: OptionItem[] = [
  { id: 'tecnologia', label: 'Tecnología y gadgets', emoji: '🎧' },
  { id: 'ropa', label: 'Ropa y accesorios', emoji: '🧣' },
  { id: 'hogar', label: 'Hogar y decoración', emoji: '🕯️' },
  { id: 'libros', label: 'Libros y papelería', emoji: '📚' },
  { id: 'cuidado', label: 'Cuidado personal y perfumes', emoji: '✨' },
  { id: 'juegos', label: 'Juegos de mesa y hobbies', emoji: '🎲' },
  { id: 'deportes', label: 'Deporte y aire libre', emoji: '🏃' },
  { id: 'gastronomia', label: 'Café, vinos o gourmet', emoji: '☕' },
  { id: 'experiencias', label: 'Experiencias o bonos', emoji: '🎟️' },
  { id: 'arte', label: 'Arte, música o manualidades', emoji: '🎨' },
];

export const GIFT_STYLES: OptionItem[] = [
  {
    id: 'util',
    label: 'Útil para el día a día',
    emoji: '🧰',
    hint: 'Algo práctico que realmente use seguido',
  },
  {
    id: 'capricho',
    label: 'Un capricho o detalle especial',
    emoji: '🎁',
    hint: 'Algo lindo que normalmente no me compro',
  },
  {
    id: 'personalizado',
    label: 'Emotivo o personalizado',
    emoji: '💛',
    hint: 'Con significado, foto, nombre o hecho a mano',
  },
  {
    id: 'sorpresa',
    label: '¡Sorpréndeme!',
    emoji: '🌟',
    hint: 'Confío en la creatividad de mi Amigo Secreto',
  },
];

export const DESSERT_FLAVORS: OptionItem[] = [
  { id: 'chocolate', label: 'Chocolate intenso', emoji: '🍫' },
  { id: 'frutas', label: 'Frutas y cítricos', emoji: '🍓' },
  { id: 'vainilla_caramelo', label: 'Vainilla y caramelo / arequipe', emoji: '🍮' },
  { id: 'cafe', label: 'Café o tiramisú', emoji: '☕' },
  { id: 'tres_leches', label: 'Tres leches y cremosos', emoji: '🥛' },
  { id: 'queso', label: 'Cheesecake / queso crema', emoji: '🍰' },
  { id: 'frutos_secos', label: 'Pistacho, almendra o turrón', emoji: '🌰' },
  { id: 'navideno', label: 'Tradicional navideño (natilla, buñuelos, panettone)', emoji: '🎄' },
];

export const DESSERT_TYPES: OptionItem[] = [
  { id: 'torta', label: 'Torta o pastel', emoji: '🎂' },
  { id: 'frio', label: 'Postre frío / helado / mousse', emoji: '🍨' },
  { id: 'galletas', label: 'Galletas o brownies', emoji: '🍪' },
  { id: 'tarta', label: 'Pie o tarta', emoji: '🥧' },
  { id: 'chocolates', label: 'Bombones o chocolates artesanales', emoji: '🍬' },
  { id: 'individual', label: 'Postre en vasito / porción personal', emoji: '🧁' },
];

export const SWEETNESS_LEVELS: Array<{
  id: DessertProfile['sweetnessLevel'];
  label: string;
  emoji: string;
  hint: string;
}> = [
  { id: 'suave', label: 'Poco dulce / Suave', emoji: '🍃', hint: 'Sabores ligeros, nada empalagoso' },
  { id: 'equilibrado', label: 'Punto equilibrado', emoji: '✨', hint: 'Dulce justo y balanceado' },
  { id: 'goloso', label: '¡Muy dulce / Goloso!', emoji: '🍯', hint: 'Mientras más indulgente, mejor' },
];

export const DIETARY_RESTRICTIONS: OptionItem[] = [
  { id: 'ninguna', label: 'Sin restricciones (como de todo)', emoji: '✅' },
  { id: 'sin_lactosa', label: 'Sin lactosa / deslactosado', emoji: '🥛' },
  { id: 'sin_gluten', label: 'Sin gluten', emoji: '🌾' },
  { id: 'sin_azucar', label: 'Sin azúcar / apto diabéticos', emoji: '💚' },
  { id: 'sin_frutos_secos', label: 'Sin maní ni frutos secos', emoji: '⚠️' },
  { id: 'vegano', label: 'Vegano / sin lácteos ni huevo', emoji: '🌱' },
];

export const PAIRING_DRINKS: OptionItem[] = [
  { id: 'cafe', label: 'Café', emoji: '☕' },
  { id: 'chocolate_caliente', label: 'Chocolate caliente', emoji: '🫖' },
  { id: 'te', label: 'Té o infusión', emoji: '🍵' },
  { id: 'vino', label: 'Vino o espumoso', emoji: '🥂' },
  { id: 'leche', label: 'Leche fría / malteada', emoji: '🥛' },
  { id: 'cualquiera', label: 'Cualquiera', emoji: '✨' },
];

export const CURRENCIES = [
  { code: 'COP', label: 'COP ($ Peso Colombiano)' },
  { code: 'USD', label: 'USD ($ Dólar)' },
  { code: 'MXN', label: 'MXN ($ Peso Mexicano)' },
  { code: 'EUR', label: 'EUR (€ Euro)' },
  { code: 'ARS', label: 'ARS ($ Peso Argentino)' },
  { code: 'CLP', label: 'CLP ($ Peso Chileno)' },
  { code: 'PEN', label: 'PEN (S/ Sol)' },
];

export const THEME_STYLES: Record<
  ThemeColor,
  {
    name: string;
    badge: string;
    banner: string;
    accent: string;
    ring: string;
    dot: string;
  }
> = {
  pine: {
    name: 'Pino Navideño',
    badge: 'bg-[#0F3D2E]/10 text-[#0F3D2E] border-[#0F3D2E]/20',
    banner: 'from-[#0F3D2E] via-[#165440] to-[#0B2E22]',
    accent: 'text-[#0F3D2E]',
    ring: 'ring-[#0F3D2E]',
    dot: 'bg-[#0F3D2E]',
  },
  cranberry: {
    name: 'Rojo Nochebuena',
    badge: 'bg-[#9B2335]/10 text-[#9B2335] border-[#9B2335]/20',
    banner: 'from-[#8C1D2E] via-[#A9263A] to-[#691320]',
    accent: 'text-[#9B2335]',
    ring: 'ring-[#9B2335]',
    dot: 'bg-[#9B2335]',
  },
  gold: {
    name: 'Estrella Dorada',
    badge: 'bg-[#A6782B]/12 text-[#7A5415] border-[#C9963B]/30',
    banner: 'from-[#7A5415] via-[#9E7022] to-[#5E3F0E]',
    accent: 'text-[#8B621B]',
    ring: 'ring-[#B68531]',
    dot: 'bg-[#C9963B]',
  },
  midnight: {
    name: 'Noche de Paz',
    badge: 'bg-[#1B2B4B]/10 text-[#1B2B4B] border-[#1B2B4B]/20',
    banner: 'from-[#16233E] via-[#21355C] to-[#0F192E]',
    accent: 'text-[#1B2B4B]',
    ring: 'ring-[#1B2B4B]',
    dot: 'bg-[#1B2B4B]',
  },
};

export function createEmptyGiftProfile(): GiftProfile {
  return {
    categories: [],
    giftStyle: '',
    clothingSize: '',
    shoeSize: '',
    favoriteColors: '',
    hobbiesAndClues: '',
    wishlist: [{ title: '', link: '' }],
    avoidGifts: '',
  };
}

export function createEmptyDessertProfile(): DessertProfile {
  return {
    flavors: [],
    dessertTypes: [],
    sweetnessLevel: 'equilibrado',
    dietaryRestrictions: ['ninguna'],
    customAllergies: '',
    favoriteDrink: '',
    dreamDessert: '',
    avoidDesserts: '',
  };
}

export function getOptionLabel(list: OptionItem[], id: string): string {
  const found = list.find((item) => item.id === id);
  return found ? `${found.emoji} ${found.label}` : id;
}

function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: currency || 'COP',
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString('es-CO')}`;
  }
}

export function formatBudget(
  minAmount: number | null | undefined,
  maxAmount: number | null | undefined,
  currency: string
): string {
  const hasMin = minAmount != null && !Number.isNaN(minAmount);
  const hasMax = maxAmount != null && !Number.isNaN(maxAmount);

  if (hasMin && hasMax) {
    return `${formatMoney(minAmount, currency)} – ${formatMoney(maxAmount, currency)}`;
  }
  if (hasMin) {
    return `Desde ${formatMoney(minAmount, currency)}`;
  }
  if (hasMax) {
    return `Hasta ${formatMoney(maxAmount, currency)}`;
  }
  return 'Sin presupuesto definido';
}

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'Fecha por definir';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
}
