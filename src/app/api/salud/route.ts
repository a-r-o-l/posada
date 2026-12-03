import { NextResponse } from "next/server";
import { hayLlaveMaestra, supabaseAdmin } from "@/supabase/admin";

// Chequeo de salud para el aviso de caídas (UptimeRobot lo visita cada 5 min).
// Prueba con la llave maestra (la misma que usa el aviso de pago de Mercado
// Pago) una lectura mínima en la base. Si la llave se borra o la base no
// responde, contesta 503 y llega el aviso. No devuelve datos de nadie.
export const dynamic = "force-dynamic";

const sinCache = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const faltan = [
    hayLlaveMaestra() ? "" : "llave maestra de Supabase",
    process.env.MP_ACCESS_TOKEN ? "" : "llave de Mercado Pago",
  ].filter(Boolean);
  if (faltan.length) {
    // Sin nombres de variables: "MP_ACCESS_TOKEN" contiene "OK" y engañaría
    // al aviso (que busca "OK")
    return new NextResponse(`FALLA: faltan ${faltan.length} llave(s) en Railway`, {
      status: 503,
      headers: sinCache,
    });
  }

  try {
    const { error } = await supabaseAdmin.from("schools").select("id").limit(1);
    if (error) {
      return new NextResponse(`FALLA: base o llave (${error.message})`, {
        status: 503,
        headers: sinCache,
      });
    }
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : "error desconocido";
    return new NextResponse(`FALLA: base (${mensaje})`, {
      status: 503,
      headers: sinCache,
    });
  }

  return new NextResponse("OK", { status: 200, headers: sinCache });
}
