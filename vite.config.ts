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
  const origin = loadEnv(mode, ".", "VITE_").VITE_SITE_URL;
  return {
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
        transformIndexHtml(html) {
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
        },
      },
    },
  };
});
