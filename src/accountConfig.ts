const local =
  import.meta.env.DEV &&
  ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
const production =
  import.meta.env.PROD &&
  location.origin === "https://byes-website-25.vercel.app" &&
  import.meta.env.VITE_PROD_ACCOUNTS === "true" &&
  import.meta.env.VITE_PROD_SUPABASE_URL ===
    "https://rhmekfoitvdvsceffano.supabase.co";

export const project =
  (local
    ? import.meta.env.VITE_SUPABASE_URL
    : import.meta.env.VITE_PROD_SUPABASE_URL) || "";
export const publishableKey =
  (local
    ? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
    : import.meta.env.VITE_PROD_SUPABASE_PUBLISHABLE_KEY) || "";
const development =
  local &&
  import.meta.env.VITE_DEV_AUTH === "true" &&
  (/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(project) ||
    /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(project)) &&
  project !== "https://rhmekfoitvdvsceffano.supabase.co";
export const accountsEnabled =
  (production || development) &&
  /^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey);
