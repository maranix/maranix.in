import { getCuratedPhotos, getTotalPhotoCount, type PhotoPreview } from "../data/photos";
import { PROFILE } from "../data/portfolio";
import { prefersReducedMotion } from "./kinetic";

export class PortfolioPhotos extends HTMLElement {
  private mounted = false;
  private allPhotos: PhotoPreview[] = [];
  private activeIdx = 0;
  private isMono = false;
  private isGrid = false;
  private dialogEl: HTMLDialogElement | null = null;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    this.allPhotos = getCuratedPhotos(8);
    const total = getTotalPhotoCount();
    const room = this.closest<HTMLElement>(".darkroom");

    const head = document.createElement("div");
    head.className = "darkroom-head";

    const titleWrap = document.createElement("div");
    titleWrap.className = "darkroom-title-wrap";
    const title = document.createElement("h2");
    title.id = "photos-heading";
    title.className = "darkroom-title";
    title.textContent = "Photography";
    const sub = document.createElement("p");
    sub.className = "darkroom-sub";
    sub.textContent = `Selected frames from ${total} photos shot on an iPhone 15.`;
    titleWrap.append(title, sub);

    const controls = document.createElement("div");
    controls.className = "darkroom-controls";

    // View mode switcher: Strip vs Grid (live View Transition when available)
    const viewSwitch = document.createElement("div");
    viewSwitch.className = "room-switch";
    viewSwitch.setAttribute("role", "group");
    viewSwitch.setAttribute("aria-label", "Gallery layout");

    const stripBtn = document.createElement("button");
    stripBtn.type = "button";
    stripBtn.className = "room-switch-btn";
    stripBtn.textContent = "Strip";
    stripBtn.setAttribute("aria-pressed", "true");

    const gridBtn = document.createElement("button");
    gridBtn.type = "button";
    gridBtn.className = "room-switch-btn";
    gridBtn.textContent = "Grid";
    gridBtn.setAttribute("aria-pressed", "false");

    const applyView = (grid: boolean) => {
      if (this.isGrid === grid) return;
      const commit = () => {
        this.isGrid = grid;
        stripBtn.setAttribute("aria-pressed", String(!grid));
        gridBtn.setAttribute("aria-pressed", String(grid));
        room?.classList.toggle("is-grid", grid);
      };
      const docWithVt = document as Document & {
        startViewTransition?: (cb: () => void) => unknown;
      };
      if (docWithVt.startViewTransition && !prefersReducedMotion()) {
        docWithVt.startViewTransition(commit);
      } else {
        commit();
      }
    };

    stripBtn.addEventListener("click", () => applyView(false));
    gridBtn.addEventListener("click", () => applyView(true));
    viewSwitch.append(stripBtn, gridBtn);

    // Color vs Mono rendering toggle
    const modeSwitch = document.createElement("div");
    modeSwitch.className = "room-switch";
    modeSwitch.setAttribute("role", "group");
    modeSwitch.setAttribute("aria-label", "Color rendering");

    const colorBtn = document.createElement("button");
    colorBtn.type = "button";
    colorBtn.className = "room-switch-btn";
    colorBtn.textContent = "Color";
    colorBtn.setAttribute("aria-pressed", "true");

    const monoBtn = document.createElement("button");
    monoBtn.type = "button";
    monoBtn.className = "room-switch-btn";
    monoBtn.textContent = "Mono";
    monoBtn.setAttribute("aria-pressed", "false");

    const applyMode = (mono: boolean) => {
      this.isMono = mono;
      colorBtn.setAttribute("aria-pressed", String(!mono));
      monoBtn.setAttribute("aria-pressed", String(mono));
      room?.classList.toggle("is-mono", mono);
      this.dialogEl?.classList.toggle("is-mono", mono);
    };

    colorBtn.addEventListener("click", () => applyMode(false));
    monoBtn.addEventListener("click", () => applyMode(true));
    modeSwitch.append(colorBtn, monoBtn);

    const ext = document.createElement("a");
    ext.className = "room-ext";
    ext.href = PROFILE.links.photos;
    ext.target = "_blank";
    ext.rel = "noopener noreferrer";
    ext.textContent = "Full archive ↗";

    controls.append(viewSwitch, modeSwitch, ext);
    head.append(titleWrap, controls);

    const strip = document.createElement("div");
    strip.className = "film-strip";
    strip.setAttribute("aria-label", "Curated photograph contact strip");

    this.allPhotos.forEach((photo, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "film-frame";
      btn.setAttribute("aria-haspopup", "dialog");
      btn.setAttribute("aria-label", `View photograph from ${photo.capturedAt}`);

      const mat = document.createElement("span");
      mat.className = "film-mat";

      const img = document.createElement("img");
      img.src = photo.previewSrc;
      img.alt = `${photo.camera} — ${photo.settings}`;
      img.width = Math.round(photo.aspectRatio * 600);
      img.height = 600;
      img.loading = "lazy";
      img.decoding = "async";
      mat.appendChild(img);

      const cap = document.createElement("span");
      cap.className = "film-caption";
      const dateSpan = document.createElement("span");
      dateSpan.className = "film-date";
      dateSpan.textContent = photo.capturedAt;
      const settingsSpan = document.createElement("span");
      settingsSpan.textContent = photo.settings;
      cap.append(dateSpan, settingsSpan);

      btn.append(mat, cap);
      btn.addEventListener("click", () => this.openLightbox(idx));
      strip.appendChild(btn);
    });

    const navBar = document.createElement("div");
    navBar.className = "film-nav-bar";

    const hint = document.createElement("span");
    hint.className = "film-hint";
    hint.textContent = "Scroll horizontally or select a frame to inspect it.";

    const arrows = document.createElement("div");
    arrows.className = "film-arrows";

    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "room-arrow";
    prevBtn.setAttribute("aria-label", "Scroll gallery left");
    prevBtn.textContent = "←";
    prevBtn.addEventListener("click", () => {
      strip.scrollBy({
        left: -Math.round(strip.clientWidth * 0.65),
        behavior: prefersReducedMotion() ? "instant" : "smooth",
      });
    });

    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "room-arrow";
    nextBtn.setAttribute("aria-label", "Scroll gallery right");
    nextBtn.textContent = "→";
    nextBtn.addEventListener("click", () => {
      strip.scrollBy({
        left: Math.round(strip.clientWidth * 0.65),
        behavior: prefersReducedMotion() ? "instant" : "smooth",
      });
    });

    arrows.append(prevBtn, nextBtn);
    navBar.append(hint, arrows);

    const dialog = this.createLightbox();
    this.dialogEl = dialog;
    this.append(head, strip, navBar, dialog);
  }

  private createLightbox(): HTMLDialogElement {
    const dlg = document.createElement("dialog");
    dlg.id = "photo-lightbox";
    dlg.className = "lb-dialog";
    dlg.setAttribute("closedby", "any");
    dlg.setAttribute("aria-label", "Photo lightbox");

    dlg.innerHTML = `
      <div class="lb-inner">
        <div class="lb-top">
          <span class="mono-label" id="lb-date"></span>
          <form method="dialog">
            <button type="submit" value="cancel" class="lb-control" aria-label="Close lightbox">Close</button>
          </form>
        </div>

        <div class="lb-stage">
          <button type="button" class="lb-arrow" id="lb-prev" aria-label="Previous photograph">←</button>
          <figure class="lb-figure">
            <img id="lb-img" alt="" decoding="async" />
          </figure>
          <button type="button" class="lb-arrow" id="lb-next" aria-label="Next photograph">→</button>
        </div>

        <div class="lb-foot">
          <div class="lb-meta">
            <span id="lb-settings"></span>
            <span id="lb-camera"></span>
          </div>
          <a id="lb-ext" class="lb-ext" target="_blank" rel="noopener noreferrer">View in archive ↗</a>
        </div>
      </div>
    `;

    dlg.querySelector("#lb-prev")?.addEventListener("click", () => {
      this.openLightbox((this.activeIdx - 1 + this.allPhotos.length) % this.allPhotos.length);
    });
    dlg.querySelector("#lb-next")?.addEventListener("click", () => {
      this.openLightbox((this.activeIdx + 1) % this.allPhotos.length);
    });

    dlg.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        this.openLightbox((this.activeIdx - 1 + this.allPhotos.length) % this.allPhotos.length);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        this.openLightbox((this.activeIdx + 1) % this.allPhotos.length);
      }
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

  private openLightbox(idx: number): void {
    this.activeIdx = idx;
    const photo = this.allPhotos[idx];
    const dlg = this.dialogEl;
    if (!dlg || !photo) return;

    dlg.classList.toggle("is-mono", this.isMono);

    const img = dlg.querySelector<HTMLImageElement>("#lb-img");
    const date = dlg.querySelector<HTMLElement>("#lb-date");
    const settings = dlg.querySelector<HTMLElement>("#lb-settings");
    const camera = dlg.querySelector<HTMLElement>("#lb-camera");
    const ext = dlg.querySelector<HTMLAnchorElement>("#lb-ext");

    if (img) {
      img.src = photo.fullSrc;
      img.alt = `${photo.camera} — ${photo.settings}`;
    }
    if (date) date.textContent = photo.capturedAt;
    if (settings) settings.textContent = photo.settings;
    if (camera) camera.textContent = photo.camera;
    if (ext) ext.href = photo.fullHref;

    if (!dlg.open) dlg.showModal();
  }

  disconnectedCallback(): void {
    this.mounted = false;
  }
}

export function registerPortfolioPhotos(): void {
  if (!customElements.get("portfolio-photos")) {
    customElements.define("portfolio-photos", PortfolioPhotos);
  }
}
