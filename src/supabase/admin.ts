// Cliente con la LLAVE MAESTRA de Supabase: SOLO para código de servidor
// (rutas /api, server actions, hooks/server). NUNCA importarlo desde una
// pantalla ("use client"): la llave terminaría en el navegador de cualquiera.
//
// La variable NO empieza con NEXT_PUBLIC_ a propósito: Next.js mete en la
// página todas las NEXT_PUBLIC_ que use el código del navegador. Hasta el
// 03/12/2026 la llave estaba como NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY y
// quedaba expuesta (por eso se cambió de nombre y se hizo una llave nueva).
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const llaveMaestra =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  // Transición: mientras Railway tenga solo el nombre viejo
  process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY ||
  "";

if (typeof window !== "undefined") {
  throw new Error("supabase/admin no se puede usar en el navegador");
}

export const supabaseAdmin = createClient(supabaseUrl, llaveMaestra || "falta-llave", {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

export const hayLlaveMaestra = () => !!llaveMaestra;
