import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/supabase/admin";
import {
  accesoRepaso,
  ESTADOS,
  hijosDe,
  medioDePago,
  renglonesDe,
} from "@/lib/repasoServidor";

// Lista de pedidos para el repaso diario. SOLO LECTURA, con la clave
// REPASO_TOKEN. Uso: /api/repaso/pedidos?desde=2026-12-01 (por defecto, los
// últimos 15 días; máximo 120).
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const sinCache = { "Cache-Control": "no-store, max-age=0" };

export async function GET(req: Request) {
  const acceso = accesoRepaso(req);
  if (acceso === "apagado") {
    return NextResponse.json({ error: "repaso apagado (falta la clave en Railway)" }, { status: 503, headers: sinCache });
  }
  if (acceso === "negado") {
    return NextResponse.json({ error: "clave incorrecta" }, { status: 401, headers: sinCache });
  }

  const pedido = new URL(req.url).searchParams.get("desde") || "";
  const limite = new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10);
  const porDefecto = new Date(Date.now() - 15 * 86400000).toISOString().slice(0, 10);
  const desde = /^\d{4}-\d{2}-\d{2}$/.test(pedido) ? (pedido < limite ? limite : pedido) : porDefecto;

  try {
    const { data: ventas, error } = await supabaseAdmin
      .from("sales")
      .select(
        "id, order, account_id, total, status, status_detail, payment_type_id, payment_method_id, transfer_status, transfer_proof_url, delivered, recordatorio_enviado, date_approved, created_at, profile:profile(name, lastname, email, phone)",
      )
      .gte("created_at", `${desde}T00:00:00-03:00`)
      .order("created_at", { ascending: false })
      .limit(2000);
    if (error) throw new Error(error.message);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filas = (ventas || []) as any[];
    const hijos = await hijosDe([...new Set(filas.map((v) => v.account_id).filter(Boolean))]);
    const renglones = await renglonesDe(filas.map((v) => v.id));

    const pedidos = filas.map((v) => ({
      orden: v.order,
      creada: v.created_at,
      estado: ESTADOS[v.status || ""] || v.status || "",
      motivo_mp: v.status_detail || "",
      pago: medioDePago(v.payment_type_id),
      medio_mp: v.payment_method_id || "",
      total: v.total,
      aprobada: v.date_approved,
      comprobante: !!v.transfer_proof_url,
      transferencia: v.transfer_status || "",
      entregada: !!v.delivered,
      aviso_sin_pagar: v.recordatorio_enviado || null,
      cliente: `${v.profile?.lastname ?? ""} ${v.profile?.name ?? ""}`.trim(),
      email: v.profile?.email ?? "",
      telefono: v.profile?.phone ?? "",
      alumnos: hijos[v.account_id] || [],
      renglones: (renglones[v.id] || []).map((r) => ({ ...r, imagen: undefined })),
    }));

    return NextResponse.json({ desde, cantidad: pedidos.length, pedidos }, { headers: sinCache });
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : "error desconocido";
    return NextResponse.json({ error: mensaje }, { status: 500, headers: sinCache });
  }
}
