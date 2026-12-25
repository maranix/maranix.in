import photosData from "./photos.json";

export interface PhotoItem {
  id: string;
  year: number;
  month: number; // 0 = Jan, 11 = Dec
  src: string;
  aspectRatio: number; // width / height
  camera: string;
  lens: string;
  settings: string;
  location: string;
  capturedAt: string;
}

export const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const MONTH_NAMES_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

type RawPhoto = Omit<PhotoItem, "year" | "month">;
type GroupedPhotos = Record<string, Record<string, RawPhoto[]>>;

const grouped = photosData.photos as GroupedPhotos;

function withTransform(src: string, tr: string): string {
  if (!src.startsWith("http")) return src;
  const sep = src.includes("?") ? "&" : "?";
  return `${src}${sep}tr=${tr}`;
}

export function getPreviewUrl(src: string, width = 800): string {
  const quality = width >= 1200 ? 82 : width > 640 ? 80 : 76;
  return withTransform(src, `f-auto,w-${width},q-${quality}`);
}

export function getFullUrl(src: string): string {
  return withTransform(src, "f-auto");
}

export function getYearsWithPhotos(): number[] {
  return Object.keys(grouped)
    .map(Number)
    .sort((a, b) => b - a);
}

export function getMonthsForYear(year: number): number[] {
  const months = grouped[String(year)];
  if (!months) return [];
  return Object.keys(months)
    .map(Number)
    .sort((a, b) => b - a);
}

export function getPhotosForBucket(year: number, month: number): PhotoItem[] {
  const items = grouped[String(year)]?.[String(month)] ?? [];
  return [...items].reverse().map((item) => ({
    ...item,
    year,
    month,
  }));
}

export function getPhotosForYear(year: number): PhotoItem[] {
  const months = getMonthsForYear(year);
  return months.flatMap((m) => getPhotosForBucket(year, m));
}

export function getAllPhotos(): PhotoItem[] {
  return getYearsWithPhotos().flatMap((y) => getPhotosForYear(y));
}

export function getPhotoCountForYear(year: number): number {
  const months = grouped[String(year)];
  if (!months) return 0;
  return Object.values(months).reduce((sum, items) => sum + items.length, 0);
}

export function getPhotoCountForBucket(year: number, month: number): number {
  return grouped[String(year)]?.[String(month)]?.length ?? 0;
}

export function getTotalPhotoCount(): number {
  return getYearsWithPhotos().reduce((sum, y) => sum + getPhotoCountForYear(y), 0);
}

export function findPhotoById(id: string): PhotoItem | null {
  for (const [yearKey, months] of Object.entries(grouped)) {
    for (const [monthKey, items] of Object.entries(months)) {
      const match = items.find((item) => item.id === id);
      if (match) {
        return {
          ...match,
          year: Number(yearKey),
          month: Number(monthKey),
        };
      }
    }
  }
  return null;
}

/** Formats "YYYY-MM-DD" to "Nov 13, 2026" without local timezone shift. */
export function formatPhotoDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, monthStr, dayStr] = match;
  const monthIdx = Number(monthStr) - 1;
  const monthName = MONTH_NAMES[monthIdx];
  if (!monthName) return isoDate;
  return `${monthName} ${Number(dayStr)}, ${year}`;
}

export function getPhotoAlt(photo: PhotoItem): string {
  const dateLabel = formatPhotoDate(photo.capturedAt);
  const parts = [`Photograph from ${dateLabel}`];
  if (photo.location) parts.push(photo.location);
  if (photo.settings) parts.push(photo.settings);
  else if (photo.camera) parts.push(photo.camera);
  return parts.join(" — ");
}
