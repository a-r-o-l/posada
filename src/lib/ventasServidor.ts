// Solo del lado del servidor (usa la llave maestra): NO importar en pantallas.
import { supabaseAdmin } from "@/supabase/supabase";
import { fechaCorta, ventaCerrada } from "@/lib/ventas";

// Nombres de las carpetas del carrito cuya venta ya cerró. Si algo falla al
// consultar, no frena la compra (mejor vender que trabar).
export const carpetasCerradas = async (data: FormData): Promise<string[]> => {
  try {
    const prods = JSON.parse((data.get("products") as string) || "[]") as {
      file_id?: string;
      fileId?: string;
    }[];
    const ids = [
      ...new Set(prods.map((p) => p.file_id || p.fileId).filter(Boolean)),
    ] as string[];
    if (!ids.length) return [];
    const { data: files, error } = await supabaseAdmin
      .from("files")
      .select("id, folder:folders(title, ventas_hasta)")
      .in("id", ids);
    if (error || !files) return [];
    const nombres = new Set<string>();
    for (const f of files as unknown as {
      folder: { title: string; ventas_hasta: string | null } | null;
    }[]) {
      if (f.folder && ventaCerrada(f.folder.ventas_hasta)) {
        nombres.add(
          `"${f.folder.title}" (cerró el ${fechaCorta(f.folder.ventas_hasta)})`,
        );
      }
    }
    return [...nombres];
  } catch {
    return [];
  }
};

export const mensajeCerradas = (cerradas: string[]) =>
  `La venta de ${cerradas.join(", ")} ya cerró. Sacá esas fotos del carrito para poder pagar.`;
