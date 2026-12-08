// Solo del lado del servidor (usa la llave maestra): NO importar en pantallas.
//
// Acceso de SOLO LECTURA a los pedidos para el repaso diario (/api/repaso).
// Entra únicamente quien manda la clave REPASO_TOKEN (variable de Railway,
// sin NEXT_PUBLIC_). Estas rutas no escriben ni cambian nada en la base.
import { timingSafeEqual } from "crypto";
import { supabaseAdmin } from "@/supabase/admin";

// Menos de 32 letras no se acepta: una clave corta se adivina probando.
const LARGO_MINIMO = 32;

export const accesoRepaso = (req: Request): "ok" | "apagado" | "negado" => {
  const clave = process.env.REPASO_TOKEN || "";
  if (clave.length < LARGO_MINIMO) return "apagado";
  const enviada = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(enviada);
  const b = Buffer.from(clave);
  return a.length === b.length && timingSafeEqual(a, b) ? "ok" : "negado";
};

export const ESTADOS: Record<string, string> = {
  approved: "Pagado",
  pending: "Pendiente",
  in_process: "En revisión",
  rejected: "Rechazado",
  failed: "Rechazado",
  cancelled: "Cancelado",
  refunded: "Devuelto",
};

// Igual que la columna del panel de Pedidos
export const medioDePago = (tipo: string | null) =>
  tipo === "account_money" ? "Efectivo" : tipo === "transfer" ? "Transferencia" : "Tarjeta";

export interface Hijo {
  nombre: string;
  curso: string;
  colegio: string;
}

// Alumnos de cada cuenta, con el curso como lo muestra el detalle de la orden
export const hijosDe = async (cuentas: string[]) => {
  const hijos: Record<string, Hijo[]> = {};
  for (let i = 0; i < cuentas.length; i += 100) {
    const { data, error } = await supabaseAdmin
      .from("profile_students")
      .select(
        "profile_id, student:students(name, lastname, grade:grades(grade, division), school:schools(name))",
      )
      .in("profile_id", cuentas.slice(i, i + 100));
    if (error) throw new Error(error.message);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (data || []).forEach((fila: any) => {
      const st = fila.student;
      (hijos[fila.profile_id] ||= []).push({
        nombre: `${st?.name} ${st?.lastname}`,
        curso: `${st?.grade?.grade} ${st?.grade?.division}`,
        colegio: st?.school?.name ?? "",
      });
    });
  }
  return hijos;
};

export interface Renglon {
  archivo: string;
  producto: string;
  colegio: string;
  carpeta: string;
  precio: number;
  cantidad: number;
  importe: number;
  imagen: string | null;
}

// Fotos pedidas de cada venta (misma consulta que el detalle de la orden)
export const renglonesDe = async (ventas: string[]) => {
  const renglones: Record<string, Renglon[]> = {};
  for (let i = 0; i < ventas.length; i += 100) {
    const { data, error } = await supabaseAdmin
      .from("sale_items")
      .select(
        "sale_id, price, quantity, total, product:products!fk_sale_items_product(name, school:schools(name)), file:files(title, image_url, folder:folders(title))",
      )
      .in("sale_id", ventas.slice(i, i + 100));
    if (error) throw new Error(error.message);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (data || []).forEach((it: any) => {
      (renglones[it.sale_id] ||= []).push({
        archivo: it.file?.title || "",
        producto: it.product?.name || "",
        colegio: it.product?.school?.name || "",
        carpeta: it.file?.folder?.title || "",
        precio: it.price ?? 0,
        cantidad: it.quantity ?? 1,
        importe: it.total ?? 0,
        imagen: it.file?.image_url || null,
      });
    });
  }
  return renglones;
};
