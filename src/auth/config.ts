import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

import { accountsEnabled, project, publishableKey } from "../accountConfig";

export const client = accountsEnabled
  ? createClient<Database>(project, publishableKey, {
      auth: {
        flowType: "pkce",
        detectSessionInUrl: false,
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

export const destination = (value: string | null) =>
  value === "/admin/" ? "/admin/" : "/portal/";
export const callbackUrl = location.origin + "/auth/callback/";
