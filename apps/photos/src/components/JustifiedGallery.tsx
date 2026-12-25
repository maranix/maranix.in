import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { formatPhotoDate, getPhotoAlt, getPreviewUrl, type PhotoItem } from "../data/photos";

export interface PhotoGroup {
  key: string;
  label?: string;
  countLabel: string;
  photos: PhotoItem[];
}

interface JustifiedGalleryProps {
  groups: PhotoGroup[];
  filterKey: string;
  onOpenLightbox: (photo: PhotoItem) => void;
}

interface PackedRow {
  photos: PhotoItem[];
  height: number;
  widths: number[];
}

function packJustifiedRows(photos: PhotoItem[], containerWidth: number, gap: number): PackedRow[] {
  const n = photos.length;
  if (n === 0) return [];
  const width = Math.max(containerWidth, 260);
  const targetH = width >= 1160 ? 340 : width >= 820 ? 300 : 250;
  const maxSingleH = Math.min(targetH * 1.45, width * 0.72);

  // Prefix sums of aspect ratios for O(1) row height evaluation.
  const ars = photos.map((p) => Math.max(p.aspectRatio, 0.4));
  const prefix = Array.from({ length: n + 1 }, () => 0);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + ars[i];

  const rowHeightFor = (start: number, end: number) => {
    const count = end - start;
    const sumAr = prefix[end] - prefix[start];
    return (width - gap * (count - 1)) / sumAr;
  };

  // Optimal balanced DP partition: minimizes squared height deviation from targetH
  // so every row justifies flush to both left and right margins with no ragged tail.
  const dp = Array.from({ length: n + 1 }, () => Number.POSITIVE_INFINITY);
  const nextBreak = Array.from({ length: n + 1 }, () => n);
  dp[n] = 0;

  for (let i = n - 1; i >= 0; i--) {
    for (let j = i + 1; j <= n; j++) {
      const count = j - i;
      const h = rowHeightFor(i, j);
      // Stop adding items once the row becomes too short to read comfortably.
      if (count > 1 && h < targetH * 0.52) break;
      const ratioErr = (h - targetH) / targetH;
      const orphanPenalty = count === 1 && n > 1 ? 4 : 0;
      const cost = ratioErr * ratioErr + orphanPenalty + dp[j];
      if (cost < dp[i]) {
        dp[i] = cost;
        nextBreak[i] = j;
      }
    }
  }

  const buckets: { start: number; end: number }[] = [];
  for (let i = 0; i < n; i = nextBreak[i]) {
    buckets.push({ start: i, end: nextBreak[i] });
  }

  return buckets.map(({ start, end }) => {
    const rowPhotos = photos.slice(start, end);
    const totalGap = gap * (rowPhotos.length - 1);
    const exactH = rowHeightFor(start, end);
    const isSingle = rowPhotos.length === 1;
    const rowH = isSingle ? Math.min(exactH, maxSingleH) : exactH;

    const exactWidths = ars.slice(start, end).map((ar) => rowH * ar);
    const widths = exactWidths.map((w, i) => {
      if (!isSingle && i === exactWidths.length - 1) {
        const used = exactWidths
          .slice(0, -1)
          .reduce((acc, prevW) => acc + Math.floor(prevW * 100) / 100, 0);
        return Math.max(0, Math.floor((width - totalGap - used) * 100) / 100);
      }
      return Math.floor(w * 100) / 100;
    });

    return {
      photos: rowPhotos,
      height: Math.round(rowH),
      widths,
    };
  });
}

function getPreviewWidth(renderedWidth: number): number {
  if (renderedWidth > 620) return 1200;
  if (renderedWidth > 380) return 800;
  return 640;
}

export function JustifiedGallery(props: JustifiedGalleryProps) {
  let wrapperRef: HTMLDivElement | undefined;
  const [containerWidth, setContainerWidth] = createSignal(1200);

  onSettled(() => {
    if (!wrapperRef) return;
    const measure = () => {
      if (wrapperRef) {
        setContainerWidth(wrapperRef.clientWidth);
      }
    };
    measure();
    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry && entry.contentRect.width > 0) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    ro.observe(wrapperRef);
    return () => ro.disconnect();
  });

  const gap = createMemo(() => (containerWidth() >= 960 ? 20 : 14));

  return (
    <div
      ref={(el) => {
        wrapperRef = el;
      }}
      class="gallery-archive"
    >
      <For each={[props.filterKey]}>
        {() => (
          <For each={props.groups}>
            {(group, groupIdx) => {
              const rows = createMemo(() =>
                packJustifiedRows(group.photos, containerWidth(), gap()),
              );

              return (
                <section
                  class="year-group"
                  aria-label={group.label ? `${group.label} photographs` : "Photographs"}
                >
                  <Show when={group.label}>
                    <header class="year-group-head">
                      <h2 class="year-group-title">{group.label}</h2>
                      <span class="year-group-meta">{group.countLabel}</span>
                    </header>
                  </Show>

                  <div class="justified-rows">
                    <For each={rows()}>
                      {(row, rowIdx) => (
                        <div class="photo-row" style={{ "--row-gap": `${gap()}px` }}>
                          <For each={row.photos}>
                            {(photo, colIdx) => {
                              const frameW = () => row.widths[colIdx()];
                              const isFirstOverall = () =>
                                groupIdx() === 0 && rowIdx() === 0 && colIdx() === 0;
                              const enterDelay = () =>
                                `${Math.min((rowIdx() * 3 + colIdx()) * 35, 240)}ms`;

                              return (
                                <button
                                  type="button"
                                  class="photo-frame is-entering"
                                  style={{
                                    width: `${frameW()}px`,
                                    "--ar": String(photo.aspectRatio),
                                    "--enter-delay": enterDelay(),
                                  }}
                                  aria-haspopup="dialog"
                                  aria-label={`Inspect photograph from ${formatPhotoDate(photo.capturedAt)}`}
                                  onClick={() => props.onOpenLightbox(photo)}
                                >
                                  <span
                                    class="photo-mat"
                                    style={{
                                      height: `${row.height}px`,
                                    }}
                                  >
                                    <img
                                      src={getPreviewUrl(photo.src, getPreviewWidth(frameW()))}
                                      alt={getPhotoAlt(photo)}
                                      width={Math.round(photo.aspectRatio * 600)}
                                      height={600}
                                      loading={isFirstOverall() ? undefined : "lazy"}
                                      fetchpriority={isFirstOverall() ? "high" : undefined}
                                      decoding="async"
                                    />
                                  </span>

                                  <span class="photo-caption">
                                    <span class="photo-date">
                                      {formatPhotoDate(photo.capturedAt)}
                                    </span>
                                    <Show when={photo.settings}>
                                      <span class="photo-settings">{photo.settings}</span>
                                    </Show>
                                  </span>
                                </button>
                              );
                            }}
                          </For>
                        </div>
                      )}
                    </For>
                  </div>
                </section>
              );
            }}
          </For>
        )}
      </For>
    </div>
  );
}
