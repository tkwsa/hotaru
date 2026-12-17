/**
 * ウィンドウを別解像度のモニターへ移したときやブラウザのズームで、devicePixelRatio の変化を知らせる。
 * matchMedia は今の解像度に対する問い合わせなので、変わるたびに新しい解像度で張り直す。
 * @returns 監視をやめる関数
 */
export function watchResolution(onChange: (resolution: number) => void): () => void {
  let stop = function noop(): void {};
  function watch(): void {
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    function handleChange(): void {
      onChange(window.devicePixelRatio);
      watch();
    }
    query.addEventListener("change", handleChange, { once: true });
    stop = function unwatch(): void {
      query.removeEventListener("change", handleChange);
    };
  }
  watch();
  return function stopWatching(): void {
    stop();
  };
}
