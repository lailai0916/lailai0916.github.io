import { useCallback, useEffect, useRef, type PointerEvent } from 'react';

interface DragHandlers<T extends Element> {
  start: (event: PointerEvent<T>) => void;
  move: (event: PointerEvent<T>) => void;
  end?: () => void;
  cancel?: () => void;
}

export function usePointerDrag<T extends Element>(
  { start, move, end, cancel }: DragHandlers<T>,
  enabled = true
) {
  const active = useRef<{ target: T; id: number } | null>(null);

  const release = useCallback(() => {
    const pointer = active.current;
    if (!pointer) return false;
    active.current = null;
    if (pointer.target.hasPointerCapture(pointer.id))
      pointer.target.releasePointerCapture(pointer.id);
    return true;
  }, []);

  const abort = useCallback(() => {
    if (release()) cancel?.();
  }, [release, cancel]);

  useEffect(() => {
    if (!enabled) {
      abort();
      return;
    }
    const onVisibility = () => {
      if (document.hidden) abort();
    };
    window.addEventListener('blur', abort);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', abort);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, abort]);

  function onPointerDown(event: PointerEvent<T>) {
    if (!enabled || !event.isPrimary || event.button !== 0 || active.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    active.current = { target: event.currentTarget, id: event.pointerId };
    start(event);
  }
  function onPointerMove(event: PointerEvent<T>) {
    if (!enabled || active.current?.id !== event.pointerId) return;
    if (!(event.buttons & 1)) return abort();
    move(event);
  }
  function onPointerUp(event: PointerEvent<T>) {
    if (active.current?.id === event.pointerId && release()) end?.();
  }
  function onPointerCancel(event: PointerEvent<T>) {
    if (active.current?.id === event.pointerId) abort();
  }

  return {
    abort,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onLostPointerCapture: onPointerCancel,
    },
  };
}
