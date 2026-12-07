import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Хөгжүүлэлтийн үед /api хүсэлтийг backend (3000) руу дамжуулна
export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 800 },
  server: { port: 5173, proxy: { "/api": process.env.API_PROXY ?? "http://localhost:3000" } },
});
