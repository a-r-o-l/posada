import { Payment } from "mercadopago";
import { mercadopago } from "@/app/api";
import { getSale } from "@/supabase/hooks/server/sales";
import { getSaleItemsBySaleId } from "@/supabase/hooks/server/sale_items";
import { aplicarPago } from "@/lib/pagosMP";

// Aviso de Mercado Pago (webhook): anota el pago en la venta.
// La misma anotación la hace la revisión automática (/api/revisar-pagos)
// por si este aviso se pierde.
export async function POST(request: Request) {
  try {
    const body: { data: { id: string } } = await request.json();
    const payment = await new Payment(mercadopago).get({ id: body.data.id });

    // El ID de la venta viene en la metadata
    const saleId = payment.metadata.sale;
    const { sale: foundSale } = await getSale(saleId, true);
    const { data } = await getSaleItemsBySaleId(saleId, true);

    if (!foundSale) {
      console.error("Venta no encontrada:", saleId);
      return new Response(null, { status: 404 });
    }

    if (!data) {
      console.error("Items de venta no encontrados para la venta:", saleId);
      return new Response(null, { status: 404 });
    }

    const res = await aplicarPago(saleId, payment);
    if (res.success) {
      return new Response(null, { status: 200 });
    }
    console.error("Error actualizando venta:", res.message);
    return new Response(null, { status: 500 });
  } catch (error) {
    console.error("Error procesando webhook de MercadoPago:", error);
    return new Response(null, { status: 500 });
  }
}
