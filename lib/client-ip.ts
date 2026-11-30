/*
  IP del visitante para frenar abusos (login, pedidos, estadísticas).

  En Vercel, x-real-ip y el primer valor de x-forwarded-for los pone la
  plataforma: el cliente no los controla. Una IPv6 se agrupa por su /64,
  porque cada casa o celular recibe un /64 entero y podría cambiar de
  dirección en cada petición para saltarse el conteo.
*/

export function clientIp(headers: Headers): string | null {
  const ip = headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0];
  const clean = ip?.trim();
  return clean ? clean.slice(0, 64) : null;
}

/** La IPv4 tal cual; la IPv6 recortada a su /64 ("2001:db8:1:2::/64"). */
export function ipBucket(ip: string | null): string | null {
  if (!ip) return null;
  if (!ip.includes(":")) return ip;
  const address = ip.split("%")[0].toLowerCase();
  const [head, tail] = address.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const missing = address.includes("::") ? Math.max(0, 8 - left.length - right.length) : 0;
  const groups = [...left, ...Array<string>(missing).fill("0"), ...right];
  return `${groups
    .slice(0, 4)
    .map((group) => (group || "0").replace(/^0+(?=.)/, ""))
    .join(":")}::/64`;
}
