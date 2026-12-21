// LP の Cookie 同意バナー。Accept されたときだけ GA4 を読み込む。
// フッターの「Cookie settings」ボタン（[data-cookie-settings]、最初は hidden）から選び直せる
import { createConsentBanner } from "./banner-view.ts";
import { type CookieConsent, getCookieConsent, saveCookieConsent } from "./cookie-consent.ts";
import {
  isAnalyticsEnabled,
  loadGoogleAnalytics,
  stopGoogleAnalytics,
} from "./google-analytics.ts";

function setup(): void {
  const { banner, accept, decline } = createConsentBanner();
  document.body.append(banner);
  // 「Cookie settings」から開いたときの戻り先。閉じたらここへフォーカスを戻す
  let returnFocusTo: HTMLElement | null = null;

  function close(): void {
    banner.hidden = true;
    returnFocusTo?.focus();
    returnFocusTo = null;
  }

  // Cookie は tkwsa.dev の各サイトで共有なので、消すのは Decline が押されたときだけにする
  // （開くたびに消すと、tkwsa.dev 側で同意した計測まで切れる）
  function choose(consent: CookieConsent): void {
    saveCookieConsent(consent);
    if (consent === "granted") {
      loadGoogleAnalytics();
    } else {
      stopGoogleAnalytics();
    }
    close();
  }
  accept.addEventListener("click", function () {
    choose("granted");
  });
  decline.addEventListener("click", function () {
    choose("denied");
  });

  const initial = getCookieConsent();
  if (initial === null) {
    banner.hidden = false;
  } else if (initial === "granted") {
    loadGoogleAnalytics();
  }

  const opener = document.querySelector<HTMLButtonElement>("button[data-cookie-settings]");
  if (opener) {
    opener.hidden = false;
    opener.addEventListener("click", function () {
      returnFocusTo = opener;
      banner.hidden = false;
      banner.focus();
    });
  }

  // 開き直したバナーは、選択を変えずに Escape で閉じられる（保存済みの選択はそのまま）
  banner.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && returnFocusTo !== null) {
      close();
    }
  });
}

if (isAnalyticsEnabled()) {
  setup();
}
