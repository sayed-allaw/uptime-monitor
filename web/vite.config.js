import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Only for `npm run dev` on your machine. In Docker, nginx does this job.
    proxy: { "/api": "http://localhost:3000" },
  },
});
