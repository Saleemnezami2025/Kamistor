import React, { useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Hand } from "lucide-react";
import { GarmentArt } from "./Garments";

// A clothes rail: each category hangs on a hanger along a gold rod.
// Drag the rail with the mouse (or swipe on a phone) and the garments swing as they slide;
// brushing over a garment gives it a little push. Clicking one opens that category.
// The physics runs on refs in one animation loop, so dragging never re-renders React.

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function HangerRail({ items }) {
  const scroller = useRef(null);
  const swings = useRef([]);   // garment + hanger (pivots on the hook)
  const tags = useRef([]);     // swing tag under each garment (swings a bit more)
  const state = useRef({ angle: [], vel: [], tagAngle: [], tagVel: [], lastLeft: 0, lastV: 0, drag: null, inertia: 0, moved: false });

  // ---------- swing physics ----------
  useEffect(() => {
    if (reduceMotion()) return undefined;
    const s = state.current;
    let raf = 0;
    let visible = true;
    const tick = () => {
      const el = scroller.current;
      if (el) {
        // momentum after a mouse drag
        if (!s.drag && Math.abs(s.inertia) > 0.15) {
          el.scrollLeft -= s.inertia;
          s.inertia *= 0.94;
        }
        const left = el.scrollLeft;
        const v = left - s.lastLeft;           // px per frame
        const a = v - s.lastV;                 // change in speed
        s.lastLeft = left;
        s.lastV = v;
        swings.current.forEach((node, i) => {
          if (!node) return;
          const mass = 0.85 + ((i * 37) % 30) / 100; // each garment swings a little differently
          let th = s.angle[i] || 0;
          let w = s.vel[i] || 0;
          // spring back to hanging straight, damped, pushed by the rail's movement
          w += (-0.05 * th - 0.085 * w + (0.7 * a + 0.05 * v) / mass);
          th = Math.max(-15, Math.min(15, th + w));
          s.angle[i] = th; s.vel[i] = w;
          node.style.transform = `rotate(${th.toFixed(2)}deg)`;
          const tag = tags.current[i];
          if (tag) {
            let ph = s.tagAngle[i] || 0;
            let pw = s.tagVel[i] || 0;
            pw += (-0.06 * ph - 0.06 * pw + 0.5 * w + 0.5 * a);
            ph = Math.max(-20, Math.min(20, ph + pw));
            s.tagAngle[i] = ph; s.tagVel[i] = pw;
            tag.style.transform = `rotate(${(ph - th * 0.4).toFixed(2)}deg)`;
          }
        });
      }
      if (visible) raf = requestAnimationFrame(tick);
    };
    // Only animate while the rail is on screen
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(raf);
      if (visible) raf = requestAnimationFrame(tick);
    });
    if (scroller.current) io.observe(scroller.current);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, []);

  // A brush of the pointer gives a garment a small push in the direction it came from
  const nudge = (i, e) => {
    if (reduceMotion() || state.current.drag) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const fromLeft = e.clientX < rect.left + rect.width / 2;
    state.current.vel[i] = (state.current.vel[i] || 0) + (fromLeft ? 1.4 : -1.4);
  };

  // ---------- drag the rail with the mouse (touch uses native scrolling) ----------
  const onPointerDown = (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const s = state.current;
    s.drag = { x: e.clientX, left: scroller.current.scrollLeft, lastX: e.clientX, speed: 0 };
    s.moved = false;
    s.inertia = 0;
    scroller.current.classList.add("cursor-grabbing");
    const move = (ev) => {
      const d = s.drag;
      if (!d) return;
      const dx = ev.clientX - d.x;
      if (Math.abs(dx) > 5) s.moved = true;
      d.speed = ev.clientX - d.lastX;
      d.lastX = ev.clientX;
      scroller.current.scrollLeft = d.left - dx;
    };
    const up = () => {
      s.inertia = s.drag ? s.drag.speed : 0;
      s.drag = null;
      scroller.current?.classList.remove("cursor-grabbing");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  // A drag must not count as a click on the garment underneath
  const onClickCapture = (e) => {
    if (state.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      state.current.moved = false;
    }
  };

  const step = useCallback((dir) => {
    const el = scroller.current;
    if (!el) return;
    const item = el.querySelector("li");
    const width = item ? item.getBoundingClientRect().width + 24 : 240;
    el.scrollBy({ left: dir * width * 2, behavior: reduceMotion() ? "auto" : "smooth" });
  }, []);

  return (
    <div className="relative">
      <div className="container-x mb-2 flex items-center justify-end gap-3">
        <p className="mr-auto hidden items-center gap-2 text-sm text-ink-muted [@media(pointer:fine)]:flex">
          <Hand className="h-4 w-4" aria-hidden="true" /> Drag the rail to browse
        </p>
        <button type="button" onClick={() => step(-1)} aria-label="Previous categories" className="grid h-10 w-10 place-items-center rounded-full border border-saffron/50 bg-white text-ink transition-colors hover:border-rose-600 hover:text-rose-600">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => step(1)} aria-label="More categories" className="grid h-10 w-10 place-items-center rounded-full border border-saffron/50 bg-white text-ink transition-colors hover:border-rose-600 hover:text-rose-600">
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="relative">
        {/* the rod, fixed to the wall at both ends; the hangers slide along it */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-0 h-10">
          <div className="absolute left-3 right-3 top-[9px] h-[10px] rounded-full bg-gradient-to-b from-[#F3E3B5] via-[#C9A253] to-[#7A5A22] shadow-[0_6px_10px_-4px_rgba(74,13,38,0.45)] sm:left-6 sm:right-6" />
          {[["left-1 sm:left-3"], ["right-1 sm:right-3"]].map(([pos]) => (
            <span key={pos} className={`absolute ${pos} top-0 h-7 w-7 rounded-full border-[3px] border-[#B8893B] bg-gradient-to-br from-[#F3E3B5] to-[#8E6A2C] shadow-md`} />
          ))}
        </div>

        <div
          ref={scroller}
          onPointerDown={onPointerDown}
          onClickCapture={onClickCapture}
          onDragStart={(e) => e.preventDefault()}
          className="relative z-10 cursor-grab select-none overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ maskImage: "linear-gradient(to right, transparent 0, #000 40px, #000 calc(100% - 40px), transparent 100%)", WebkitMaskImage: "linear-gradient(to right, transparent 0, #000 40px, #000 calc(100% - 40px), transparent 100%)" }}
        >
          <ul className="flex w-max gap-4 px-10 pb-10 pt-[3px] sm:gap-6 sm:px-16 sm:pt-px">
            {items.map((item, i) => (
              <li key={item.name} className="w-[150px] shrink-0 sm:w-[188px]">
                <Link
                  to={item.to}
                  draggable={false}
                  onPointerEnter={(e) => nudge(i, e)}
                  onFocus={(e) => e.currentTarget.closest("li")?.scrollIntoView({ inline: "center", block: "nearest", behavior: reduceMotion() ? "auto" : "smooth" })}
                  className="group block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-rose-600 focus-visible:ring-offset-4 focus-visible:ring-offset-cream"
                >
                  <div ref={(n) => (swings.current[i] = n)} className="origin-[50%_11px] will-change-transform sm:origin-[50%_13px]">
                    {/* the garment on its hanger */}
                    <div className="relative">
                      <div className="transition-transform duration-500 ease-out group-hover:scale-[1.03]" style={{ transformOrigin: "50% 4%" }}>
                        <GarmentArt kind={item.garment} uid={`g${i}`} />
                      </div>
                      {/* swing tag on a gold thread */}
                      <div ref={(n) => (tags.current[i] = n)} className="relative mx-auto -mt-3 flex w-fit origin-top flex-col items-center will-change-transform">
                        <span aria-hidden="true" className="h-5 w-px bg-saffron" />
                        <span className="relative rounded-md border border-saffron/40 bg-cream px-3 pb-2 pt-3 text-center shadow-[0_10px_18px_-12px_rgba(74,13,38,0.6)]">
                          <span aria-hidden="true" className="absolute left-1/2 top-1 h-1.5 w-1.5 -translate-x-1/2 rounded-full border border-saffron/70 bg-white" />
                          <span className="block whitespace-nowrap font-display text-[17px] font-semibold leading-tight text-ink sm:text-lg">{item.name}</span>
                          <span className="mt-0.5 block text-xs font-medium text-rose-600">Shop now →</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
