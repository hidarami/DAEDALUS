import type { PointerEvent, MouseEvent } from "react";
import { useRef } from "react";

/** Press and hold (about half a second) to open a menu. Scrolling or moving cancels it. Right-click does the same on a computer. */
export function useLongPress(onLong: () => void, ms = 480) {
  const timer = useRef<number | undefined>(undefined), start = useRef<{ x: number; y: number } | null>(null), fired = useRef(false);
  const clear = () => { if (timer.current) window.clearTimeout(timer.current); timer.current = undefined; };
  return {
    onPointerDown: (e: PointerEvent) => { fired.current = false; start.current = { x: e.clientX, y: e.clientY }; clear(); timer.current = window.setTimeout(() => { fired.current = true; onLong(); }, ms); },
    onPointerMove: (e: PointerEvent) => { if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) clear(); },
    onPointerUp: clear, onPointerLeave: clear, onPointerCancel: clear,
    onContextMenu: (e: MouseEvent) => { e.preventDefault(); clear(); fired.current = true; onLong(); },
    onClickCapture: (e: MouseEvent) => { if (fired.current) { e.preventDefault(); e.stopPropagation(); fired.current = false; } }, // the tap that ends a long press must not also open the chat
  };
}
