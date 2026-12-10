"use client";

import { useEffect, useRef } from "react";

// Put the returned ref on the error message. Whenever a new error appears,
// the page scrolls smoothly so the message is in view.
export default function useScrollToError(error) {
  const ref = useRef(null);

  useEffect(() => {
    if (!error) return;
    // wait a frame so the message is in the page before scrolling to it
    const id = requestAnimationFrame(() => {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
    return () => cancelAnimationFrame(id);
  }, [error]);

  return ref;
}