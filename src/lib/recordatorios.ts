// Mail de "tu pedido quedó sin pagar" (solo del lado del servidor).
//
// Reglas (para no molestar ni confundir a nadie):
//  - la orden NO está pagada, tiene entre 24 y 72 horas y nunca se le mandó;
//  - no es una transferencia (esas las revisa Cris a mano);
//  - la familia NO hizo después otra compra que sí pagó (muchos reintentan
//    en una orden nueva: a esos no se les escribe);
//  - una sola vez por orden (queda anotado en sales.recordatorio_enviado).
import { supabaseAdmin } from "@/supabase/supabase";
import { sendEmail } from "@/lib/brevo";

const HORA = 60 * 60 * 1000;
const MAXIMO_POR_VUELTA = 30;
const LINK_MIS_COMPRAS = "https://fotosposada.com.ar/store/account/purchases";

interface VentaPendiente {
  id: string;
  order: string;
  total: number | null;
  account_id: string;
  created_at: string;
  profile: { email: string | null; name: string | null } | null;
}

const plata = (n: number | null) =>
  "$" + Math.round(n || 0).toLocaleString("es-AR");

const plantilla = (nombre: string, venta: VentaPendiente) => `
<div style="font-family:Arial,sans-serif;font-size:15px;color:#222;max-width:520px">
  <p>Hola${nombre ? " " + nombre : ""}:</p>
  <p>Vimos que tu pedido de fotos <b>N° ${venta.order}</b> (${plata(venta.total)})
  quedó <b>sin pagar</b>. Si todavía lo querés, podés terminarlo acá:</p>
  <p style="margin:24px 0">
    <a href="${LINK_MIS_COMPRAS}" style="background:#139FDC;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">
      Ir a Mis compras y pagar
    </a>
  </p>
  <p>Entrá a <b>Mis compras</b>, buscá el pedido y tocá <b>"Pagar"</b>.</p>
  <p>Si ya lo pagaste o no lo querés, ignorá este mail. Ante cualquier duda,
  respondé a contacto@fotosposada.com.ar.</p>
  <p>Gracias,<br/>Fotos Posada</p>
</div>`;

export async function mandarRecordatorios(): Promise<number> {
  const ahora = Date.now();
  const desde = new Date(ahora - 72 * HORA).toISOString();
  const hasta = new Date(ahora - 24 * HORA).toISOString();

  const { data, error } = await supabaseAdmin
    .from("sales")
    .select(
      "id, order, total, account_id, created_at, profile:profile(email, name)",
    )
    .or("status.is.null,status.neq.approved")
    .is("recordatorio_enviado", null)
    .is("transfer_proof_url", null)
    .or("payment_type_id.is.null,payment_type_id.neq.transfer")
    .gt("total", 0)
    .gte("created_at", desde)
    .lte("created_at", hasta)
    .order("created_at", { ascending: true })
    .limit(MAXIMO_POR_VUELTA);
  if (error) throw new Error(error.message);

  let enviados = 0;
  for (const venta of (data || []) as unknown as VentaPendiente[]) {
    const email = (venta.profile?.email || "").trim();

    // ¿Pagó después otra orden? Entonces reintentó y ya está: no se le escribe
    const { count } = await supabaseAdmin
      .from("sales")
      .select("id", { count: "exact", head: true })
      .eq("account_id", venta.account_id)
      .eq("status", "approved")
      .gt("created_at", venta.created_at);

    const yaResuelto = (count || 0) > 0;
    const mailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (!yaResuelto && mailValido) {
      await sendEmail({
        subject: `Tu pedido de fotos N° ${venta.order} quedó sin pagar`,
        to: [{ email, name: venta.profile?.name || "" }],
        htmlContent: plantilla(venta.profile?.name || "", venta),
      });
      enviados++;
    }

    // Se anota aunque no se haya mandado (ya resuelto / mail inválido) para
    // no volver a evaluarla en cada vuelta
    await supabaseAdmin
      .from("sales")
      .update({ recordatorio_enviado: new Date().toISOString() })
      .eq("id", venta.id);
  }
  return enviados;
}
