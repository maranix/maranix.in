import photosData from "../../../photos/src/data/photos.json";
import { PROFILE } from "./portfolio";

export interface PhotoPreview {
  id: string;
  year: number;
  month: number;
  previewSrc: string;
  fullHref: string;
  aspectRatio: number;
  camera: string;
  settings: string;
  capturedAt: string;
}

type RawPhoto = {
  id: string;
  src: string;
  aspectRatio: number;
  camera: string;
  lens: string;
  settings: string;
  location: string;
  capturedAt: string;
};

type GroupedPhotos = Record<string, Record<string, RawPhoto[]>>;

const grouped = photosData.photos as GroupedPhotos;

function withPreviewTransform(src: string, width = 640): string {
  if (!src.startsWith("http")) return src;
  const sep = src.includes("?") ? "&" : "?";
  return `${src}${sep}tr=f-auto,w-${width},q-80`;
}

export function getCuratedPhotos(limit = 6): PhotoPreview[] {
  const all: PhotoPreview[] = [];
  const years = Object.keys(grouped)
    .map(Number)
    .sort((a, b) => b - a);

  for (const year of years) {
    const monthsMap = grouped[String(year)] ?? {};
    const months = Object.keys(monthsMap)
      .map(Number)
      .sort((a, b) => b - a);

    for (const month of months) {
      const items = monthsMap[String(month)] ?? [];
      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        all.push({
          id: item.id,
          year,
          month,
          previewSrc: withPreviewTransform(item.src, 640),
          fullHref: `${PROFILE.links.photos}/?photo=${encodeURIComponent(item.id)}`,
          aspectRatio: item.aspectRatio,
          camera: item.camera,
          settings: item.settings,
          capturedAt: item.capturedAt,
        });
        if (all.length >= limit) return all;
      }
    }
  }

  return all;
}

export function getTotalPhotoCount(): number {
  let count = 0;
  for (const months of Object.values(grouped)) {
    for (const items of Object.values(months)) {
      count += items.length;
    }
  }
  return count;
}
