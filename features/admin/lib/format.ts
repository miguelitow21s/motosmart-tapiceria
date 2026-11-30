import { MAX_PRICE, MIN_PRICE, priceLooksIncomplete } from "@/lib/price-limits";

const thousands = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });

/** "145.000": cifra con puntos de miles, sin signo de pesos (el campo ya lo muestra). */
export function formatThousands(value: number) {
  return thousands.format(value);
}

/** Lee lo que se escribió en un campo de precio: solo dígitos, máximo 9 (hasta $999.999.999). */
export function parseDigits(text: string): number | null {
  const digits = text.replace(/\D/g, "").slice(0, 9);
  return digits ? Number(digits) : null;
}

/**
 * Lee un precio pegado de Excel, de un chat o del banco: «$ 145.000,00» o
 * «145,000.00» son 145.000 pesos. Los centavos (una coma o un punto con 1 o
 * 2 cifras al final) se quitan; si no, «145.000,00» se leería 14.500.000.
 * Solo al pegar: al borrar tecleando, «145.00» es un paso hacia «14.500».
 */
export function parsePastedAmount(text: string): number | null {
  return parseDigits(text.trim().replace(/[.,]\d{1,2}$/, ""));
}

// Los límites viven en lib/price-limits.ts: la tienda usa los mismos para no
// mostrar un precio mal escrito.
export { MIN_PRICE, priceLooksIncomplete };
export const INCOMPLETE_PRICE_TEXT = "El precio parece incompleto: escríbelo completo en pesos, por ejemplo 148.000.";

/** Tope contra ceros de más; la API rechaza lo mismo (ver lib/price-limits.ts). */
export { MAX_PRICE };
export const TOO_HIGH_PRICE_TEXT = "El precio es demasiado alto: revisa que no sobre un cero.";

/**
 * Nombre de relleno que viene de los datos viejos («Diseno 2 para Yamaha»,
 * «AKT Design 4»): en la tienda y en Google se ve mejor un nombre de verdad.
 */
export function designNameIsGeneric(name: string) {
  return /\b(dise[ñn]o|design)\s*\d+\b/i.test(name);
}

/** Precio mal escrito: le faltan los miles o le sobra un cero (datos viejos). */
export function priceNeedsReview(price: number | null | undefined) {
  return priceLooksIncomplete(price) || (price != null && price > MAX_PRICE);
}

export function toSlug(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** Fecha ISO a valor de <input type="datetime-local"> en la hora del teléfono. */
export function toDatetimeLocal(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromDatetimeLocal(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

/** "hace 5 min", "hace 3 días"… para la actividad. */
export function formatRelative(value: string, now = Date.now()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const seconds = Math.max(0, Math.floor((now - date.getTime()) / 1000));
  if (seconds < 60) return "hace un momento";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return days === 1 ? "ayer" : `hace ${days} días`;
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? "hace un mes" : `hace ${months} meses`;
  const years = Math.floor(months / 12);
  return years === 1 ? "hace un año" : `hace ${years} años`;
}

export function fileBaseName(name: string) {
  return name.replace(/\.[^/.]+$/, "");
}

/** "1 diseño", "3 diseños". */
export function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}
