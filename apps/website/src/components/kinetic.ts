// Zero-idle variable-font spring physics and minimal site utilities (0 FPS at rest).

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

export function prefersReducedMotion(): boolean {
  return reducedMotion.matches;
}

interface GlyphSpring {
  el: HTMLElement;
  wdth: number;
  wght: number;
  targetWdth: number;
  targetWght: number;
  vWdth: number;
  vWght: number;
}

/**
 * Splits a display wordmark into glyph spans that respond with subtle Mona Sans
 * variable `wdth` / `wght` breathing near the pointer. Sleeps at 0 FPS once settled.
 */
export function initKineticWordmark(container: HTMLElement): void {
  const restWdth = 92;
  const restWght = 820;
  const glyphs: GlyphSpring[] = [];

  const lines = [...container.querySelectorAll<HTMLElement>("[data-kinetic-line]")];
  for (const line of lines) {
    const text = line.textContent ?? "";
    line.textContent = "";
    for (const ch of text) {
      const span = document.createElement("span");
      span.className = "k-glyph";
      span.setAttribute("aria-hidden", "true");
      span.textContent = ch === " " ? "\u00a0" : ch;
      span.style.fontVariationSettings = `"wdth" ${restWdth}, "wght" ${restWght}`;
      line.appendChild(span);
      if (ch !== " ") {
        glyphs.push({
          el: span,
          wdth: restWdth,
          wght: restWght,
          targetWdth: restWdth,
          targetWght: restWght,
          vWdth: 0,
          vWght: 0,
        });
      }
    }
  }

  if (!finePointer.matches || prefersReducedMotion() || glyphs.length === 0) return;

  let rafId: number | null = null;
  let lastTs = 0;

  const tick = (now: number) => {
    const dt = lastTs === 0 ? 1 / 60 : Math.min((now - lastTs) / 1000, 0.04);
    lastTs = now;
    const k = 150;
    const damp = 19;
    let moving = false;

    for (const g of glyphs) {
      const aW = (g.targetWdth - g.wdth) * k - g.vWdth * damp;
      const aG = (g.targetWght - g.wght) * k - g.vWght * damp;
      g.vWdth += aW * dt;
      g.vWght += aG * dt;
      g.wdth += g.vWdth * dt;
      g.wght += g.vWght * dt;

      if (
        Math.abs(g.targetWdth - g.wdth) > 0.08 ||
        Math.abs(g.targetWght - g.wght) > 0.6 ||
        Math.abs(g.vWdth) > 0.2 ||
        Math.abs(g.vWght) > 0.8
      ) {
        moving = true;
      } else {
        g.wdth = g.targetWdth;
        g.wght = g.targetWght;
        g.vWdth = 0;
        g.vWght = 0;
      }

      g.el.style.fontVariationSettings = `"wdth" ${g.wdth.toFixed(1)}, "wght" ${Math.round(g.wght)}`;
    }

    if (moving) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
      lastTs = 0;
    }
  };

  const wake = () => {
    if (rafId === null) {
      lastTs = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  const host = container.closest<HTMLElement>(".masthead-top") ?? container;
  host.addEventListener("pointermove", (e) => {
    if (prefersReducedMotion()) return;
    const radius = Math.max(200, Math.min(window.innerWidth * 0.22, 300));
    for (const g of glyphs) {
      const r = g.el.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      const d = Math.hypot(e.clientX - cx, e.clientY - cy);
      const t = Math.max(0, 1 - d / radius);
      const ease = t * t * (3 - 2 * t);
      g.targetWdth = restWdth + ease * 28; // 92 -> 120
      g.targetWght = restWght - ease * 360; // 820 -> 460
    }
    wake();
  });

  host.addEventListener("pointerleave", () => {
    for (const g of glyphs) {
      g.targetWdth = restWdth;
      g.targetWght = restWght;
    }
    wake();
  });
}

/** IntersectionObserver fallback for scroll-entry reveals when view() timelines aren't supported. */
export function initRevealFallback(): void {
  if (
    CSS.supports("(animation-timeline: view()) and (animation-range: entry)") ||
    prefersReducedMotion() ||
    !("IntersectionObserver" in window)
  ) {
    return;
  }

  const blocks = [...document.querySelectorAll<HTMLElement>(".reveal-block")];
  if (blocks.length === 0) return;

  for (const el of blocks) el.classList.add("reveal-fallback");

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    },
    { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
  );

  for (const el of blocks) observer.observe(el);
}
