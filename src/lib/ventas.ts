// Fecha de cierre de ventas de una carpeta (folders.ventas_hasta, "AAAA-MM-DD").
// La venta está abierta HASTA ese día inclusive (hora de Argentina).
// Sin fecha = siempre abierta.

export const hoyArgentina = (): string =>
  new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const ventaCerrada = (ventasHasta?: string | null): boolean =>
  !!ventasHasta && hoyArgentina() > ventasHasta.slice(0, 10);

// "2026-11-12" -> "12/11/2026"
export const fechaCorta = (ventasHasta?: string | null): string => {
  if (!ventasHasta) return "";
  const [a, m, d] = ventasHasta.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
};
