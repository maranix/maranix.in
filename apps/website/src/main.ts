import { registerPortfolioPhotos } from "./components/portfolio-photos";
import { registerPortfolioProjects } from "./components/portfolio-projects";
import { EXPERIENCE, type ExperienceItem } from "./data/portfolio";
import { mountLensToggle } from "./dichroic/component-shaders";
import { registerDichroicElements, syncAllDichroicElements } from "./dichroic/elements";
import { OpticalStageCanvas, type OpticalStageMode } from "./dichroic/light-field-shader";
import { bindMassElement } from "./dichroic/spring";
import { initTheme, onThemeChange, setTheme } from "./dichroic/theme";

initTheme();
registerDichroicElements();
registerPortfolioProjects();
registerPortfolioPhotos();

// 1. Mega Name Variable-Mass Hover
const heroName = document.getElementById("hero-name");
if (heroName) {
  const mass = bindMassElement(heroName, { w0: 820, w1: 900, d0: 112, d1: 124 });
  heroName.addEventListener("pointerenter", () => mass.setActive(true));
  heroName.addEventListener("pointerleave", () => mass.setActive(false));
}

// 2. Unified Dichroic Optical Title Plates (Some Works, Work Experience, Tools, Photos)
document.querySelectorAll<HTMLElement>(".optical-plate[data-optical-mode]").forEach((plate) => {
  const canvas = plate.querySelector<HTMLCanvasElement>(".optical-plate-canvas");
  if (!canvas) return;

  const mode = (plate.dataset.opticalMode as OpticalStageMode) || "lens";
  const stage = new OpticalStageCanvas(canvas);
  stage.setMode(mode);
  const baseGain = mode === "lens" ? 0.24 : mode === "spectrum" ? 0.48 : 0.7;
  stage.setChromaGain(baseGain);
  stage.setParam(mode === "spectrum" ? 0.42 : mode === "lens" ? 0.78 : 0.85);
  stage.setFocus(0.5, 0.5);

  plate.addEventListener("pointermove", (e) => {
    const rect = plate.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const y = (e.clientY - rect.top) / Math.max(rect.height, 1);
    if (mode === "spectrum") {
      stage.setParam(x);
    } else {
      stage.setFocus(x, y);
      stage.setProximity(1);
    }
  });

  plate.addEventListener("pointerdown", (e) => {
    const rect = plate.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const y = (e.clientY - rect.top) / Math.max(rect.height, 1);
    stage.triggerRipple(x, y);
  });

  plate.addEventListener("pointerleave", () => {
    if (mode === "spectrum") {
      stage.setParam(0.42);
    } else {
      stage.setFocus(0.5, 0.5);
      stage.setProximity(0.4);
    }
  });
});

// 2b. Full-Bleed Ripple Shaders for Header+Hero and Footer (bound to buttons & theme toggle)
function mountBandRipple(bandId: string, canvasId: string, restX: number, restY: number) {
  const bandEl = document.getElementById(bandId);
  const canvasEl = document.getElementById(canvasId) as HTMLCanvasElement | null;
  if (!bandEl || !canvasEl) return;

  const stage = new OpticalStageCanvas(canvasEl);
  stage.setMode("ripple", false);
  stage.setChromaGain(0.28);
  stage.setParam(0.85);
  stage.setFocus(restX, restY);

  bandEl.addEventListener("pointermove", (e) => {
    const rect = bandEl.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const y = (e.clientY - rect.top) / Math.max(rect.height, 1);
    stage.setFocus(x, y);
    stage.setProximity(0.85);
  });

  // Fires on any click/tap inside the band, including theme toggle & dichroic-button
  bandEl.addEventListener("pointerdown", (e) => {
    const rect = bandEl.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const y = (e.clientY - rect.top) / Math.max(rect.height, 1);
    stage.triggerRipple(x, y);
  });

  bandEl.addEventListener("pointerleave", () => {
    stage.setFocus(restX, restY);
    stage.setProximity(0.35);
  });
}

mountBandRipple("hero-stage", "hero-ripple-canvas", 0.68, 0.36);
mountBandRipple("contact", "footer-ripple-canvas", 0.72, 0.42);

// 3. Theme Toggle (real Dichroic mountLensToggle)
const themeBtn = document.getElementById("theme-toggle") as HTMLButtonElement | null;
const themeLabel = document.getElementById("theme-toggle-label");
if (themeBtn) {
  const initialDark = document.documentElement.dataset.theme === "dark";

  const syncThemeUI = (isDark: boolean) => {
    themeBtn.setAttribute("aria-checked", String(isDark));
    if (themeLabel) themeLabel.textContent = isDark ? "Dark" : "Light";
    requestAnimationFrame(syncAllDichroicElements);
  };

  syncThemeUI(initialDark);
  const lensCtrl = mountLensToggle(themeBtn, {
    initial: initialDark,
    onChange: (next) => {
      setTheme(next ? "dark" : "light", true);
      syncThemeUI(next);
    },
  });
  onThemeChange((mode) => {
    syncThemeUI(mode === "dark");
    lensCtrl.sync();
  });
}

// 4. Delegate navigation for <dichroic-button data-href="...">
document.addEventListener("click", (e) => {
  const btn = (e.target as HTMLElement).closest("dichroic-button");
  if (!btn) return;
  const href = btn.getAttribute("data-href");
  if (!href) return;
  const external = btn.getAttribute("data-external") === "true";
  if (external) {
    window.open(href, "_blank", "noopener,noreferrer");
  } else {
    window.location.href = href;
  }
});

// 5. Populate Work Experience (all 3 entries cleanly stacked)
function createExperienceBlock(item: ExperienceItem): HTMLElement {
  const block = document.createElement("article");
  block.className = "exp-entry";

  const left = document.createElement("div");
  left.className = "exp-entry-left";

  const company = document.createElement("h3");
  company.className = "exp-company";
  company.textContent = item.company;

  const role = document.createElement("p");
  role.className = "exp-role";
  role.textContent = item.role;

  const period = document.createElement("span");
  period.className = "exp-period tabular";
  period.textContent = `(${item.period})`;

  left.append(company, role, period);

  const right = document.createElement("p");
  right.className = "exp-summary";
  right.textContent = item.highlights.slice(0, 2).join(" ");

  block.append(left, right);
  return block;
}

const expList = document.getElementById("exp-list");
if (expList) {
  for (const item of EXPERIENCE) {
    expList.appendChild(createExperienceBlock(item));
  }
}

// 6. Tools & Technologies Cloud (with Dichroic color-accented ✳)
const TOOLS = [
  "Dart",
  "Flutter",
  "TypeScript",
  "Jetpack Compose",
  "SwiftUI",
  "React Native",
  "GraphQL",
  "Firebase",
  "AWS",
  "Dart Analysis Server",
  "Sentry",
  "Mixpanel",
  "Git",
];

const toolsCloud = document.getElementById("tools-cloud");
if (toolsCloud) {
  TOOLS.forEach((tool, i) => {
    const item = document.createElement("span");
    item.className = "tool-word";
    item.textContent = tool;
    toolsCloud.appendChild(item);

    if (i < TOOLS.length - 1) {
      const sep = document.createElement("span");
      sep.className = `tool-sep tool-sep--${["primary", "secondary", "warm"][i % 3]}`;
      sep.setAttribute("aria-hidden", "true");
      sep.textContent = "✳";
      toolsCloud.appendChild(sep);
    }
  });
}

// 7. Scroll Reveal Fallback
if (
  !CSS.supports("(animation-timeline: view()) and (animation-range: entry)") &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches
) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.08 },
  );

  document.querySelectorAll<HTMLElement>(".reveal-block").forEach((el) => {
    el.classList.add("reveal-fallback");
    observer.observe(el);
  });
}
