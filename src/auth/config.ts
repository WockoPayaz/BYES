import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const env = import.meta.env;
const localOrigin = ["127.0.0.1", "localhost", "[::1]"].includes(
  location.hostname,
);
const project = env.VITE_SUPABASE_URL || "";
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
const enabled =
  localOrigin &&
  env.VITE_DEV_AUTH === "true" &&
  (/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(project) ||
    /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(project)) &&
  key.startsWith("sb_publishable_");

export const client = enabled
  ? createClient<Database>(project, key, {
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
