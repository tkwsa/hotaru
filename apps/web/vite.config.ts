import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// `--mode server` のとき、ブラウザは同じオリジンの /ws と /api につなぐ。Go サーバー（既定 :8080）へ中継する
const serverProxy = {
  "/api": { target: "http://localhost:8080" },
  "/ws": { target: "ws://localhost:8080", ws: true },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy: serverProxy },
  preview: { proxy: serverProxy },
});
