import {
  attachMass,
  initTheme,
  mountLensToggle,
  mountOpticalSurface,
  onThemeChange,
  registerDichroicSurface,
  setTheme,
  type OpticalSurfaceMode,
} from "@maranix/dichroic";
import { registerPortfolioPhotos } from "./components/portfolio-photos";
import { registerPortfolioProjects } from "./components/portfolio-projects";
import { EXPERIENCE, type ExperienceItem } from "./data/portfolio";

initTheme();
registerDichroicSurface();
registerPortfolioProjects();
registerPortfolioPhotos();

// 1. Mega Name Variable-Mass Hover
const heroName = document.getElementById("hero-name");
if (heroName) {
  attachMass(heroName, { w0: 820, w1: 900, d0: 112, d1: 124 });
}

// 2. Unified Dichroic Optical Title Plates (Some Works, Work Experience, Tools, Photos)
document.querySelectorAll<HTMLElement>(".optical-plate[data-optical-mode]").forEach((plate) => {
  const mode = (plate.dataset.opticalMode as OpticalSurfaceMode) || "lens";
  mountOpticalSurface(plate, {
    mode,
    gain: mode === "lens" ? 0.24 : mode === "spectrum" ? 0.48 : 0.7,
    param: mode === "spectrum" ? 0.42 : mode === "lens" ? 0.78 : 0.85,
  });
});

// 3. Full-Bleed Ripple Shaders for Header+Hero and Footer
const heroStage = document.getElementById("hero-stage");
if (heroStage) {
  mountOpticalSurface(heroStage, {
    mode: "ripple",
    gain: 0.28,
    param: 0.85,
    restFocus: [0.68, 0.36],
  });
}

const footerEl = document.getElementById("contact");
if (footerEl) {
  mountOpticalSurface(footerEl, {
    mode: "ripple",
    gain: 0.28,
    param: 0.85,
    restFocus: [0.72, 0.42],
  });
}

// 4. Reactive Optical Pills (native <a> tags enhanced with Dichroic surface + mass)
document.querySelectorAll<HTMLElement>(".d-pill").forEach((pill) => {
  const isPrimary = pill.classList.contains("d-pill--primary");
  mountOpticalSurface(pill, {
    mode: isPrimary ? "field" : "ripple",
    gain: isPrimary ? 0.55 : 0.32,
  });
  attachMass(pill, { w0: 500, w1: 740, d0: 94, d1: 114 });
});

// 5. Theme Toggle (smin droplet switch)
const themeBtn = document.getElementById("theme-toggle") as HTMLButtonElement | null;
const themeLabel = document.getElementById("theme-toggle-label");
if (themeBtn) {
  const initialDark = document.documentElement.dataset.theme === "dark";

  const syncThemeUI = (isDark: boolean) => {
    themeBtn.setAttribute("aria-checked", String(isDark));
    if (themeLabel) themeLabel.textContent = isDark ? "Dark" : "Light";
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

// 6. Populate Work Experience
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

// 7. Tools & Technologies Cloud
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

// 8. Scroll Reveal Fallback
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
