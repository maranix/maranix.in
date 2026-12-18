import { getCuratedPhotos, getTotalPhotoCount } from "../data/photos";
import { PROFILE } from "../data/portfolio";

export class PortfolioPhotos extends HTMLElement {
  private mounted = false;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    const photos = getCuratedPhotos(5);
    const total = getTotalPhotoCount();

    const header = document.createElement("div");
    header.className = "section-head section-head--split";

    const left = document.createElement("div");
    const kicker = document.createElement("span");
    kicker.className = "eyebrow";
    kicker.textContent = `03 · PHOTOGRAPHY · ${total} FRAMES`;

    const title = document.createElement("h2");
    title.className = "mass-section-title";
    title.textContent = "Through the Lens.";
    left.append(kicker, title);

    const cta = document.createElement("dichroic-button");
    cta.setAttribute("variant", "primary");
    cta.setAttribute("data-href", PROFILE.links.photos);
    cta.setAttribute("data-external", "true");
    cta.textContent = "Open Photos Gallery ↗";

    header.append(left, cta);

    const strip = document.createElement("div");
    strip.className = "photo-bento";

    photos.forEach((photo, idx) => {
      const link = document.createElement("a");
      link.className = idx === 0 ? "photo-frame photo-frame--lead" : "photo-frame";
      link.href = photo.fullHref;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", `View photo ${photo.id} captured on ${photo.capturedAt}`);

      const img = document.createElement("img");
      img.src = photo.previewSrc;
      img.alt = `${photo.camera} — ${photo.settings}`;
      img.loading = "lazy";
      img.decoding = "async";

      const caption = document.createElement("div");
      caption.className = "photo-exif";
      caption.innerHTML = `<span>${photo.capturedAt}</span><span>${photo.settings}</span>`;

      link.append(img, caption);
      strip.appendChild(link);
    });

    this.append(header, strip);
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
