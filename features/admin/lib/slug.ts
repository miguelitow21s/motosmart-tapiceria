/*
  Dirección web de un diseño o una marca (/marca/auteco/boxer-ct-100).

  Dos sillas pueden llamarse igual; lo que no se repite es la dirección dentro
  de una marca (unique(brand_id, slug) en la base de datos). Sin imports: lo
  usan el panel, la API y las pruebas.
*/

/** Tope de la dirección, igual en el formulario y en la API. */
export const SLUG_MAX = 60;

export function toSlug(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/** La misma dirección si está libre; si no, con el primer número libre: boxer-ct-100-2, -3… */
export function freeSlug(base: string, taken: Iterable<string>) {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n += 1) {
    const suffix = `-${n}`;
    const candidate = base.slice(0, SLUG_MAX - suffix.length).replace(/-+$/, "") + suffix;
    if (!used.has(candidate)) return candidate;
  }
}

type Named = { id: string; brand_id: string; name: string; slug: string };

const nameKey = (design: Pick<Named, "brand_id" | "name">) => `${design.brand_id}|${toSlug(design.name)}`;

/**
 * Referencia (la dirección) de los diseños que comparten nombre y marca, por
 * id. Es la misma «Referencia» que llega en el mensaje de WhatsApp: con ella
 * se sabe cuál de las dos «BOXER CT 100» es.
 */
export function repeatedNameRefs(designs: Named[]) {
  const count = new Map<string, number>();
  for (const design of designs) count.set(nameKey(design), (count.get(nameKey(design)) ?? 0) + 1);
  return new Map(designs.filter((design) => count.get(nameKey(design))! > 1).map((design) => [design.id, design.slug]));
}

/** Nombre para elegir un diseño en una lista: con su referencia solo si se repite. */
export function designOptionLabel(design: Pick<Named, "id" | "name">, refs: Map<string, string>) {
  const ref = refs.get(design.id);
  return ref ? `${design.name} (${ref})` : design.name;
}
