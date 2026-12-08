// PDF de una orden armado en el SERVIDOR (para /api/repaso). Es el mismo
// dibujo que el botón "Descargar" del panel (OrderDetailClient.generatePDF):
// mismas posiciones y mismos textos, para que quien lee esos PDF (el armado
// del pedido al laboratorio) los entienda igual. Si se cambia uno, cambiar
// el otro.
//
// Sin imports con "@/": así se puede probar suelto con node.
import { jsPDF } from "jspdf";
import autoTableModulo from "jspdf-autotable";

// Según quién lo cargue (Next o node suelto) la función viene directa o en .default
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const autoTable: typeof autoTableModulo = (autoTableModulo as any).default ?? autoTableModulo;

export interface AlumnoPdf {
  nombre: string; // "nombre apellido"
  curso: string; // "grado división"
  colegio: string;
}

export interface RenglonPdf {
  archivo: string;
  producto: string;
  colegio: string;
  carpeta: string;
  precio: number;
  cantidad: number;
  importe: number;
  miniatura?: string | null; // data:image/jpeg;base64,... (opcional)
}

export interface OrdenPdf {
  orden: string;
  creada: string | null;
  cliente: string;
  email: string;
  telefono: string;
  total: number | null;
  estado: string; // "Pagado", "Pendiente"...
  alumnos: AlumnoPdf[];
  renglones: RenglonPdf[];
  logo?: string | null; // data:image/png;base64,...
}

const plata = (n: number) =>
  !n ? "0" : n.toLocaleString("es-AR", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

// dd / MM / yyyy en hora de Argentina (el servidor corre en UTC)
const fecha = (iso: string | null) => {
  if (!iso) return "";
  const p = new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).formatToParts(new Date(iso));
  const v = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${v("day")} / ${v("month")} / ${v("year")}`;
};

export const armarPdfOrden = (o: OrdenPdf): Uint8Array => {
  const doc = new jsPDF();
  autoTable(doc, {});

  if (o.logo) {
    try {
      doc.addImage(o.logo, "PNG", 10, 10, 50, 30);
    } catch {
      // sin logo no pasa nada
    }
  }

  const startY = 50;
  doc.setFontSize(18);
  doc.text("Detalles de la Orden", 10, startY);

  doc.setFontSize(12);
  doc.text(`Orden: ${o.orden}`, 10, startY + 10);
  doc.text(`Fecha: ${fecha(o.creada)}`, 10, startY + 20);
  doc.text(`Cliente: ${o.cliente}`, 10, startY + 30);
  doc.text(`Email: ${o.email}`, 10, startY + 40);
  doc.text(`Telefono: ${o.telefono}`, 10, startY + 50);
  if (o.total) doc.text(`Total: $${o.total.toFixed(2)}`, 10, startY + 60);
  doc.text(`Estado: ${o.estado}`, 10, startY + 70);

  const colegios = [...new Set(o.alumnos.map((a) => a.colegio))];

  const alumnos = (x: number, y: number) => {
    o.alumnos.forEach((a) => {
      const nombre = `${a.nombre} - `;
      const ancho = doc.getTextWidth(nombre);
      doc.setFillColor(255, 255, 150);
      doc.rect(x + ancho, y - 4, doc.getTextWidth(a.curso) + 2, 6, "F");
      doc.setTextColor(0, 0, 0);
      doc.text(nombre, x, y);
      doc.text(a.curso, x + ancho, y);
      y += 5;
    });
  };

  let y = 20;
  doc.text("Colegio:", 110, y);
  colegios.forEach((c) => {
    y += 5;
    doc.text(c || "", 110, y);
  });
  y += 10;
  doc.text("Alumno/s:", 110, y);
  alumnos(110, y + 5);

  autoTable(doc, {
    startY: startY + 80,
    head: [["Miniatura", "Archivo", "Producto", "Colegio", "Carpeta", "Precio", "Cantidad", "Importe"]],
    body: o.renglones.map((r) => [
      "",
      r.archivo,
      r.producto,
      r.colegio,
      r.carpeta,
      plata(r.precio),
      String(r.cantidad),
      plata(r.importe),
    ]),
    didDrawCell: (data) => {
      if (data.section !== "body" || data.column.index !== 0) return;
      const mini = o.renglones[data.row.index]?.miniatura;
      if (!mini) return;
      const lado = 10;
      try {
        doc.addImage(
          mini,
          "JPEG",
          data.cell.x + (data.cell.width - lado) / 2,
          data.cell.y + (data.cell.height - lado) / 2,
          lado,
          lado,
        );
      } catch {
        // una miniatura que no se puede dibujar no frena el PDF
      }
    },
  });

  // Talón de abajo (línea de corte + colegio y alumnos), igual que el panel
  const lineY = startY + 160 + 50;
  const ancho = doc.internal.pageSize.width;
  doc.setLineDashPattern([3, 3], 0);
  doc.setDrawColor(0, 0, 0);
  doc.line(10, lineY, ancho - 10, lineY);
  doc.setLineDashPattern([], 0);

  const textY = lineY + 10;
  doc.setFontSize(12);
  doc.text("Colegio:", 20, textY);
  let yIzq = textY + 5;
  colegios.forEach((c) => {
    doc.text(c || "", 20, yIzq);
    yIzq += 5;
  });
  doc.text("Alumno/s:", 100, textY);
  alumnos(100, textY + 5);

  return new Uint8Array(doc.output("arraybuffer"));
};
