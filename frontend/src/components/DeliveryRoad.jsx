import React, { useEffect, useRef, useState } from "react";

// Decorative strip above the footer: a pink Kamistor delivery van driving along the road.
// Van artwork: "Delivery Van" by Maxim on LottieFiles (Lottie Simple License), recoloured in Kamistor pink.
// The animation and its player are only downloaded when the strip scrolls into view.
export default function DeliveryRoad() {
  const stripRef = useRef(null);
  const vanRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const reduceMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
        io.disconnect();
      }
    }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !vanRef.current) return;
    let anim;
    let cancelled = false;
    Promise.all([
      import("lottie-web/build/player/lottie_light"),
      import("@/assets/kamistor-van.json")
    ]).then(([lottie, data]) => {
      if (cancelled) return;
      anim = lottie.default.loadAnimation({
        container: vanRef.current,
        renderer: "svg",
        loop: true,
        autoplay: !reduceMotion,
        animationData: data.default
      });
    });
    return () => {
      cancelled = true;
      anim?.destroy();
    };
  }, [visible, reduceMotion]);

  return (
    <div ref={stripRef} aria-hidden="true" className="relative h-28 overflow-hidden bg-gradient-to-b from-rose-50 to-blush">
      {/* road */}
      <div className="absolute inset-x-0 bottom-0 h-5 border-t border-rose-200 bg-rose-100">
        <div className="absolute inset-x-0 top-1/2 h-0 -translate-y-1/2 border-t-2 border-dashed border-white/90" />
      </div>
      {/* van: drives across; parks in the middle when reduced motion is preferred */}
      <div className={`absolute bottom-[6px] ${reduceMotion ? 'left-1/2 -translate-x-1/2' : 'left-0 animate-drive'}`}>
        <div className="relative h-[84px] w-[240px]">
          <div ref={vanRef} className="absolute inset-0" />
          {/* Kamistor branding on the side of the van */}
          <img src="/images/kamistor-wordmark-light.png" alt="" className="pointer-events-none absolute left-[96px] top-[33px] w-[66px]" />
        </div>
      </div>
    </div>
  );
}
