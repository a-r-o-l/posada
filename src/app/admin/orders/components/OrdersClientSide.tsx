"use client";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { addMonths, format } from "date-fns";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { es } from "date-fns/locale";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import CustomAlertDialog from "@/components/CustomAlertDialog";
import { useSales } from "@/supabase/hooks/client/useSales";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { priceParserToString } from "@/lib/utilsFunctions";
import { Input } from "@/components/ui/input";
import {
  CircleX,
  Ellipsis,
  ExternalLink,
  FileCheck,
  Search,
  Trash2,
  School as School2,
  CalendarIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SaleFullDetails } from "@/supabase/models/sale";
import { School } from "@/supabase/models/school";
import PaymentBadge from "@/app/store/account/purchases/components/PaymentBadge";
import { exportarPedidos } from "./exportarPedidos";
import { revisarPendientesEnMP } from "@/server/revisarPagosAction";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { DateRange } from "react-day-picker";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
// import { updateSale } from "@/supabase/hooks/server/sales";

function OrdersClientSide({ schools = [] }: { schools?: School[] | [] }) {
  const { updateSale, deleteSale } = useSales();
  const router = useRouter();
  const [selectedSale, setSelectedSale] = useState<SaleFullDetails | null>(
    null,
  );
  const [updateLoading, setUpdateLoading] = useState(false);
  const [openDeleteDialog, setOpenDeleteDialog] = useState(false);
  const [searchParams, setSearchParams] = useState("");
  const [order, setOrder] = useState("");
  const [openEditOrderModal, setOpenEditOrderModal] = useState(false);
  const [selectedSchools, setSelectedSchools] = useState<string[]>([]);
  const [date, setDate] = useState<DateRange | undefined>({
    from: addMonths(new Date(), -1),
    to: new Date(),
  });
  const [state, setState] = useState("all");
  const [exportando, setExportando] = useState(false);
  const [revisando, setRevisando] = useState(false);
  const { fetchSalesByDate, sales } = useSales();
  const fetchSalesByDateRef = useRef(fetchSalesByDate);

  // Mostrar todos los colegios disponibles
  const allSchools = useMemo(() => {
    return schools || [];
  }, [schools]);

  // Inicializar con todos los colegios seleccionados
  useEffect(() => {
    if (allSchools.length > 0) {
      setSelectedSchools((prev) => {
        if (prev.length === 0) {
          return allSchools.map((school) => school.id);
        }
        return prev;
      });
    }
  }, [allSchools]);

  useEffect(() => {
    fetchSalesByDateRef.current = fetchSalesByDate;
  }, [fetchSalesByDate]);

  useEffect(() => {
    if (state && date) {
      fetchSalesByDateRef.current(
        date?.from?.toISOString().split("T")[0] || "",
        date?.to?.toISOString().split("T")[0] || "",
        state,
      );
    }
  }, [date, state]);

  const filteredSales = useMemo(() => {
    if (!sales || !sales.length) return [];
    let filtered = sales;

    if (order) {
      filtered = filtered.filter((sale) => sale.order.includes(order));
    }

    // Filtro por email
    if (searchParams) {
      filtered = filtered.filter((sale) => {
        const email = sale?.profile?.email?.toLowerCase();
        return email && email.includes(searchParams.toLowerCase());
      });
    }
    // Filtro por colegios seleccionados
    // 1) Sin colegios seleccionados => no mostrar resultados
    // 2) Todos seleccionados => no aplicar filtro por colegio
    // 3) Seleccion parcial => filtrar por interseccion profile.schools / selectedSchools
    if (allSchools.length > 0) {
      if (selectedSchools.length === 0) {
        return [];
      }

      const areAllSchoolsSelected =
        selectedSchools.length === allSchools.length;

      if (!areAllSchoolsSelected) {
        filtered = filtered.filter((sale) => {
          const profileSchools = sale?.profile?.schools || [];
          return profileSchools.some((schoolId) =>
            selectedSchools.includes(schoolId),
          );
        });
      }
    }
    return filtered;
  }, [searchParams, sales, selectedSchools, order, allSchools.length]);

  const salesQuantity = useMemo(() => {
    if (!filteredSales || !filteredSales.length)
      return { totalSales: 0, newSales: 0 };
    const totalSales = filteredSales?.length;
    const newSales = filteredSales?.filter((sale) => !sale.is_new_sale).length;
    return { totalSales, newSales };
  }, [filteredSales]);

  const salesTotal = useMemo(() => {
    if (!filteredSales || !filteredSales.length) return 0;
    const total = filteredSales?.reduce((acc, sale) => {
      if (sale.total) {
        return acc + sale.total;
      }
      return acc;
    }, 0);
    return total;
  }, [filteredSales]);

  // Funciones para seleccionar/deseleccionar colegios
  const toggleSchoolSelection = (schoolId: string) => {
    setSelectedSchools((prev) => {
      if (prev.includes(schoolId)) {
        return prev.filter((id) => id !== schoolId);
      } else {
        return [...prev, schoolId];
      }
    });
  };

  const selectAllSchools = () => {
    setSelectedSchools(allSchools.map((school) => school.id));
  };

  const deselectAllSchools = () => {
    setSelectedSchools([]);
  };

  return (
    <Card>
      <div className="w-full flex justify-end">
        <Badge variant="outline" className="ml-2">
          {salesQuantity.newSales} / {salesQuantity.totalSales}
        </Badge>
      </div>
      <CardHeader>
        <div className="flex items-center w-full">
          <div className="flex items-center gap-5">
            <CardTitle className="hidden"></CardTitle>
            <CardDescription className="hidden"></CardDescription>
          </div>
          <div className="flex flex-1 justify-around">
            <div className="flex flex-col space-y-2 justify-center items-center w-60">
              <Label>Filtrar por numero de orden</Label>
              <Input
                type="number"
                placeholder="Numero de orden"
                value={order}
                onChange={(e) => {
                  setOrder(e.target.value);
                }}
              />
            </div>
            <div className="flex flex-col space-y-2 justify-center items-center w-60">
              <Label>Desde</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant={"outline"}
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !date?.from && "text-muted-foreground",
                    )}
                  >
                    <CalendarIcon />
                    {date?.from ? (
                      format(date.from, "LLL dd, y", { locale: es })
                    ) : (
                      <span>Selecciona fecha</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date?.from}
                    onSelect={(day) =>
                      setDate((prev) => ({ from: day, to: prev?.to }))
                    }
                    locale={es}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="flex flex-col space-y-2 justify-center items-center w-60">
              <Label>Hasta</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant={"outline"}
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !date?.to && "text-muted-foreground",
                    )}
                  >
                    <CalendarIcon />
                    {date?.to ? (
                      format(date.to, "LLL dd, y", { locale: es })
                    ) : (
                      <span>Selecciona fecha</span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={date?.to}
                    onSelect={(day) =>
                      setDate((prev) => ({ from: prev?.from, to: day }))
                    }
                    locale={es}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="flex flex-col space-y-2 justify-center items-center w-60">
              <Label>Filtrar por estado de pago</Label>
              <Select value={state} onValueChange={(e) => setState(e)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Seleccionar estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    <SelectItem value="all">Todos</SelectItem>
                    <SelectItem value="approved">Pagado</SelectItem>
                    <SelectItem value="pending">Pendiente</SelectItem>
                    <SelectItem value="failed">Fallado</SelectItem>
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col space-y-2 justify-end items-center w-60">
              <Label>Planilla</Label>
              <Button
                variant="outline"
                className="w-full"
                disabled={exportando || !filteredSales.length}
                onClick={async () => {
                  setExportando(true);
                  try {
                    const n = await exportarPedidos(filteredSales);
                    toast.success(`Excel descargado con ${n} pedidos`);
                  } catch {
                    toast.error("No se pudo armar el Excel");
                  } finally {
                    setExportando(false);
                  }
                }}
              >
                {exportando ? "Armando Excel..." : "Exportar a Excel"}
              </Button>
            </div>
            <div className="flex flex-col space-y-2 justify-end items-center w-60">
              <Label>Mercado Pago</Label>
              <Button
                variant="outline"
                className="w-full"
                disabled={revisando}
                onClick={async () => {
                  setRevisando(true);
                  try {
                    const r = await revisarPendientesEnMP();
                    if (r.success) {
                      toast.success(r.message, { duration: 10000 });
                      if (r.pagadas) {
                        fetchSalesByDateRef.current(
                          date?.from?.toISOString().split("T")[0] || "",
                          date?.to?.toISOString().split("T")[0] || "",
                          state,
                        );
                      }
                    } else {
                      toast.error(r.message);
                    }
                  } finally {
                    setRevisando(false);
                  }
                }}
              >
                {revisando ? "Revisando..." : "Revisar pendientes en MP"}
              </Button>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-5 mt-2">
          <div className="relative w-60">
            <Search className="absolute top-1/2 left-2 transform -translate-y-1/2 text-gray-500" />
            {!!searchParams && (
              <CircleX
                className="absolute top-1/2 right-2 transform -translate-y-1/2 cursor-pointer text-red-500"
                onClick={() => {
                  setSearchParams("");
                }}
              />
            )}
            <Input
              placeholder="Buscar por email"
              className="w-60 pl-10"
              value={searchParams}
              autoComplete="off"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setSearchParams("");
                }
              }}
              onChange={(e) => {
                setSearchParams(e.target.value.toLowerCase());
              }}
            />
          </div>

          <div className="flex">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="h-9 w-9 p-0">
                  <School2 className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end">
                <DropdownMenuLabel>Filtrar colegios</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="flex items-center gap-2 px-2 py-1">
                  <Checkbox
                    checked={
                      selectedSchools.length === allSchools.length &&
                      allSchools.length > 0
                    }
                    onCheckedChange={(checked) => {
                      if (checked) {
                        selectAllSchools();
                      } else {
                        deselectAllSchools();
                      }
                    }}
                    className="cursor-pointer"
                  />
                  <span
                    className="flex-1 cursor-pointer"
                    onClick={() => {
                      if (
                        selectedSchools.length === allSchools.length &&
                        allSchools.length > 0
                      ) {
                        deselectAllSchools();
                      } else {
                        selectAllSchools();
                      }
                    }}
                  >
                    Seleccionar todos
                  </span>
                </div>
                <DropdownMenuSeparator />
                {allSchools.map((school) => (
                  <div
                    key={school.id}
                    className="flex items-center gap-2 px-2 py-1"
                  >
                    <Checkbox
                      checked={selectedSchools.includes(school.id)}
                      onCheckedChange={() => toggleSchoolSelection(school.id)}
                      className="cursor-pointer"
                    />
                    <span
                      className="flex-1 cursor-pointer"
                      onClick={() => toggleSchoolSelection(school.id)}
                    >
                      {school.name}
                    </span>
                  </div>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <Table className="mt-8">
          <TableHeader>
            <TableRow>
              <TableHead>Orden</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead>Fecha</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead>Total</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead align="right" className="text-end"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!!filteredSales.length ? (
              filteredSales.map((sale) => (
                <TableRow
                  key={sale.id}
                  className={`${
                    sale.is_new_sale ? "opacity-30" : ""
                  } cursor-pointer ${
                    selectedSale?.id === sale.id ? "bg-gray-200" : ""
                  }`}
                  onClick={() => {
                    setSelectedSale(sale);
                  }}
                >
                  <TableCell>{sale.order}</TableCell>
                  <TableCell>
                    {sale.payment_type_id === "account_money"
                      ? "Efectivo"
                      : sale.payment_type_id === "transfer"
                        ? "Transferencia"
                        : "Tarjeta"}
                  </TableCell>
                  <TableCell>
                    {format(sale.created_at!, "dd / MM / yyyy", {
                      locale: es,
                    })}
                  </TableCell>
                  <TableCell>{sale?.profile?.email}</TableCell>
                  <TableCell>${sale?.total?.toFixed(2)}</TableCell>
                  <TableCell>
                    <PaymentBadge
                      state={sale?.status || ""}
                      paymentTypeId={sale?.payment_type_id || ""}
                      transferProofUrl={sale?.transfer_proof_url || ""}
                    />
                  </TableCell>
                  <TableCell align="right" className="text-end">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="rounded-full"
                        >
                          <Ellipsis className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="w-40">
                        <DropdownMenuLabel>
                          Orden {sale.order}
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuGroup>
                          <DropdownMenuItem
                            className="flex items-center gap-2"
                            onClick={() => {
                              setSelectedSale(sale);
                              router.push(`/admin/orders/${sale.id}`);
                            }}
                          >
                            <ExternalLink />
                            <span>Ver detalles</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="flex items-center gap-2"
                            disabled={sale.status === "approved"}
                            onClick={() => {
                              setSelectedSale(sale);
                              setOpenEditOrderModal(true);
                            }}
                          >
                            <FileCheck />
                            <span>Cambiar estado de pago</span>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            className="text-red-500"
                            onClick={async () => {
                              setSelectedSale(sale);
                              setOpenDeleteDialog(true);
                            }}
                          >
                            <Trash2 />
                            <span>Eliminar orden</span>
                          </DropdownMenuItem>
                        </DropdownMenuGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={6}
                  align="center"
                  className="h-60 text-muted-foreground"
                >
                  No hay pedidos
                </TableCell>
              </TableRow>
            )}
          </TableBody>
          <TableFooter>
            <TableRow className="">
              <TableCell colSpan={7} align="left" className="text-xl font-bold">
                Total
              </TableCell>
              <TableCell colSpan={1} className="" align="right">
                <Badge className="text-xl">
                  $ {priceParserToString(salesTotal)}
                </Badge>
              </TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </CardContent>
      <CustomAlertDialog
        open={openDeleteDialog}
        onClose={() => setOpenDeleteDialog(false)}
        title="Eliminar orden"
        description="Estas seguro de eliminar esta orden? Esta accion no se puede deshacer."
        onAccept={async () => {
          if (!selectedSale) return;
          const res = await deleteSale(selectedSale.id);
          if (res.success) {
            toast.success("Venta eliminada");
            setOpenDeleteDialog(false);
            setSelectedSale(null);
            router.refresh();
          } else {
            toast.error("Error al eliminar la venta");
          }
        }}
      />
      <CustomAlertDialog
        open={openEditOrderModal}
        onClose={() => {
          setOpenEditOrderModal(false);
          setSelectedSale(null);
        }}
        title="Actualizar orden"
        description="Estas seguro de actualizar el estado de pago de este pedido?"
        onAccept={async () => {
          if (!selectedSale) return;
          setUpdateLoading(true);
          const res = await updateSale(selectedSale.id, { status: "approved" });
          if (res.success) {
            toast.success("Venta actualizada");
            setOpenEditOrderModal(false);
            setSelectedSale(null);
            setUpdateLoading(false);
          } else {
            toast.error("Error al actualizar la venta");
            setUpdateLoading(false);
          }
        }}
        loading={updateLoading}
      />
    </Card>
  );
}

export default OrdersClientSide;
