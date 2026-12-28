import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [tailwind()],
  server: {
    proxy: Object.fromEntries(
      ["/ready", "/health", "/auth", "/incidents"].map((path) => [
        path,
        "http://127.0.0.1:4000",
      ]),
    ),
  },
});
