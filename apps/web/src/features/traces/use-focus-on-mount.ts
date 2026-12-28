import { useEffect, useRef } from "react";

/**
 * 表示されたときに要素へフォーカスを移す。押したボタンごと画面が切り替わると、フォーカスがページの先頭に
 * 戻ってしまうため、切り替わった先で受け取る。
 */
export function useFocusOnMount<T extends HTMLElement>(enabled = true): React.RefObject<T | null> {
  const ref = useRef<T>(null);
  const enabledOnMount = useRef(enabled);
  useEffect(function takeFocus() {
    if (enabledOnMount.current) {
      ref.current?.focus();
    }
  }, []);
  return ref;
}
