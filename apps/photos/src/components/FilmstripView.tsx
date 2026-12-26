import { For, Show } from "solid-js";
import { formatPhotoDate, getPhotoAlt, getPreviewUrl, type PhotoItem } from "../data/photos";
import { prefersReducedMotion } from "@maranix/ui/kinetic";

interface FilmstripViewProps {
  photos: PhotoItem[];
  onOpenLightbox: (photo: PhotoItem) => void;
}

export function FilmstripView(props: FilmstripViewProps) {
  let stripRef: HTMLDivElement | undefined;

  const scrollByPage = (direction: -1 | 1) => {
    if (!stripRef) return;
    stripRef.scrollBy({
      left: direction * Math.round(stripRef.clientWidth * 0.72),
      behavior: prefersReducedMotion() ? "instant" : "smooth",
    });
  };

  const countLabel = () =>
    `${props.photos.length} ${props.photos.length === 1 ? "frame" : "frames"}`;

  return (
    <section class="film-strip-section" aria-label="Horizontal photograph contact strip">
      <div
        ref={(el) => {
          stripRef = el;
        }}
        class="film-strip"
      >
        <For each={props.photos}>
          {(photo, idx) => (
            <button
              type="button"
              class="film-frame"
              style={{ "--ar": String(photo.aspectRatio) }}
              aria-haspopup="dialog"
              aria-label={`Inspect photograph from ${formatPhotoDate(photo.capturedAt)}`}
              onClick={() => props.onOpenLightbox(photo)}
            >
              <span class="film-mat">
                <img
                  src={getPreviewUrl(photo.src, idx() === 0 ? 1200 : 960)}
                  alt={getPhotoAlt(photo)}
                  width={Math.round(photo.aspectRatio * 600)}
                  height={600}
                  loading={idx() === 0 ? undefined : "lazy"}
                  fetchpriority={idx() === 0 ? "high" : undefined}
                  decoding="async"
                />
              </span>
              <span class="photo-caption">
                <span class="photo-date">{formatPhotoDate(photo.capturedAt)}</span>
                <Show when={photo.settings}>
                  <span class="photo-settings">{photo.settings}</span>
                </Show>
              </span>
            </button>
          )}
        </For>
      </div>

      <div class="film-nav-bar">
        <span class="film-hint">
          {countLabel()} · Scroll horizontally or select a frame to inspect it.
        </span>
        <div class="film-arrows">
          <button
            type="button"
            class="room-arrow"
            aria-label="Scroll gallery left"
            onClick={() => scrollByPage(-1)}
          >
            ←
          </button>
          <button
            type="button"
            class="room-arrow"
            aria-label="Scroll gallery right"
            onClick={() => scrollByPage(1)}
          >
            →
          </button>
        </div>
      </div>
    </section>
  );
}
