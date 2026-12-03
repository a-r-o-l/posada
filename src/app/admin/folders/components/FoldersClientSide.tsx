"use client";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import React, { Suspense, useState } from "react";
import SchoolsSelect from "./SchoolsSelect";
import CreateFolderModal from "./CreateFolderModal";
import { nameParser } from "@/lib/utilsFunctions";
import CustomAlertDialog from "@/components/CustomAlertDialog";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import LevelSelect from "./LevelSelect";
import YearSelect from "./YearSelect";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import FolderDropDownMenu from "./FolderDropDownMenu";
import { useRouter } from "next/navigation";
import { Lock, LockOpen } from "lucide-react";
import { School } from "@/supabase/models/school";
import { Folder } from "@/supabase/models/folder";
import { Grade } from "@/supabase/models/grade";
import { useFolders } from "@/supabase/hooks/client/useFolders";
import { Input } from "@/components/ui/input";
import { fechaCorta, ventaCerrada } from "@/lib/ventas";

function FoldersClientSide({
  schools,
  selectedSchool,
  folders,
  grades,
}: {
  schools: School[];
  selectedSchool?: string;
  folders: Folder[] | [];
  grades: Grade[];
}) {
  const { deleteFolder, updateFolder } = useFolders();
  const router = useRouter();
  const [fechaCierre, setFechaCierre] = useState("");
  const [guardandoCierre, setGuardandoCierre] = useState(false);

  // Fecha de cierre de ventas (null = sin cierre) para una o varias carpetas
  const ponerCierre = async (lista: Folder[], fecha: string | null) => {
    setGuardandoCierre(true);
    let errores = 0;
    for (const f of lista) {
      const r = await updateFolder(f.id, { ventas_hasta: fecha });
      if (!r.success) errores++;
    }
    setGuardandoCierre(false);
    if (errores) {
      toast.error(`No se pudo guardar en ${errores} carpeta(s)`);
    } else {
      toast.success(
        fecha
          ? `Venta hasta el ${fechaCorta(fecha)} en ${lista.length} carpeta(s)`
          : `Sin fecha de cierre en ${lista.length} carpeta(s)`,
      );
    }
    router.refresh();
  };
  const [openFolderModal, setOpenFolderModal] = useState(false);
  const [openAlert, setOpenAlert] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<Folder | null>(null);

  const onDeleteFolder = (folder: Folder) => {
    setSelectedFolder(folder);
    setOpenAlert(true);
  };

  const onEditFolder = (folder: Folder) => {
    setSelectedFolder(folder);
    setOpenFolderModal(true);
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <div className="flex items-center justify-between w-full">
          <CardTitle>Carpetas</CardTitle>
          <Button
            disabled={!selectedSchool}
            onClick={() => setOpenFolderModal(true)}
          >
            Crear carpeta
          </Button>
        </div>
        <CardDescription>Ver y administrar carpetas</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-5 justify-evenly">
          <div className="w-60 space-y-3">
            <Label>Colegio</Label>
            <Suspense
              fallback={
                <div className="flex justify-center items-center h-screen">
                  <div className="animate-spin rounded-full h-32 w-32 border-t-2 border-b-2 border-[#139FDC]"></div>
                </div>
              }
            >
              <SchoolsSelect url="/admin/folders" schools={schools} />
            </Suspense>
          </div>
          <div className="w-60 space-y-3">
            <Label>Nivel</Label>
            <Suspense
              fallback={
                <div className="flex justify-center items-center h-screen">
                  <div className="animate-spin rounded-full h-32 w-32 border-t-2 border-b-2 border-[#139FDC]"></div>
                </div>
              }
            >
              <LevelSelect url="/admin/folders" />
            </Suspense>
          </div>
          <div className="w-60 space-y-3">
            <Label>Año</Label>
            <Suspense
              fallback={
                <div className="flex justify-center items-center h-screen">
                  <div className="animate-spin rounded-full h-32 w-32 border-t-2 border-b-2 border-[#139FDC]"></div>
                </div>
              }
            >
              <YearSelect url="/admin/folders" />
            </Suspense>
          </div>
        </div>
        {!!folders?.length && (
          <div className="mt-8 flex flex-wrap items-end gap-3 rounded-md border border-amber-300 bg-amber-50 p-4">
            <div className="space-y-1">
              <Label>Cerrar la venta de estas {folders.length} carpetas el</Label>
              <Input
                type="date"
                className="w-48 bg-white"
                value={fechaCierre}
                onChange={(e) => setFechaCierre(e.target.value)}
              />
            </div>
            <Button
              disabled={!fechaCierre || guardandoCierre}
              onClick={() => ponerCierre(folders, fechaCierre)}
            >
              Poner fecha a todas
            </Button>
            <Button
              variant="outline"
              disabled={guardandoCierre}
              onClick={() => ponerCierre(folders, null)}
            >
              Quitar fecha a todas
            </Button>
            <p className="w-full text-xs text-amber-900">
              Se puede comprar hasta ese día inclusive. Después las familias
              ven las fotos pero no las pueden comprar. Para una sola carpeta,
              cambiá la fecha en su fila.
            </p>
          </div>
        )}
        <div className="flex flex-row flex-wrap gap-5 w-full py-6 mt-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Titulo</TableHead>
                <TableHead>Nivel</TableHead>
                <TableHead>Año</TableHead>
                <TableHead>Privada</TableHead>
                <TableHead>Venta hasta</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="text-xl">
              {!!folders?.length ? (
                folders?.map((folder) => (
                  <TableRow
                    key={folder.id}
                    className="hover:cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      router.push(`/admin/folders/${folder.id}`);
                    }}
                  >
                    <TableCell className="text-gray-900  text-base">
                      {nameParser(folder.title)}
                    </TableCell>
                    <TableCell className="text-gray-700 text-base">
                      {folder.level}
                    </TableCell>
                    <TableCell className="text-gray-700 text-base">
                      {folder.year || new Date().getFullYear().toString()}
                    </TableCell>
                    <TableCell>
                      {folder.is_private ? (
                        <Lock className="text-red-500" />
                      ) : (
                        <LockOpen className="text-green-500" />
                      )}
                    </TableCell>
                    <TableCell
                      onClick={(e) => e.stopPropagation()}
                      className="text-base"
                    >
                      <div className="flex items-center gap-2">
                        <Input
                          key={`${folder.id}-${folder.ventas_hasta ?? ""}`}
                          type="date"
                          className="w-40"
                          defaultValue={folder.ventas_hasta?.slice(0, 10) || ""}
                          onBlur={(e) => {
                            // Fecha a medio escribir: no se guarda nada
                            if (e.target.validity.badInput) return;
                            const nueva = e.target.value || null;
                            if (nueva !== (folder.ventas_hasta?.slice(0, 10) || null)) {
                              ponerCierre([folder], nueva);
                            }
                          }}
                        />
                        {ventaCerrada(folder.ventas_hasta) && (
                          <span className="text-xs font-semibold text-red-600">
                            CERRADA
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-gray-700" align="right">
                      <FolderDropDownMenu
                        onClick={() => {}}
                        title={folder.title}
                        onEditClick={() => onEditFolder(folder)}
                        onDeleteClick={() => onDeleteFolder(folder)}
                        onViewClick={() =>
                          router.push(`/admin/folders/${folder.id}`)
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={3}
                    className="text-muted-foreground text-sm text-center h-60"
                  >
                    No hay carpetas creadas
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        {/* <div className="flex flex-row flex-wrap gap-5 w-full py-10 mt-10">
          {!!folders?.length ? (
            folders?.map((folder) => (
              <FolderComponent
                key={folder.id}
                folder={folder}
                onDeleteFolder={onDeleteFolder}
                onEditFolder={onEditFolder}
              />
            ))
          ) : (
            <div className="flex justify-center items-center w-full h-full">
              <p className="text-muted-foreground text-sm">
                No hay carpetas creadas
              </p>
            </div>
          )}
        </div> */}
      </CardContent>
      <CreateFolderModal
        open={openFolderModal}
        onClose={() => {
          setOpenFolderModal(false);
          setSelectedFolder(null);
        }}
        schoolId={selectedSchool}
        grades={grades}
        folder={selectedFolder}
        modalTitle={selectedFolder ? "Editar carpeta" : "Crear carpeta"}
        btnTitle={selectedFolder ? "Guardar" : "Crear"}
        modalDescription={`Rellena los campos para ${
          selectedFolder ? "editar" : "crear"
        } una carpeta`}
      />
      <CustomAlertDialog
        title="Eliminar carpeta"
        description="¿Estás seguro de que deseas eliminar esta carpeta?"
        open={openAlert}
        loading={loading}
        onClose={() => {
          setSelectedFolder(null);
          setOpenAlert(false);
        }}
        onAccept={async () => {
          if (!selectedFolder) return;
          setLoading(true);
          const response = await deleteFolder(selectedFolder?.id);
          if (response.success) {
            toast.success(response.message);
            setSelectedFolder(null);
            setOpenAlert(false);
          } else {
            toast.error(response.message);
          }
          setLoading(false);
        }}
      />
    </Card>
  );
}

export default FoldersClientSide;
