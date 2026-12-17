import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";
import { THEME_ID } from "./engine/theme.ts";
import { useLocale } from "./stores/locale.ts";
import "wanoiro/css";
import "./styles.css";

// CSS の色（wanoiro の CSS 変数）を描画と同じテーマにそろえる。index.html にも同じテーマを書いてあり、
// スクリプトが動く前の最初の描画で背景が白くならないようにしている
document.documentElement.dataset.wanoiroTheme = THEME_ID;
// 読み上げや翻訳が正しく働くよう、文書の言語を表示言語に合わせる（index.html の既定は en）
document.documentElement.lang = useLocale.getState().locale;
useLocale.subscribe(function followLocale({ locale }) {
  document.documentElement.lang = locale;
});

const root = document.getElementById("root");
if (root === null) {
  throw new Error("#root element is missing");
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
