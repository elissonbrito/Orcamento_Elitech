import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" permite publicar em GitHub Pages ou qualquer hospedagem estática.
export default defineConfig({ base: "./", plugins: [react()] });
