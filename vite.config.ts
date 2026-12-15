import { defineConfig, loadEnv, type Connect } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

// Match the directory URL used by the static registration entry.
const registrationUrl: Connect.NextHandleFunction = (request, response, next) => {
  const url = new URL(request.originalUrl || "/", "http://localhost");
  if (url.pathname !== "/registration") return next();
  response.writeHead(308, { Location: "/registration/" + url.search });
  response.end();
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "VITE_");
  const origin = mode === "production" ? "https://www.balochistanyes.site" : undefined;
  if (mode === "production" && (
    (env.VITE_PROD_SUPABASE_URL && env.VITE_PROD_SUPABASE_URL !== "https://rhmekfoitvdvsceffano.supabase.co") ||
    (env.VITE_PROD_SUPABASE_PUBLISHABLE_KEY && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.VITE_PROD_SUPABASE_PUBLISHABLE_KEY))
  )) throw new Error("Invalid production project URL or publishable key.");

  return {
    envPrefix: mode === "production" ? ["VITE_PROD_", "VITE_SITE_URL"] : "VITE_",
    plugins: [
      react(),
      tailwind(),
      {
        name: "registration-directory-url",
        configureServer(server) { server.middlewares.use(registrationUrl); },
        configurePreviewServer(server) { server.middlewares.use(registrationUrl); },
      },
      {
        name: "public-site-origin",
        transformIndexHtml(html, ctx) {
          if (origin && ["/index.html", "/registration/index.html"].includes(ctx.path)) {
            const href = origin + ctx.path.replace("index.html", "");
            html = html.replace("</head>", `<link rel="canonical" href="${href}" />\n    <meta property="og:url" content="${href}" />\n  </head>`);
          }
          return origin
            ? html.replaceAll(
                'content="/brand/share.png"',
                `content="${new URL("/brand/share.png", origin).href}"`,
              )
            : html;
        },
      },
    ],
    server: { port: 5174, strictPort: true },
    build: {
      rollupOptions: {
        input: {
          home: "index.html", registration: "registration/index.html",
          login: "login/index.html", callback: "auth/callback/index.html",
          portal: "portal/index.html", admin: "admin/index.html",
          trademania: "trademania/index.html",
          tradingDesk: "admin/trademania/index.html",
          tradingScreen: "trademania/live/index.html",
        },
      },
    },
  };
});
