import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

// `npm run dev` runs the React site AND the Worker (with a local database)
// together, exactly as they will run on Cloudflare.
export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
});
