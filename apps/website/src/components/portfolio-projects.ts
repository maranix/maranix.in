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
  private expandedId: string | null = PROJECTS[0]?.id ?? null;
  private listEl!: HTMLDivElement;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    const header = document.createElement("div");
    header.className = "section-head section-head--split";

    const left = document.createElement("div");
    const kicker = document.createElement("span");
    kicker.className = "eyebrow";
    kicker.textContent = "01 · SELECTED WORK";

    const title = document.createElement("h2");
    title.className = "mass-section-title";
    title.textContent = "Systems, Tooling & Products.";
    left.append(kicker, title);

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

    header.append(left, filters);

    filters.addEventListener("change", (e) => {
      const chip = (e.target as HTMLElement).closest("dichroic-chip");
      const next = chip?.getAttribute("data-category") as ProjectCategory | null;
      if (!next || next === this.activeCategory) return;
      this.activeCategory = next;

      const filtered =
        this.activeCategory === "all"
          ? PROJECTS
          : PROJECTS.filter((p) => p.category === this.activeCategory);
      if (filtered.length > 0 && !filtered.some((p) => p.id === this.expandedId)) {
        this.expandedId = filtered[0].id;
      }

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

    this.append(header, this.listEl);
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
    const isExpanded = this.expandedId === project.id;
    const article = document.createElement("article");
    article.className = `work-row${isExpanded ? " is-expanded" : ""}`;
    article.style.viewTransitionName = `work-${project.id}`;

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "work-trigger";
    trigger.setAttribute("aria-expanded", String(isExpanded));

    const left = document.createElement("div");
    left.className = "work-trigger-left";

    const num = document.createElement("span");
    num.className = `work-index work-index--${project.accent}`;
    num.textContent = String(index + 1).padStart(2, "0");

    const titleWrap = document.createElement("div");
    const titleEl = document.createElement("h3");
    titleEl.className = "work-title";
    titleEl.textContent = project.title;

    const tagline = document.createElement("p");
    tagline.className = "work-tagline";
    tagline.textContent = project.tagline;
    titleWrap.append(titleEl, tagline);

    left.append(num, titleWrap);

    const right = document.createElement("div");
    right.className = "work-trigger-right";

    const year = document.createElement("span");
    year.className = "eyebrow tabular";
    year.textContent = project.year;

    const chevron = document.createElement("span");
    chevron.className = "work-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.textContent = isExpanded ? "−" : "+";

    right.append(year, chevron);
    trigger.append(left, right);

    const mass = bindMassElement(titleEl, { w0: 760, w1: 900, d0: 102, d1: 120 });
    mass.setActive(isExpanded);
    article.addEventListener("pointerenter", () => mass.setActive(true));
    article.addEventListener("pointerleave", () => {
      if (this.expandedId !== project.id) mass.setActive(false);
    });

    trigger.addEventListener("click", () => {
      const nextExpanded = this.expandedId === project.id ? null : project.id;
      this.expandedId = nextExpanded;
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

    article.appendChild(trigger);

    if (isExpanded) {
      const details = document.createElement("div");
      details.className = "work-details";

      const summary = document.createElement("p");
      summary.className = "mass-body work-summary";
      summary.textContent = project.summary;

      const footer = document.createElement("div");
      footer.className = "work-footer";

      const metaCol = document.createElement("div");
      metaCol.className = "work-meta-pills";
      for (const m of project.metrics) {
        const pill = document.createElement("span");
        pill.className = "skill-tag";
        pill.textContent = m;
        metaCol.appendChild(pill);
      }
      for (const s of project.stack) {
        const pill = document.createElement("span");
        pill.className = "skill-tag";
        pill.textContent = s;
        metaCol.appendChild(pill);
      }
      footer.appendChild(metaCol);

      if (project.href && project.hrefLabel) {
        const btn = document.createElement("dichroic-button");
        btn.setAttribute("variant", "secondary");
        btn.setAttribute("data-href", project.href);
        btn.setAttribute("data-external", "true");
        btn.textContent = `${project.hrefLabel} ↗`;
        footer.appendChild(btn);
      }

      details.append(summary, footer);
      article.appendChild(details);
    }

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
