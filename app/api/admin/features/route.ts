import { NextResponse } from "next/server";
import { z } from "zod";
import { canAccessAdmin, getCurrentUserRole, isAdmin } from "@/lib/auth";
import { logAdminActivity } from "@/lib/admin-activity";
import { assertCsrf } from "@/lib/security";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { invalidPayload, internalError, readJson } from "@/lib/api-response";

const MONEY_FEATURES = new Set(["payments_enabled"]);

const featureSchema = z.object({
  name: z.string().min(2).max(120),
  enabled: z.boolean()
});

const createFeatureSchema = z.object({
  key: z.string().min(2).max(120).optional(),
  name: z.string().min(2).max(120).optional(),
  enabled: z.boolean().default(false)
}).superRefine((value, ctx) => {
  if (!value.key && !value.name) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["key"], message: "Missing key/name" });
  }
});

export async function GET() {
  const { role } = await getCurrentUserRole();
  if (!canAccessAdmin(role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.from("features").select("name,enabled").order("name");
  if (error) return internalError("features GET", error);
  return NextResponse.json({ data });
}

export async function PATCH(request: Request) {
  try {
    assertCsrf(request);
  } catch {
    return NextResponse.json({ error: "CSRF invalido" }, { status: 403 });
  }

  const { role } = await getCurrentUserRole();
  if (!canAccessAdmin(role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = featureSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidPayload(parsed.error);
  // Cobrar en línea es cosa de dinero: lo decide solo el rol admin (igual que Ventas).
  if (MONEY_FEATURES.has(parsed.data.name) && !isAdmin(role)) {
    return NextResponse.json({ error: "Solo la administradora puede encender o apagar los pagos." }, { status: 403 });
  }

  const supabase = createAdminSupabaseClient();
  const { error } = await supabase
    .from("features")
    .update({ enabled: parsed.data.enabled, updated_at: new Date().toISOString() })
    .eq("name", parsed.data.name);
  if (error) return internalError("features PATCH", error);

  await logAdminActivity({
    action: "toggle_feature",
    entity: "feature",
    entityId: parsed.data.name,
    detail: { enabled: parsed.data.enabled }
  });

  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  try {
    assertCsrf(request);
  } catch {
    return NextResponse.json({ error: "CSRF invalido" }, { status: 403 });
  }

  const { role } = await getCurrentUserRole();
  if (!canAccessAdmin(role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = createFeatureSchema.safeParse(await readJson(request));
  if (!parsed.success) return invalidPayload(parsed.error);

  const key = (parsed.data.key ?? parsed.data.name ?? "").trim();
  if (!key) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });

  const supabase = createAdminSupabaseClient();
  const { error } = await supabase
    .from("features")
    .upsert({ name: key, enabled: parsed.data.enabled, updated_at: new Date().toISOString() }, { onConflict: "name" });
  if (error) return internalError("features POST", error);

  await logAdminActivity({
    action: "create_or_update",
    entity: "feature",
    entityId: key,
    detail: { enabled: parsed.data.enabled }
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
