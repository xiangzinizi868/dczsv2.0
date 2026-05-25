import { createClient } from "@supabase/supabase-js";
import { getRequiredEnv } from "@/lib/utils/env";

export const supabaseClient = createClient(
  getRequiredEnv("NEXT_PUBLIC_SUPABASE_URL"),
  getRequiredEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
);
