import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "/comedor/",
  plugins: [
    react(),
    {
      name: "comedor-base-trailing-slash",
      configureServer(server) {
        server.middlewares.use((request, response, next) => {
          const url = request.url ?? "";
          if (url.split("?", 1)[0] !== "/comedor") {
            next();
            return;
          }
          const query = url.includes("?") ? url.slice(url.indexOf("?")) : "";
          response.writeHead(308, { Location: `/comedor/${query}` });
          response.end();
        });
      }
    }
  ],
  server: {
    watch: { ignored: ["**/*.zip"] },
    proxy: {
      "/trpc": "http://localhost:4000",
      "/auth": "http://localhost:4000",
      "/api": "http://localhost:4000",
      "/comedor/trpc": {
        target: "http://localhost:4000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/comedor/, "")
      },
      "/comedor/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/comedor/, "")
      },
      "/comedor/auth": {
        target: "http://localhost:4000",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/comedor/, "")
      }
    }
  },
  build: {
    outDir: "dist",
    chunkSizeWarningLimit: 1000, // Vite reports uncompressed sizes; entry is 636/155 kB and lazy ExcelJS is 930/256 kB (gzip).
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { test: /node_modules\/(react|react-dom|scheduler)\//, name: "react" },
            { test: /node_modules\/(@tanstack|@trpc)\//, name: "api-client" },
            { test: /node_modules\/lucide-react\//, name: "icons" }
          ]
        }
      }
    }
  }
});
