import { getCuratedPhotos, getTotalPhotoCount } from "../data/photos";
import { PROFILE } from "../data/portfolio";

export class PortfolioPhotos extends HTMLElement {
  private mounted = false;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    const photos = getCuratedPhotos(5);
    const total = getTotalPhotoCount();

    const plate = document.createElement("div");
    plate.className = "optical-plate optical-plate--banner";
    plate.setAttribute("data-optical-mode", "field");

    const title = document.createElement("h2");
    title.className = "optical-plate-title";
    title.setAttribute("data-dichroic-reactive", "");
    title.textContent = "Through the Lens";

    plate.append(title);

    const subbar = document.createElement("div");
    subbar.className = "photos-subbar";

    const count = document.createElement("span");
    count.className = "eyebrow tabular";
    count.textContent = `PHOTOGRAPHY · ${total} FRAMES`;

    const cta = document.createElement("a");
    cta.className = "d-pill d-pill--primary";
    cta.href = PROFILE.links.photos;
    cta.target = "_blank";
    cta.rel = "noopener noreferrer";
    cta.textContent = "Open Photos Gallery ↗";

    subbar.append(count, cta);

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

    this.append(plate, subbar, strip);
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
