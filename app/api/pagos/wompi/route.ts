import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { fetchTransaction, parseTransaction, wompiConfig } from "@/lib/wompi";
import { verifyEvent, type WompiEvent } from "@/lib/wompi-crypto";
import { applyTransaction } from "@/features/payments/server/orders";

/*
  Eventos de Wompi (URL de eventos en comercios.wompi.co > Desarrolladores):
    https://<dominio>/api/pagos/wompi

  Wompi avisa aquí cada cambio de una transacción. El evento solo cuenta si
  viene firmado con el secreto de eventos, y aun así no se usan sus datos: la
  referencia no va en la firma y un evento viejo se podría reenviar. Con el id
  se le pregunta la transacción a Wompi (llave privada) y se aplica lo que
  Wompi responde. Respuestas:
    200  procesado, repetido o ajeno (Wompi no reintenta)
    401  firma que no cuadra
    502  Wompi no confirmó la transacción: reintenta (30 min, 3 h, 24 h)
    500  la base falló: Wompi reintenta
*/

export const dynamic = "force-dynamic";

const SIGNED = ["transaction.id", "transaction.status", "transaction.amount_in_cents"];

function signsTransaction(properties: unknown) {
  if (!Array.isArray(properties)) return false;
  return (
    SIGNED.every((name) => properties.includes(name)) &&
    properties.every((name) => typeof name === "string" && name.startsWith("transaction."))
  );
}

export async function POST(request: Request) {
  const config = wompiConfig();
  if (!config) return NextResponse.json({ error: "Pagos no configurados" }, { status: 503 });

  const event = (await request.json().catch(() => null)) as WompiEvent | null;
  if (!event || typeof event !== "object") return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });

  if (!verifyEvent(event, config.eventsSecret, request.headers.get("x-event-checksum"))) {
    return NextResponse.json({ error: "Firma inválida" }, { status: 401 });
  }
  // La firma tiene que cubrir la transacción (id, estado y monto), no otro
  // campo que el que envía haya elegido.
  if (!signsTransaction(event.signature?.properties)) {
    return NextResponse.json({ error: "Firma inválida" }, { status: 401 });
  }

  // Un evento de pruebas no toca los pedidos de producción (ni al revés).
  if (event.environment !== config.environment) return NextResponse.json({ ok: true, ignored: "environment" });
  if (event.event !== "transaction.updated") return NextResponse.json({ ok: true, ignored: "event" });

  const announced = parseTransaction((event.data as { transaction?: unknown } | undefined)?.transaction);
  if (!announced) return NextResponse.json({ ok: true, ignored: "transaction" });

  // La verdad la dice Wompi: referencia, estado, monto y moneda de su API.
  const transaction = await fetchTransaction(config, announced.id);
  if (!transaction) {
    return NextResponse.json({ error: "Wompi no confirmó la transacción" }, { status: 502 });
  }

  try {
    const result = await applyTransaction(createAdminSupabaseClient(), transaction, config.environment, transaction);
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    console.error("wompi webhook", error instanceof Error ? error.message : error);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
