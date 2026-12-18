import { useEffect, useState } from "react";

/** Returns true when the device has a fine pointer that supports hover (mouse/trackpad). */
export default function useHasHover(): boolean {
  const [hasHover, setHasHover] = useState(
    () => window.matchMedia("(hover: hover)").matches,
  );

  useEffect(() => {
    const mq = window.matchMedia("(hover: hover)");
    const handler = (e: MediaQueryListEvent) => setHasHover(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return hasHover;
}
