"use server";

import { getCurrentProfile } from "@/zustand/auth-store-server";
import { getSale } from "@/supabase/hooks/server/sales";
import { revisarPendientes, revisarVenta } from "@/lib/pagosMP";

const soloAdmin = async () => {
  const perfil = await getCurrentProfile();
  return perfil?.role === "admin";
};

// Botón del panel: revisa en Mercado Pago todas las órdenes no pagadas
// de los últimos 30 días.
export async function revisarPendientesEnMP() {
  if (!(await soloAdmin())) {
    return { success: false, message: "Solo para administradores" };
  }
  try {
    const r = await revisarPendientes({ dias: 30, limite: 300 });
    const message = r.pagadas.length
      ? `Revisé ${r.revisadas}: ${r.pagadas.length} estaban PAGADAS y ya figuran así (${r.pagadas.join(", ")})`
      : `Revisé ${r.revisadas}: ninguna estaba pagada en Mercado Pago`;
    return { success: true, message, pagadas: r.pagadas.length };
  } catch (err) {
    return {
      success: false,
      message:
        "No pude consultar Mercado Pago: " +
        (err instanceof Error ? err.message : "error desconocido"),
    };
  }
}

// Botón del detalle de una orden: revisa solo esa.
export async function revisarOrdenEnMP(saleId: string) {
  if (!(await soloAdmin())) {
    return { success: false, message: "Solo para administradores" };
  }
  try {
    const { sale } = await getSale(saleId, true);
    if (!sale) return { success: false, message: "Orden no encontrada" };
    const r = await revisarVenta(sale);
    const mensajes = {
      pagada: "Estaba PAGADA en Mercado Pago: ya figura como Pagado",
      actualizada: "Actualicé el estado con lo que dice Mercado Pago",
      "sin cambios": "Coincide con Mercado Pago: no hay nada que cambiar",
      "sin pagos": "En Mercado Pago no hay ningún pago de esta orden",
    } as const;
    return { success: true, message: mensajes[r], resultado: r };
  } catch (err) {
    return {
      success: false,
      message:
        "No pude consultar Mercado Pago: " +
        (err instanceof Error ? err.message : "error desconocido"),
    };
  }
}
