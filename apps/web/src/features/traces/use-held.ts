import { type FocusEvent, useState } from "react";

export type Held = {
  isHeld: boolean;
  /** 一覧の要素に渡す */
  handlers: {
    onPointerEnter: () => void;
    onPointerLeave: () => void;
    onFocus: () => void;
    onBlur: (event: FocusEvent<HTMLElement>) => void;
  };
};

/** 押そうとした行が入れ替わらないよう、一覧にポインターかフォーカスがあるあいだを知らせる */
export function useHeld(): Held {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  return {
    isHeld: hovered || focused,
    handlers: {
      onPointerEnter: setHovered.bind(undefined, true),
      onPointerLeave: setHovered.bind(undefined, false),
      onFocus: setFocused.bind(undefined, true),
      onBlur(event) {
        // 行から行への移動でも発火する
        setFocused(event.currentTarget.contains(event.relatedTarget));
      },
    },
  };
}
