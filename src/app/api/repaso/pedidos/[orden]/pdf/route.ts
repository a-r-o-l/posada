import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { supabaseAdmin } from "@/supabase/admin";
import { accesoRepaso, ESTADOS, hijosDe, renglonesDe } from "@/lib/repasoServidor";
import { armarPdfOrden } from "@/lib/pdfOrdenServidor";

// El PDF de una orden, el mismo del botón "Descargar" del panel, para el
// repaso diario. SOLO LECTURA, con la clave REPASO_TOKEN.
// Uso: /api/repaso/pedidos/123456789012/pdf
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const sinCache = { "Cache-Control": "no-store, max-age=0" };

// Miniatura para la tabla: solo JPG livianos y sin esperar de más. Si no se
// puede, la orden sale igual (sin esa miniatura).
const miniatura = async (url: string | null) => {
  if (!url) return null;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    const datos = Buffer.from(await r.arrayBuffer());
    const esJpg = datos[0] === 0xff && datos[1] === 0xd8;
    if (!esJpg || datos.length > 700_000) return null;
    return `data:image/jpeg;base64,${datos.toString("base64")}`;
  } catch {
    return null;
  }
};

export async function GET(req: Request, { params }: { params: Promise<{ orden: string }> }) {
  const acceso = accesoRepaso(req);
  if (acceso === "apagado") {
    return NextResponse.json({ error: "repaso apagado (falta la clave en Railway)" }, { status: 503, headers: sinCache });
  }
  if (acceso === "negado") {
    return NextResponse.json({ error: "clave incorrecta" }, { status: 401, headers: sinCache });
  }

  const { orden } = await params;
  if (!/^\d{6,20}$/.test(orden)) {
    return NextResponse.json({ error: "número de orden inválido" }, { status: 400, headers: sinCache });
  }

  try {
    const { data: venta, error } = await supabaseAdmin
      .from("sales")
      .select("id, order, account_id, total, status, created_at, profile:profile(name, lastname, email, phone)")
      // La columna se llama "order", que para la base es palabra reservada en
      // la dirección (?order=...): se filtra con or=(order.eq.N), que no choca.
      // "orden" ya se validó arriba: solo números.
      .or(`order.eq.${orden}`)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!venta) {
      return NextResponse.json({ error: "orden no encontrada" }, { status: 404, headers: sinCache });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const v = venta as any;

    const alumnos = (await hijosDe([v.account_id]))[v.account_id] || [];
    const renglones = (await renglonesDe([v.id]))[v.id] || [];
    const minis = await Promise.all(renglones.map((r) => miniatura(r.imagen)));

    let logo: string | null = null;
    try {
      const archivo = await readFile(path.join(process.cwd(), "public", "logoposada.png"));
      logo = `data:image/png;base64,${archivo.toString("base64")}`;
    } catch {
      logo = null;
    }

    const pdf = armarPdfOrden({
      orden: v.order,
      creada: v.created_at,
      cliente: `${v.profile?.lastname} ${v.profile?.name}`,
      email: `${v.profile?.email}`,
      telefono: `${v.profile?.phone}`,
      total: v.total,
      estado: ESTADOS[v.status || ""] && ["approved", "pending", "rejected", "cancelled", "failed"].includes(v.status)
        ? ESTADOS[v.status]
        : "",
      alumnos,
      renglones: renglones.map((r, i) => ({ ...r, miniatura: minis[i] })),
      logo,
    });

    return new NextResponse(Buffer.from(pdf), {
      status: 200,
      headers: {
        ...sinCache,
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="orden_${v.order}.pdf"`,
      },
    });
  } catch (err) {
    const mensaje = err instanceof Error ? err.message : "error desconocido";
    return NextResponse.json({ error: mensaje }, { status: 500, headers: sinCache });
  }
}
