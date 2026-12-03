import { AspectRatio } from "@/components/ui/aspect-ratio";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Image from "next/image";
import React, { useEffect, useMemo, useState } from "react";
import SelectFileTableRow from "./SelectFileTableRow";
import { Button } from "@/components/ui/button";
import { useCartStore } from "@/zustand/useCartStore";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Product } from "@/supabase/models/product";
import { File } from "@/supabase/models/file";
import PublicFile from "./PublicFile";

interface IProductWithQuantity extends Product {
  quantity: number;
  isDownloadable?: boolean;
}

// Productos que necesitan el RETRATO del chico: si se piden desde la foto del
// grupo no sabemos qué retrato quieren. Se reconocen por el nombre (cada
// colegio tiene su propia lista). No incluye los Photobook de Comunión/Promesa
// (los arma Cris con fotos del evento).
const SOLO_RETRATO =
  /carpeta|photo ?book|foto ?book|combo|m[uú]ltiple|no grupo|archivo digital|retrato digital|im[aá]n/i;
const EXCEPCIONES = /comuni[oó]n|promesa/i;

const esSoloRetrato = (nombre: string) =>
  SOLO_RETRATO.test(nombre) && !EXCEPCIONES.test(nombre);

const AVISO_SOLO_RETRATO =
  "Este producto se pide desde el RETRATO de tu hijo/a (la Carpeta y el Photobook ya incluyen el grupo).";

function CartelGrupo() {
  return (
    <div className="mx-4 lg:mx-auto mb-3 max-w-[700px] rounded-md border border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs lg:text-sm text-amber-900">
      Esta es una <b>foto de grupo</b>. La <b>Carpeta</b>, el{" "}
      <b>Photobook</b>, la <b>Múltiple</b> y el <b>Imán</b> se piden desde el{" "}
      <b>RETRATO</b> de tu hijo/a: tocá su foto y elegilos ahí (la Carpeta y el
      Photobook ya incluyen el grupo).
    </div>
  );
}

function SelectFileModal({
  file,
  open,
  onClose,
  products,
  cerradaEl = null,
}: {
  file: File | null;
  open: boolean;
  onClose: () => void;
  products: Product[];
  // Fecha (dd/mm/aaaa) en que cerró la venta de la carpeta; null = abierta
  cerradaEl?: string | null;
}) {
  const addProduct = useCartStore((state) => state.addProduct);
  const [data, setData] = useState([] as IProductWithQuantity[]);

  useEffect(() => {
    if (!!products.length) {
      const prodsWithQuantity: IProductWithQuantity[] = products.map((prod) => {
        return { ...prod, quantity: 0, isDownloadable: prod.is_downloadable };
      });
      setData(prodsWithQuantity);
    }
  }, [products, open]);

  const handlePlus = (id: string) => {
    setData((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, quantity: item.quantity + 1 } : item,
      ),
    );
  };

  const handleMinus = (id: string) => {
    setData((prev) =>
      prev.map((item) =>
        item.id === id && item.quantity > 0
          ? { ...item, quantity: item.quantity - 1 }
          : item,
      ),
    );
  };

  // Venta cerrada: todo bloqueado. Foto de grupo: lo que va con retrato.
  const bloqueadoEnGrupo = (item: Product) =>
    !!cerradaEl || (!!file?.is_group && esSoloRetrato(item.name || ""));
  const avisoBloqueo = cerradaEl
    ? `La venta de esta carpeta cerró el ${cerradaEl}: ya no se puede comprar.`
    : AVISO_SOLO_RETRATO;

  const addHandler = () => {
    if (!file) {
      return toast.error("No se ha seleccionado un archivo");
    }
    if (cerradaEl) {
      return toast.error(
        `La venta de esta carpeta cerró el ${cerradaEl}: ya no se puede comprar.`,
      );
    }
    const selectedItems = data
      .filter((i) => i.quantity > 0)
      .map((it) => {
        return {
          id: `${it.id}${file.id}`,
          file_id: file?.id,
          product_id: it.id,
          file_title: file?.title,
          file_image_url: file.image_url || "",
          file_original_image_url: file.original_image_url || "",
          quantity: it.quantity,
          name: it.name,
          price: it.price,
          total: it.price * it.quantity,
          isDownloadable: it.isDownloadable || false,
        };
      });
    selectedItems.forEach((item) => addProduct(item));
    onClose();
    if (!!selectedItems.length) {
      toast.success("Producto agregado al carrito");
    }
  };

  const sortedProducts = useMemo(() => {
    return data.sort((a, b) => {
      return a.order - b.order;
    });
  }, [data]);

  return (
    <Drawer open={open} onOpenChange={onClose} dismissible={false}>
      <DrawerContent className="">
        <DrawerHeader>
          <DrawerTitle className="text-center text-xl lg:text-2xl">
            {file?.title}
          </DrawerTitle>
          <DrawerDescription className="text-center text-xs lg:text-base">
            Lista de productos disponibles para el archivo
          </DrawerDescription>
        </DrawerHeader>
        {cerradaEl ? (
          <div className="mx-4 lg:mx-auto mb-3 max-w-[700px] rounded-md border border-red-300 bg-red-50 px-4 py-2 text-center text-xs lg:text-sm text-red-900">
            La venta de esta carpeta <b>cerró el {cerradaEl}</b>: ya no se
            pueden comprar estas fotos.
          </div>
        ) : (
          file?.is_group && <CartelGrupo />
        )}
        <div className="h-full hidden flex-row w-full gap-5 justify-center overflow-y-auto lg:flex">
          <div className="h-[500px] flex items-center justify-center">
            <div className="w-80 h-80 flex justify-center">
              {file?.image_url && (
                <PublicFile file={file} onClick={() => {}} fullWidth={true} />
              )}
            </div>
          </div>
          <div className="pb-5">
            <div className="max-w-[700px] h-[540px] overflow-y-auto rounded-md border border-gray-200 bg-white">
              <Table className="w-full">
                <TableHeader>
                  <TableRow>
                    <TableHead></TableHead>
                    <TableHead>Productos</TableHead>
                    <TableHead>Precio</TableHead>
                    <TableHead align="center" className="text-center">
                      Cantidad
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedProducts.map((item) => (
                    <SelectFileTableRow
                      item={item}
                      key={item.id}
                      disabled={bloqueadoEnGrupo(item)}
                      onPlus={() => {
                        if (bloqueadoEnGrupo(item)) {
                          toast.error(avisoBloqueo);
                          return;
                        }
                        handlePlus(item.id);
                      }}
                      onMinus={() => {
                        if (bloqueadoEnGrupo(item)) {
                          toast.error(avisoBloqueo);
                          return;
                        }
                        handleMinus(item.id);
                      }}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="sticky bottom-0 z-10 bg-white border-x border-b border-gray-200 rounded-b-md">
              <Table className="w-full">
                <TableFooter>
                  <TableRow className="bg-gray-100">
                    <TableCell colSpan={3} className="font-bold text-lg px-5">
                      Total
                    </TableCell>
                    <TableCell align="right" className="">
                      <Badge className="min-w-28 justify-start text-lg bg-black">
                        ${" "}
                        {data
                          .map((item) => item.price * item.quantity)
                          .reduce((acc, curr) => acc + curr, 0)
                          .toLocaleString("es-ES", {
                            minimumFractionDigits: 0,
                          })}
                      </Badge>
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
            <div className="flex justify-evenly mt-10">
              <Button className="w-40" onClick={addHandler}>
                Agregar
              </Button>
              <Button className="w-40" onClick={onClose} variant="outline">
                Cerrar
              </Button>
            </div>
          </div>
        </div>
        <div className="flex flex-col lg:hidden w-full justify-center items-center">
          <div className="w-40 h-40 flex justify-center">
            {file?.image_url && (
              <AspectRatio ratio={1 / 1} className="w-full rounded-xl">
                <Image
                  src={file?.image_url}
                  alt={file?.title}
                  layout="fill"
                  objectFit="contain"
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                />
              </AspectRatio>
            )}
          </div>
          <div className="pb-5">
            <div className="max-w-[450px] h-[260px] overflow-y-auto rounded-md border border-gray-200 bg-white">
              <Table className="w-full text-xs">
                <TableHeader>
                  <TableRow>
                    <TableHead></TableHead>
                    <TableHead>Productos</TableHead>
                    <TableHead>Precio</TableHead>
                    <TableHead align="center" className="text-center">
                      Cantidad
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.map((item) => (
                    <SelectFileTableRow
                      item={item}
                      key={item.id}
                      disabled={bloqueadoEnGrupo(item)}
                      onPlus={() => {
                        if (bloqueadoEnGrupo(item)) {
                          toast.error(avisoBloqueo);
                          return;
                        }
                        handlePlus(item.id);
                      }}
                      onMinus={() => {
                        if (bloqueadoEnGrupo(item)) {
                          toast.error(avisoBloqueo);
                          return;
                        }
                        handleMinus(item.id);
                      }}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="sticky bottom-0 z-10 bg-white border-x border-b border-gray-200 rounded-b-md">
              <Table className="w-full text-xs">
                <TableFooter>
                  <TableRow className="">
                    <TableCell colSpan={3} className="font-bold text-xs px-5">
                      Total
                    </TableCell>
                    <TableCell align="right" className="">
                      <Badge
                        className="min-w-28 justify-start text-xs"
                        variant="outline"
                      >
                        ${" "}
                        {data
                          .map((item) => item.price * item.quantity)
                          .reduce((acc, curr) => acc + curr, 0)
                          .toLocaleString("es-ES", {
                            minimumFractionDigits: 0,
                          })}
                      </Badge>
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
            <div className="flex justify-evenly mt-5">
              <Button className="w-32 text-xs" onClick={addHandler}>
                Agregar
              </Button>
              <Button
                className="w-32 text-xs"
                onClick={onClose}
                variant="outline"
              >
                Cerrar
              </Button>
            </div>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export default SelectFileModal;
