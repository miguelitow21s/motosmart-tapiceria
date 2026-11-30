import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const WINDOW_MINUTES = 15;
/** Fallos seguidos desde una misma IP con un mismo correo. */
const LIMIT = 8;
/** Fallos desde una misma IP con cualquier correo. */
const IP_LIMIT = 20;
/** Fallos con un mismo correo desde muchas IP: solo frena un ataque repartido. */
const EMAIL_LIMIT = 60;

// Cuenta intentos fallidos reales en login_attempts, que solo el servidor
// escribe (migraciones 008/011). Antes contaba solo por correo: como el
// correo de la administradora es conocido, cualquiera la dejaba por fuera
// del panel con 8 contraseñas falsas. Ahora el bloqueo es por correo + IP
// (la IP la pone Vercel; IPv6 por su /64, ver lib/client-ip.ts) y por IP.
// La defensa de fondo contra fuerza bruta es la contraseña larga de Supabase
// Auth y sus propios límites.
export async function checkRateLimit(email: string, ip: string | null) {
  const supabase = createAdminSupabaseClient();
  const since = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000).toISOString();
  const failures = () =>
    supabase.from("login_attempts").select("id", { count: "exact", head: true }).eq("success", false).gte("created_at", since);

  const [sameBoth, sameIp, sameEmail] = await Promise.all([
    ip ? failures().eq("email", email.toLowerCase()).eq("ip", ip) : failures().eq("email", email.toLowerCase()),
    ip ? failures().eq("ip", ip) : Promise.resolve({ count: 0, error: null }),
    failures().eq("email", email.toLowerCase())
  ]);
  const error = sameBoth.error ?? sameIp.error ?? sameEmail.error;

  if (error) {
    // No bloquear el login por un fallo de infraestructura del propio
    // contador: Supabase Auth sigue siendo la defensa real contra fuerza
    // bruta (bloqueo propio + captcha si esta configurado).
    console.error("checkRateLimit", error.message);
    return { allowed: true, remaining: LIMIT, retryAfterMs: 0 };
  }

  const attempts = sameBoth.count ?? 0;
  if (attempts >= LIMIT || (sameIp.count ?? 0) >= IP_LIMIT || (sameEmail.count ?? 0) >= EMAIL_LIMIT) {
    return { allowed: false, remaining: 0, retryAfterMs: WINDOW_MINUTES * 60 * 1000 };
  }

  return { allowed: true, remaining: LIMIT - attempts, retryAfterMs: 0 };
}
