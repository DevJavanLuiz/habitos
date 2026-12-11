import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true, // permite abrir pelo celular na mesma rede
    proxy: { "/api": "http://localhost:3100" },
  },
});
