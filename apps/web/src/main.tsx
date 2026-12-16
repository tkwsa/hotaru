import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";
import { THEME_ID } from "./engine/theme.ts";
import "wanoiro/css";
import "./styles.css";

// CSS の色（wanoiro の CSS 変数）を描画と同じテーマにそろえる。index.html にも同じテーマを書いてあり、
// スクリプトが動く前の最初の描画で背景が白くならないようにしている
document.documentElement.dataset.wanoiroTheme = THEME_ID;

const root = document.getElementById("root");
if (root === null) throw new Error("#root element is missing");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
