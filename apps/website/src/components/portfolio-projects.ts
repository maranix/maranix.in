import { PROJECTS, type ProjectCategory, type ProjectItem } from "../data/portfolio";
import { syncAllDichroicElements } from "../dichroic/elements";
import { bindMassElement } from "../dichroic/spring";

const CATEGORIES: { value: ProjectCategory; label: string }[] = [
  { value: "all", label: "All Work" },
  { value: "systems", label: "Systems & Tooling" },
  { value: "mobile", label: "Mobile Apps" },
  { value: "design", label: "Design Systems" },
];

export class PortfolioProjects extends HTMLElement {
  private mounted = false;
  private activeCategory: ProjectCategory = "all";
  private listEl!: HTMLDivElement;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    const header = document.createElement("div");
    header.className = "section-head";

    const kicker = document.createElement("span");
    kicker.className = "eyebrow";
    kicker.textContent = "01 · SELECTED WORK";

    const title = document.createElement("h2");
    title.className = "mass-section-title";
    title.textContent = "Systems, Tooling & Products.";

    header.append(kicker, title);

    const filters = document.createElement("div");
    filters.className = "comp-chip-row";
    filters.setAttribute("data-chip-group", "");
    filters.setAttribute("role", "group");
    filters.setAttribute("aria-label", "Filter projects by category");

    for (const cat of CATEGORIES) {
      const chip = document.createElement("dichroic-chip");
      chip.setAttribute("data-category", cat.value);
      if (cat.value === this.activeCategory) chip.setAttribute("active", "");
      chip.textContent = cat.label;
      filters.appendChild(chip);
    }

    filters.addEventListener("change", (e) => {
      const chip = (e.target as HTMLElement).closest("dichroic-chip");
      const next = chip?.getAttribute("data-category") as ProjectCategory | null;
      if (!next || next === this.activeCategory) return;
      this.activeCategory = next;

      const update = () => {
        this.renderProjects();
        requestAnimationFrame(syncAllDichroicElements);
      };

      const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if ("startViewTransition" in document && !prefersReduced) {
        (
          document as Document & { startViewTransition: (cb: () => void) => void }
        ).startViewTransition(update);
      } else {
        update();
      }
    });

    this.listEl = document.createElement("div");
    this.listEl.className = "work-list";

    this.append(header, filters, this.listEl);
    this.renderProjects();
  }

  private renderProjects(): void {
    this.listEl.innerHTML = "";
    const filtered =
      this.activeCategory === "all"
        ? PROJECTS
        : PROJECTS.filter((p) => p.category === this.activeCategory);

    filtered.forEach((project, idx) => {
      this.listEl.appendChild(this.createProjectRow(project, idx));
    });
  }

  private createProjectRow(project: ProjectItem, index: number): HTMLElement {
    const article = document.createElement("article");
    article.className = "work-row";
    article.style.viewTransitionName = `work-${project.id}`;

    const meta = document.createElement("div");
    meta.className = "work-meta";

    const metaTop = document.createElement("div");
    metaTop.className = "work-meta-top";

    const num = document.createElement("span");
    num.className = `work-index work-index--${project.accent}`;
    num.textContent = String(index + 1).padStart(2, "0");

    const year = document.createElement("span");
    year.className = "eyebrow tabular";
    year.textContent = project.year;

    metaTop.append(num, year);

    const stack = document.createElement("div");
    stack.className = "work-stack";
    stack.textContent = project.stack.join(" · ");

    meta.append(metaTop, stack);

    const body = document.createElement("div");
    body.className = "work-body";

    const titleEl = document.createElement("h3");
    titleEl.className = "work-title";
    titleEl.textContent = project.title;

    const mass = bindMassElement(titleEl, { w0: 760, w1: 900, d0: 102, d1: 120 });
    article.addEventListener("pointerenter", () => mass.setActive(true));
    article.addEventListener("pointerleave", () => mass.setActive(false));

    const tagline = document.createElement("p");
    tagline.className = "work-tagline";
    tagline.textContent = project.tagline;

    const summary = document.createElement("p");
    summary.className = "mass-body work-summary";
    summary.textContent = project.summary;

    const footer = document.createElement("div");
    footer.className = "work-footer";

    const metrics = document.createElement("span");
    metrics.className = "work-metrics";
    metrics.textContent = project.metrics.join(" · ");
    footer.appendChild(metrics);

    if (project.href && project.hrefLabel) {
      const btn = document.createElement("dichroic-button");
      btn.setAttribute("variant", "secondary");
      btn.setAttribute("data-href", project.href);
      btn.setAttribute("data-external", "true");
      btn.textContent = `${project.hrefLabel} ↗`;
      footer.appendChild(btn);
    }

    body.append(titleEl, tagline, summary, footer);
    article.append(meta, body);
    return article;
  }

  disconnectedCallback(): void {
    this.mounted = false;
  }
}

export function registerPortfolioProjects(): void {
  if (!customElements.get("portfolio-projects")) {
    customElements.define("portfolio-projects", PortfolioProjects);
  }
}
