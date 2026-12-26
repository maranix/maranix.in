import { PROFILE, PROJECTS } from "../data/portfolio";

type PlatesModule = typeof import("./project-plates");

function createPlateForProject(plates: PlatesModule, id: string): HTMLElement {
  switch (id) {
    case "circuitry":
      return plates.createCircuitryPlate();
    case "analyzer-kit":
      return plates.createAnalyzerPlate();
    case "path-manager":
      return plates.createPathManagerPlate();
    default:
      return plates.createCircuitryPlate();
  }
}

export class PortfolioProjects extends HTMLElement {
  private mounted = false;
  private platesLoaded = false;
  private observer: IntersectionObserver | null = null;
  private dialogEl: HTMLDialogElement | null = null;
  private activeIdx = 0;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;
    this.render();
    this.schedulePlatesLoad();
  }

  private schedulePlatesLoad(): void {
    const loadNow = () => {
      if (this.platesLoaded) return;
      this.platesLoaded = true;
      this.observer?.disconnect();
      this.observer = null;
      void import("./project-plates").then((plates) => {
        this.querySelectorAll<HTMLElement>(".spread-plate[data-project-id]").forEach((slot) => {
          const id = slot.dataset.projectId ?? "";
          slot.replaceChildren(createPlateForProject(plates, id));
        });
      });
    };

    if (!("IntersectionObserver" in window)) {
      loadNow();
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadNow();
      },
      { rootMargin: "800px 0px" },
    );
    this.observer.observe(this);
  }

  private render(): void {
    this.innerHTML = "";

    PROJECTS.forEach((project, idx) => {
      const spread = document.createElement("article");
      spread.id = `project-${project.id}`;
      spread.className =
        idx % 2 === 1 ? "work-spread work-spread--stone" : "work-spread work-spread--obs";
      spread.setAttribute("aria-labelledby", `title-${project.id}`);

      const grid = document.createElement("div");
      grid.className = "spread-grid";

      const plate = document.createElement("div");
      plate.className = "spread-plate";
      plate.dataset.projectId = project.id;
      const placeholder = document.createElement("div");
      placeholder.className = "plate-placeholder";
      placeholder.setAttribute("aria-hidden", "true");
      plate.appendChild(placeholder);

      const copy = document.createElement("div");
      copy.className = "spread-copy";

      const title = document.createElement("h2");
      title.id = `title-${project.id}`;
      title.className = "spread-title";
      title.textContent = project.title;

      const tagline = document.createElement("p");
      tagline.className = "spread-tagline";
      tagline.textContent = project.tagline;

      const summary = document.createElement("p");
      summary.className = "spread-summary";
      summary.textContent = project.summary;

      const dl = document.createElement("dl");
      dl.className = "spread-specs";
      for (const spec of project.specs) {
        const row = document.createElement("div");
        row.className = "spread-spec-row";
        const dt = document.createElement("dt");
        dt.textContent = spec.label;
        const dd = document.createElement("dd");
        dd.textContent = spec.value;
        row.append(dt, dd);
        dl.appendChild(row);
      }

      const actions = document.createElement("div");
      actions.className = "spread-actions";

      const notesBtn = document.createElement("button");
      notesBtn.type = "button";
      notesBtn.className = "pill-btn spread-btn-solid";
      notesBtn.setAttribute("aria-haspopup", "dialog");
      notesBtn.textContent = "Read case notes";
      notesBtn.addEventListener("click", () => this.openDialog(idx));
      actions.appendChild(notesBtn);

      const repoLink = document.createElement("a");
      repoLink.className = "spread-link";
      repoLink.href = project.href;
      repoLink.target = "_blank";
      repoLink.rel = "noopener noreferrer";
      repoLink.textContent = `${project.hrefLabel} ↗`;
      actions.appendChild(repoLink);

      if (project.packageHref && project.packageLabel) {
        const pkgLink = document.createElement("a");
        pkgLink.className = "spread-link";
        pkgLink.href = project.packageHref;
        pkgLink.target = "_blank";
        pkgLink.rel = "noopener noreferrer";
        pkgLink.textContent = `${project.packageLabel} ↗`;
        actions.appendChild(pkgLink);
      }

      copy.append(title, tagline, summary, dl, actions);
      grid.append(plate, copy);
      spread.appendChild(grid);
      this.appendChild(spread);
    });

    const archive = document.createElement("a");
    archive.className = "archive-strip";
    archive.href = PROFILE.links.github;
    archive.target = "_blank";
    archive.rel = "noopener noreferrer";

    const archiveTitle = document.createElement("span");
    archiveTitle.className = "archive-strip-title";
    archiveTitle.textContent = "More open-source Dart packages and tooling";

    const archiveMeta = document.createElement("span");
    archiveMeta.className = "archive-strip-meta";
    archiveMeta.textContent = "Browse GitHub ↗";

    archive.append(archiveTitle, archiveMeta);
    this.appendChild(archive);

    const dialog = this.createDialog();
    this.dialogEl = dialog;
    this.appendChild(dialog);
  }

  private createDialog(): HTMLDialogElement {
    const dlg = document.createElement("dialog");
    dlg.id = "project-drawer";
    dlg.className = "drawer-dialog";
    dlg.setAttribute("closedby", "any");
    dlg.setAttribute("aria-labelledby", "drawer-title");

    dlg.innerHTML = `
      <div class="drawer-inner">
        <div class="drawer-top">
          <span class="mono-label" id="drawer-year"></span>
          <form method="dialog">
            <button type="submit" value="cancel" class="drawer-close" aria-label="Close case notes">Close</button>
          </form>
        </div>

        <div class="drawer-body">
          <h2 class="drawer-title" id="drawer-title"></h2>
          <p class="drawer-tagline" id="drawer-tagline"></p>
          <p class="drawer-summary" id="drawer-summary"></p>

          <dl class="drawer-specs">
            <div class="drawer-spec-item">
              <dt>Focus</dt>
              <dd id="drawer-category"></dd>
            </div>
            <div class="drawer-spec-item">
              <dt>Stack</dt>
              <dd id="drawer-stack"></dd>
            </div>
          </dl>

          <dl class="drawer-metrics" id="drawer-metrics"></dl>
        </div>

        <div class="drawer-foot">
          <div class="drawer-nav">
            <button type="button" class="pill-btn is-ghost" id="drawer-prev">← Previous</button>
            <button type="button" class="pill-btn is-ghost" id="drawer-next">Next →</button>
          </div>
          <div class="drawer-links">
            <a id="drawer-pkg-link" class="pill-btn is-ghost" target="_blank" rel="noopener noreferrer" hidden></a>
            <a id="drawer-link" class="pill-btn is-solid" target="_blank" rel="noopener noreferrer"></a>
          </div>
        </div>
      </div>
    `;

    dlg.querySelector("#drawer-prev")?.addEventListener("click", () => {
      this.openDialog((this.activeIdx - 1 + PROJECTS.length) % PROJECTS.length);
    });
    dlg.querySelector("#drawer-next")?.addEventListener("click", () => {
      this.openDialog((this.activeIdx + 1) % PROJECTS.length);
    });

    dlg.addEventListener("close", () => {
      dlg.returnValue = "";
    });

    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dlg.getBoundingClientRect();
        return (
          e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      dlg.addEventListener("pointerdown", (e) => {
        pressedOutside = outside(e);
      });
      dlg.addEventListener("pointerup", (e) => {
        if (pressedOutside && outside(e)) dlg.close();
      });
    }

    return dlg;
  }

  private openDialog(idx: number): void {
    this.activeIdx = idx;
    const project = PROJECTS[idx];
    const dlg = this.dialogEl;
    if (!dlg || !project) return;

    const year = dlg.querySelector<HTMLElement>("#drawer-year");
    const title = dlg.querySelector<HTMLElement>("#drawer-title");
    const tagline = dlg.querySelector<HTMLElement>("#drawer-tagline");
    const summary = dlg.querySelector<HTMLElement>("#drawer-summary");
    const category = dlg.querySelector<HTMLElement>("#drawer-category");
    const metrics = dlg.querySelector<HTMLElement>("#drawer-metrics");
    const stack = dlg.querySelector<HTMLElement>("#drawer-stack");
    const link = dlg.querySelector<HTMLAnchorElement>("#drawer-link");
    const pkgLink = dlg.querySelector<HTMLAnchorElement>("#drawer-pkg-link");

    if (year) year.textContent = `v${project.version} · ${project.year}`;
    if (title) title.textContent = project.title;
    if (tagline) tagline.textContent = project.tagline;
    if (summary) summary.textContent = project.summary;
    if (category) {
      category.textContent = project.category.charAt(0).toUpperCase() + project.category.slice(1);
    }

    if (metrics) {
      metrics.innerHTML = "";
      for (const m of project.metrics) {
        const item = document.createElement("div");
        item.className = "drawer-metric";
        const val = document.createElement("dd");
        val.textContent = m;
        item.appendChild(val);
        metrics.appendChild(item);
      }
    }

    if (stack) stack.textContent = project.stack.join(" · ");

    if (pkgLink) {
      if (project.packageHref && project.packageLabel) {
        pkgLink.href = project.packageHref;
        pkgLink.textContent = `${project.packageLabel} ↗`;
        pkgLink.hidden = false;
      } else {
        pkgLink.hidden = true;
      }
    }

    if (link) {
      link.href = project.href;
      link.textContent = `${project.hrefLabel} ↗`;
      link.hidden = false;
    }

    if (!dlg.open) dlg.showModal();
  }

  disconnectedCallback(): void {
    this.mounted = false;
    this.observer?.disconnect();
    this.observer = null;
  }
}

export function registerPortfolioProjects(): void {
  if (!customElements.get("portfolio-projects")) {
    customElements.define("portfolio-projects", PortfolioProjects);
  }
}
