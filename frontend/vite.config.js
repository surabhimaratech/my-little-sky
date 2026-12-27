import { defineConfig } from "vite";

export default defineConfig({
  base: "/view/",
  server: {
    proxy: { "/api": "http://127.0.0.1:5205" },
  },
});
