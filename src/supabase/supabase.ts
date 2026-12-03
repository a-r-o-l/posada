import { createBrowserClient } from "@supabase/ssr";

// Cliente público (pantallas). La llave maestra NO va acá: está en
// supabase/admin.ts, solo para el servidor.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey);
