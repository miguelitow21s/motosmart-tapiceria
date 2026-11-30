import { NextResponse } from "next/server";
import { z } from "zod";
import { clientIp, ipBucket } from "@/lib/client-ip";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { readJson } from "@/lib/api-response";

// Solo los eventos que manda la tienda (lib/analytics.ts), con datos cortos:
// así nadie llena la base con basura desde este endpoint público.
const EVENTS = ["whatsapp_click", "brand_click", "checkout_start"] as const;
const PER_IP_LIMIT = 120;
const WINDOW_MS = 60 * 60 * 1000;

const eventSchema = z.object({
  name: z.enum(EVENTS),
  payload: z
    .record(z.string().max(40), z.union([z.string().max(160), z.number(), z.boolean()]))
    .refine((value) => Object.keys(value).length <= 6)
    .optional()
});

export async function POST(request: Request) {
  const parsed = eventSchema.safeParse(await readJson(request));
  if (!parsed.success) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  // En local (ADMIN_DEMO=1) las llaves son las de producción: nada de escribir ahí.
  if (process.env.ADMIN_DEMO === "1") return NextResponse.json({ ok: true, demo: true }, { status: 201 });

  // Antes usaba el cliente anon: con RLS "with check (true)" y grant insert a
  // anon, cualquiera podia escribir directo contra PostgREST con la anon key
  // (publica por diseno), sin pasar por este endpoint. La migracion 011
  // revoca ese insert; ahora solo el servidor escribe, con service_role.
  const ip = ipBucket(clientIp(request.headers)) ?? "unknown";
  const supabase = createAdminSupabaseClient();
  // Tope por IP y por hora: pasado el tope se responde bien pero no se guarda.
  const { count, error: countError } = await supabase
    .from("analytics_events")
    .select("id", { count: "exact", head: true })
    .eq("ip", ip)
    .gte("created_at", new Date(Date.now() - WINDOW_MS).toISOString());
  if (countError) {
    console.error("analytics count", countError.message);
    return NextResponse.json({ ok: true, skipped: true }, { status: 202 });
  }
  if ((count ?? 0) >= PER_IP_LIMIT) return NextResponse.json({ ok: true, skipped: true }, { status: 202 });

  const { error } = await supabase.from("analytics_events").insert({
    event_name: parsed.data.name,
    payload: parsed.data.payload ?? {},
    ip
  });

  if (error) {
    console.error("analytics insert", error.message);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
