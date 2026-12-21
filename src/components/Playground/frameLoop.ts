// Return true to keep playing. Input and animation share one pending frame.
export function createFrameLoop(draw: (elapsedSeconds: number) => boolean) {
  let pending: number | null = null;
  let previous: number | null = null;

  function request() {
    if (pending === null) pending = requestAnimationFrame(frame);
  }

  function frame(time: number) {
    pending = null;
    const elapsed = previous === null ? 0 : Math.max(0, time - previous) / 1000;
    if (draw(elapsed)) {
      previous = time;
      request();
    } else {
      previous = null;
    }
  }

  function cancel() {
    if (pending !== null) cancelAnimationFrame(pending);
    pending = null;
    previous = null;
  }

  return { request, cancel };
}
