import { PROJECTS, type ProjectItem } from "../data/portfolio";
import { syncAllDichroicElements } from "../dichroic/elements";
import { bindMassElement } from "../dichroic/spring";

export class PortfolioProjects extends HTMLElement {
  private mounted = false;
  private expandedId: string | null = null;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;
    this.render();
  }

  private render(): void {
    this.innerHTML = "";
    const list = document.createElement("div");
    list.className = "editorial-work-list";

    for (const project of PROJECTS) {
      list.appendChild(this.createRow(project));
    }

    // External link rows matching reference layout ("More on GitHub ↗", "More on Dichroic ↗")
    list.appendChild(this.createLinkRow("More on", "GitHub", "https://github.com/maranix"));
    list.appendChild(
      this.createLinkRow("Design System", "Dichroic", "https://dichroic.maranix.in"),
    );

    this.appendChild(list);
  }

  private createRow(project: ProjectItem): HTMLElement {
    const isExpanded = this.expandedId === project.id;
    const item = document.createElement("article");
    item.className = `editorial-work-item${isExpanded ? " is-expanded" : ""}`;
    item.style.viewTransitionName = `ework-${project.id}`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "editorial-work-btn";
    btn.setAttribute("aria-expanded", String(isExpanded));

    const left = document.createElement("div");
    left.className = "editorial-work-left";

    const year = document.createElement("span");
    year.className = "editorial-year tabular";
    year.textContent = project.year;

    const title = document.createElement("h3");
    title.className = "editorial-work-title";
    title.textContent = project.title;

    left.append(year, title);

    const right = document.createElement("p");
    right.className = "editorial-work-desc";
    right.textContent = project.tagline;

    btn.append(left, right);

    const mass = bindMassElement(title, { w0: 660, w1: 860, d0: 98, d1: 116 });
    mass.setActive(isExpanded);
    item.addEventListener("pointerenter", () => mass.setActive(true));
    item.addEventListener("pointerleave", () => {
      if (this.expandedId !== project.id) mass.setActive(false);
    });

    btn.addEventListener("click", () => {
      this.expandedId = this.expandedId === project.id ? null : project.id;
      const update = () => {
        this.render();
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

    item.appendChild(btn);

    if (isExpanded) {
      const details = document.createElement("div");
      details.className = "editorial-work-details";

      const summary = document.createElement("p");
      summary.className = "mass-body";
      summary.textContent = project.summary;

      const metaRow = document.createElement("div");
      metaRow.className = "editorial-work-meta";

      const tags = document.createElement("span");
      tags.className = "editorial-tags tabular";
      tags.textContent = [...project.metrics, ...project.stack].join(" · ");
      metaRow.appendChild(tags);

      if (project.href && project.hrefLabel) {
        const link = document.createElement("a");
        link.className = "inline-work-link";
        link.href = project.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = `${project.hrefLabel} ↗`;
        metaRow.appendChild(link);
      }

      details.append(summary, metaRow);
      item.appendChild(details);
    }

    return item;
  }

  private createLinkRow(kicker: string, label: string, href: string): HTMLElement {
    const a = document.createElement("a");
    a.className = "editorial-link-row";
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";

    const left = document.createElement("div");
    left.className = "editorial-work-left";

    const sub = document.createElement("span");
    sub.className = "editorial-year";
    sub.textContent = kicker;

    const title = document.createElement("span");
    title.className = "editorial-work-title";
    title.textContent = label;

    left.append(sub, title);

    const arrow = document.createElement("span");
    arrow.className = "big-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";

    const mass = bindMassElement(title, { w0: 660, w1: 860, d0: 98, d1: 116 });
    a.addEventListener("pointerenter", () => mass.setActive(true));
    a.addEventListener("pointerleave", () => mass.setActive(false));

    a.append(left, arrow);
    return a;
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
