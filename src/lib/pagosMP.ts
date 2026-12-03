// Revisión de pagos contra Mercado Pago (solo del lado del servidor).
//
// Por qué existe: si el aviso de Mercado Pago (webhook) no llega o la web no
// lo puede anotar (pasó del 26 al 30/11/2026), la orden queda "Pendiente"
// aunque la familia haya pagado. Esto le pregunta a Mercado Pago por cada
// orden pendiente (por su número, que va como external_reference) y anota el
// resultado igual que lo haría el aviso.
import { supabaseAdmin } from "@/supabase/supabase";
import { updateSale } from "@/supabase/hooks/server/sales";

const TOKEN = () => process.env.MP_ACCESS_TOKEN as string;

// Lo mínimo que usamos de un pago de Mercado Pago (mismos nombres que la API)
export interface PagoMP {
  id?: number | string;
  status?: string;
  status_detail?: string;
  date_approved?: string | null;
  date_created?: string | null;
  payment_method_id?: string;
  payment_type_id?: string;
  collector_id?: number | string;
  payer?: unknown;
  external_reference?: string;
}

// Anota un pago en la venta (lo usan el aviso de Mercado Pago y la revisión)
export async function aplicarPago(saleId: string, payment: PagoMP) {
  const formData = new FormData();
  formData.append("status_detail", payment.status_detail || "");
  formData.append("transaction_id", payment.id?.toString() || "");
  // Las fechas vacías ("") rompen la columna timestamptz: solo si existen
  if (payment?.date_approved) {
    formData.append("date_approved", payment.date_approved);
  }
  if (payment?.date_created) {
    formData.append("date_created", payment.date_created);
  }
  formData.append("payment_method_id", payment.payment_method_id || "");
  formData.append("payment_type_id", payment.payment_type_id || "");
  formData.append("collector_id", payment.collector_id?.toString() || "");
  if (payment.payer) {
    formData.append("payer", JSON.stringify(payment.payer));
  }
  formData.append("status", payment.status || "");
  return updateSale(saleId, formData, true);
}

// Busca en Mercado Pago los pagos de una orden. Devuelve el aprobado si hay
// alguno; si no, el más nuevo. null = no hay pagos (nunca llegó a pagar).
export async function buscarPagoDeOrden(order: string): Promise<PagoMP | null> {
  const url =
    "https://api.mercadopago.com/v1/payments/search?sort=date_created&criteria=desc&limit=20&external_reference=" +
    encodeURIComponent(order);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${TOKEN()}` },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Mercado Pago respondió ${res.status}`);
  }
  const json = (await res.json()) as { results?: PagoMP[] };
  const pagos = (json.results || []).filter(
    (p) => String(p.external_reference || "") === String(order),
  );
  if (!pagos.length) return null;
  return pagos.find((p) => p.status === "approved") || pagos[0];
}

interface VentaARevisar {
  id: string;
  order: string;
  status: string | null;
  status_detail: string | null;
}

// Revisa UNA venta. Devuelve "pagada" si la pasó a Pagado.
export async function revisarVenta(
  venta: VentaARevisar,
): Promise<"pagada" | "actualizada" | "sin cambios" | "sin pagos"> {
  if (venta.status === "approved") return "sin cambios";
  const pago = await buscarPagoDeOrden(venta.order);
  if (!pago) return "sin pagos";
  if (
    pago.status === venta.status &&
    (pago.status_detail || "") === (venta.status_detail || "")
  ) {
    return "sin cambios";
  }
  const res = await aplicarPago(venta.id, pago);
  if (!res.success) throw new Error(res.message);
  return pago.status === "approved" ? "pagada" : "actualizada";
}

// Revisa las ventas NO pagadas de los últimos `dias` días (pagadas con
// Mercado Pago; las de transferencia se manejan a mano).
export async function revisarPendientes({
  dias = 7,
  limite = 80,
}: { dias?: number; limite?: number } = {}) {
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabaseAdmin
    .from("sales")
    .select("id, order, status, status_detail, payment_type_id")
    .or("status.is.null,status.neq.approved")
    .gte("created_at", desde)
    .is("transfer_proof_url", null)
    .order("created_at", { ascending: false })
    .limit(limite);
  if (error) throw new Error(error.message);

  const resultado = { revisadas: 0, pagadas: [] as string[], actualizadas: 0 };
  const ventas = (data || []).filter((v) => v.payment_type_id !== "transfer");
  for (const venta of ventas) {
    const r = await revisarVenta(venta as VentaARevisar);
    resultado.revisadas++;
    if (r === "pagada") resultado.pagadas.push(venta.order);
    if (r === "actualizada") resultado.actualizadas++;
  }
  return resultado;
}
