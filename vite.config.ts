import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig(() => {
  const isSingle = process.env.SINGLEFILE === "1";
  return {
    base: "./",
    plugins: isSingle ? [react(), viteSingleFile()] : [react()],
    build: {
      emptyOutDir: true,
    },
  };
});
