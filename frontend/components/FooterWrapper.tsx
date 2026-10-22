"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import Footer from "./Footer";

// React tags DOM nodes it has hydrated with an internal "__reactFiber$" key.
const isHydrated = (el: HTMLElement) =>
  Object.keys(el).some((k) => k.startsWith("__reactFiber$"));

export default function FooterWrapper() {
  const pathname = usePathname();
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useEffect(() => {
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const startedAt = Date.now();

    const updateContainer = () => {
      const el = document.getElementById("scroll-container");

      // Appending into #scroll-container before the page has hydrated it causes a
      // hydration mismatch, so wait (up to 3s) until React owns that node.
      if (el && !isHydrated(el) && Date.now() - startedAt < 3000) {
        if (!retryTimer) {
          retryTimer = setTimeout(() => {
            retryTimer = null;
            updateContainer();
          }, 50);
        }
        return;
      }

      if (el) {
        let target = document.getElementById("footer-portal-target");

        if (!target) {
          target = document.createElement("div");
          target.id = "footer-portal-target";
          el.appendChild(target);
        } else if (target.parentElement !== el) {
          el.appendChild(target);
        } else if (el.lastElementChild !== target) {
          el.appendChild(target);
        }

        setContainer((prev) =>
          prev !== target ? target : prev
        );
      } else {
        setContainer(null);
      }
    };

    updateContainer();

    const observer = new MutationObserver(() => {
      updateContainer();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [pathname]);

  if (container) {
    return createPortal(<Footer />, container);
  }

  return <Footer />;
}