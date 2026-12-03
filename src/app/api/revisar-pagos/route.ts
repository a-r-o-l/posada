import { NextResponse } from "next/server";
import { revisarPendientes } from "@/lib/pagosMP";
import { mandarRecordatorios } from "@/lib/recordatorios";

// Revisión automática de pagos. UptimeRobot la visita cada 30 minutos:
//  1) pregunta a Mercado Pago por las órdenes no pagadas de los últimos 7 días
//     y pasa a "Pagado" las que sí se pagaron (por si se perdió el aviso);
//  2) manda el mail de "tu pedido quedó sin pagar" (una vez por orden).
// Contesta "OK ..." si anduvo; si Mercado Pago o la base fallan, "FALLA" (503)
// y llega el aviso. No devuelve datos de nadie.
export const dynamic = "force-dynamic";
export const maxDuration = 120;

const sinCache = { "Cache-Control": "no-store, max-age=0" };
const CADA_MINUTOS = 10;
let ultimaVez = 0;
let ultimoResultado = "OK (todavía no corrió)";

export async function GET() {
  // Freno: si alguien la llama muchas veces seguidas, no se repite el trabajo
  if (Date.now() - ultimaVez < CADA_MINUTOS * 60 * 1000) {
    return new NextResponse(ultimoResultado, { status: 200, headers: sinCache });
  }
  ultimaVez = Date.now();

  if (!process.env.MP_ACCESS_TOKEN) {
    ultimaVez = 0;
    return new NextResponse("FALLA: falta la llave de Mercado Pago", {
      status: 503,
      headers: sinCache,
    });
  }

  try {
    const r = await revisarPendientes({ dias: 7, limite: 80 });
    let texto = `OK revisadas ${r.revisadas}, pasadas a pagado ${r.pagadas.length}`;
    try {
      const enviados = await mandarRecordatorios();
      texto += `, recordatorios ${enviados}`;
    } catch (err) {
      // El recordatorio es un extra: si falla no frena la revisión de pagos
      console.error("Recordatorios:", err);
      texto += ", recordatorios con error";
    }
    if (r.pagadas.length) {
      console.log("Revisión de pagos: pasadas a pagado", r.pagadas.join(", "));
    }
    ultimoResultado = texto;
    return new NextResponse(texto, { status: 200, headers: sinCache });
  } catch (err) {
    ultimaVez = 0;
    const mensaje = err instanceof Error ? err.message : "error desconocido";
    console.error("Revisión de pagos:", mensaje);
    return new NextResponse(`FALLA: ${mensaje}`, {
      status: 503,
      headers: sinCache,
    });
  }
}
