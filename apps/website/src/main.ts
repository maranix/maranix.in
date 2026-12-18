import { registerPortfolioPhotos } from "./components/portfolio-photos";
import { registerPortfolioProjects } from "./components/portfolio-projects";
import { EDUCATION, EXPERIENCE, SKILLS } from "./data/portfolio";
import { mountLensToggle } from "./dichroic/component-shaders";
import { registerDichroicElements, syncAllDichroicElements } from "./dichroic/elements";
import { OpticalStageCanvas } from "./dichroic/light-field-shader";
import { bindMassElement } from "./dichroic/spring";
import { initTheme, onThemeChange, setTheme } from "./dichroic/theme";

initTheme();
registerDichroicElements();
registerPortfolioProjects();
registerPortfolioPhotos();

// 1. Hero Variable-Mass Headline (bold at rest, swells on hover)
const heroTitle = document.getElementById("hero-title");
if (heroTitle) {
  const mass = bindMassElement(heroTitle, { w0: 820, w1: 900, d0: 110, d1: 124 });
  heroTitle.addEventListener("pointerenter", () => mass.setActive(true));
  heroTitle.addEventListener("pointerleave", () => mass.setActive(false));
}

// 2. Hero Seamless Optical Aura (real Dichroic OpticalStageCanvas)
const opticalCanvas = document.getElementById("hero-optical-canvas") as HTMLCanvasElement | null;
if (opticalCanvas) {
  const stage = new OpticalStageCanvas(opticalCanvas);
  stage.setMode("field");
  stage.setChromaGain(0.58);
  stage.setFocus(0.76, 0.36);

  const heroSection = opticalCanvas.closest<HTMLElement>(".hero");
  heroSection?.addEventListener("pointermove", (e) => {
    const rect = opticalCanvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const y = (e.clientY - rect.top) / Math.max(rect.height, 1);
    stage.setFocus(x, y);
    stage.setProximity(0.85);
  });
  heroSection?.addEventListener("pointerleave", () => {
    stage.setFocus(0.76, 0.36);
    stage.setProximity(0.35);
  });
}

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

// 5. Populate Experience, Skills & Education
const expRoot = document.getElementById("experience-list");
if (expRoot) {
  expRoot.innerHTML = "";
  for (const item of EXPERIENCE) {
    const block = document.createElement("article");
    block.className = "exp-row";

    const head = document.createElement("div");
    head.className = "exp-head";

    const company = document.createElement("h3");
    company.className = "exp-company";
    company.textContent = item.company;

    const period = document.createElement("span");
    period.className = "eyebrow tabular";
    period.textContent = `${item.period} · ${item.location}`;

    head.append(company, period);

    const role = document.createElement("p");
    role.className = "exp-role";
    role.textContent = item.role;

    const list = document.createElement("ul");
    list.className = "exp-bullets";
    for (const h of item.highlights) {
      const li = document.createElement("li");
      li.textContent = h;
      list.appendChild(li);
    }

    block.append(head, role, list);
    expRoot.appendChild(block);
  }
}

const skillsRoot = document.getElementById("skills-list");
if (skillsRoot) {
  skillsRoot.innerHTML = "";
  for (const group of SKILLS) {
    const row = document.createElement("div");
    const label = document.createElement("h3");
    label.className = "skill-label";
    label.textContent = group.label;

    const pills = document.createElement("div");
    pills.className = "skill-pills";
    for (const skill of group.items) {
      const pill = document.createElement("span");
      pill.className = "skill-tag";
      pill.textContent = skill;
      pills.appendChild(pill);
    }

    row.append(label, pills);
    skillsRoot.appendChild(row);
  }
}

const eduRoot = document.getElementById("education-list");
if (eduRoot) {
  eduRoot.innerHTML = "";
  for (const edu of EDUCATION) {
    const row = document.createElement("div");
    const degree = document.createElement("h3");
    degree.className = "edu-degree";
    degree.textContent = edu.degree;

    const school = document.createElement("p");
    school.className = "edu-school";
    school.textContent = `${edu.school} · ${edu.year}`;

    row.append(degree, school);
    eduRoot.appendChild(row);
  }
}

const footerTitle = document.getElementById("footer-title");
if (footerTitle) {
  const mass = bindMassElement(footerTitle, { w0: 740, w1: 880, d0: 102, d1: 120 });
  footerTitle.addEventListener("pointerenter", () => mass.setActive(true));
  footerTitle.addEventListener("pointerleave", () => mass.setActive(false));
}

// 6. Scroll Reveal Fallback for browsers without animation-timeline: view()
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
