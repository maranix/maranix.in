import fs from "node:fs";
import path from "node:path";
import { EDUCATION, EXPERIENCE, PROFILE, PROJECTS, SKILLS } from "./src/data/portfolio.ts";

interface RawPhoto {
  id: string;
  src: string;
  aspectRatio: number;
  camera: string;
  lens: string;
  settings: string;
  location: string;
  capturedAt: string;
}

type GroupedPhotos = Record<string, Record<string, RawPhoto[]>>;

interface PhotoPreview {
  id: string;
  previewSrc: string;
  fullSrc: string;
  fullHref: string;
  aspectRatio: number;
  camera: string;
  settings: string;
  capturedAt: string;
}

const ANALYZER_ROWS: [string, string, string][] = [
  ["@CopyWith", "copyWith()", "Missing error + out_of_sync drift warning"],
  ["@OverrideEquality", "==, hashCode", "Deep collection equality (opt-out supported)"],
  ["@OverrideToString", "toString()", "Masks fields marked with @Redact"],
  ["@Serialize", "toMap / toJson", "DateTime, Uri, Duration, BigInt, enums"],
  ["@Deserialize", "fromMap / fromJson", "Handles generics & nested models"],
  ["@Ignore", "All annotations", "Excludes a field from generated methods"],
  ["@Redact", "@OverrideToString", "Masks a sensitive field value in toString()"],
];

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function withPreviewTransform(src: string, width = 800): string {
  if (!src.startsWith("http")) return src;
  const sep = src.includes("?") ? "&" : "?";
  return `${src}${sep}tr=f-auto,w-${width},q-82`;
}

function getCuratedPhotos(rootDir: string, limit = 8): PhotoPreview[] {
  const photosPath = path.resolve(rootDir, "../photos/src/data/photos.json");
  const data = JSON.parse(fs.readFileSync(photosPath, "utf8")) as { photos: GroupedPhotos };
  const grouped = data.photos;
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
        const previewWidth = all.length === 0 ? 1200 : 800;
        all.push({
          id: item.id,
          previewSrc: withPreviewTransform(item.src, previewWidth),
          fullSrc: withPreviewTransform(item.src, 1600),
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

function renderAnalyzerPlate(): string {
  const rowsHtml = ANALYZER_ROWS.map(
    ([ann, gen, rule]) =>
      `<tr><th class="cell-mono" scope="row">${escapeHtml(ann)}</th><td class="cell-mono-sub">${escapeHtml(gen)}</td><td>${escapeHtml(rule)}</td></tr>`,
  ).join("");

  return `<div class="plate" data-plate="analyzer"><div class="plate-head"><span class="plate-caption">Annotations</span></div><div class="matrix-shell"><table class="plate-table"><caption class="sr-only">Analyzer Kit annotations and diagnostic rules</caption><thead><tr><th scope="col">Annotation</th><th scope="col">Generates / scope</th><th scope="col">Rule / behavior</th></tr></thead><tbody>${rowsHtml}</tbody></table></div></div>`;
}

function renderWorkSection(): string {
  const spreads = PROJECTS.map((project, idx) => {
    const spreadClass =
      idx % 2 === 1 ? "work-spread work-spread--stone" : "work-spread work-spread--obs";
    const plateHtml =
      project.id === "analyzer-kit"
        ? renderAnalyzerPlate()
        : '<div class="plate-placeholder" aria-hidden="true"></div>';
    const plateAttrs = project.id === "analyzer-kit" ? "" : ` data-project-id="${project.id}"`;

    const specsHtml = project.specs
      .map(
        (spec) =>
          `<div class="spread-spec-row"><dt>${escapeHtml(spec.label)}</dt><dd>${escapeHtml(spec.value)}</dd></div>`,
      )
      .join("");

    const pkgLinkHtml =
      project.packageHref && project.packageLabel
        ? `<a class="spread-link" data-drawer-pkg href="${escapeHtml(project.packageHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(project.packageLabel)} ↗</a>`
        : "";

    const categoryLabel = project.category.charAt(0).toUpperCase() + project.category.slice(1);

    return `<article id="project-${escapeHtml(project.id)}" class="${spreadClass}" aria-labelledby="title-${escapeHtml(project.id)}" data-project-meta="${escapeHtml(
      JSON.stringify({
        version: `v${project.version} · ${project.year}`,
        category: categoryLabel,
        stack: project.stack.join(" · "),
        metrics: project.metrics,
      }),
    )}"><div class="spread-grid"><div class="spread-plate"${plateAttrs}>${plateHtml}</div><div class="spread-copy"><h2 id="title-${escapeHtml(project.id)}" class="spread-title">${escapeHtml(project.title)}</h2><p class="spread-tagline">${escapeHtml(project.tagline)}</p><p class="spread-summary">${escapeHtml(project.summary)}</p><dl class="spread-specs">${specsHtml}</dl><div class="spread-actions"><button type="button" class="pill-btn spread-btn-solid" data-open-drawer="${idx}" aria-haspopup="dialog">Read case notes</button><a class="spread-link" data-drawer-repo href="${escapeHtml(project.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(project.hrefLabel)} ↗</a>${pkgLinkHtml}</div></div></div></article>`;
  }).join("");

  const archiveStrip = `<a class="archive-strip" href="${escapeHtml(PROFILE.links.github)}" target="_blank" rel="noopener noreferrer"><span class="archive-strip-title">More open-source Dart packages and tooling</span><span class="archive-strip-meta">Browse GitHub ↗</span></a>`;

  const drawer = `<dialog id="project-drawer" class="drawer-dialog" closedby="any" aria-labelledby="drawer-title"><div class="drawer-inner"><div class="drawer-top"><span class="mono-label" id="drawer-year"></span><form method="dialog"><button type="submit" value="cancel" class="drawer-close" aria-label="Close case notes">Close</button></form></div><div class="drawer-body"><h2 class="drawer-title" id="drawer-title"></h2><p class="drawer-tagline" id="drawer-tagline"></p><p class="drawer-summary" id="drawer-summary"></p><dl class="drawer-specs"><div class="drawer-spec-item"><dt>Focus</dt><dd id="drawer-category"></dd></div><div class="drawer-spec-item"><dt>Stack</dt><dd id="drawer-stack"></dd></div></dl><dl class="drawer-metrics" id="drawer-metrics"></dl></div><div class="drawer-foot"><div class="drawer-nav"><button type="button" class="pill-btn is-ghost" id="drawer-prev">← Previous</button><button type="button" class="pill-btn is-ghost" id="drawer-next">Next →</button></div><div class="drawer-links"><a id="drawer-pkg-link" class="pill-btn is-ghost" target="_blank" rel="noopener noreferrer" hidden></a><a id="drawer-link" class="pill-btn is-solid" target="_blank" rel="noopener noreferrer"></a></div></div></div></dialog>`;

  return `${spreads}${archiveStrip}${drawer}`;
}

function renderEraTabs(): string {
  return EXPERIENCE.map((item, idx) => {
    const selected = idx === 0;
    return `<button type="button" id="era-tab-${idx}" class="era-tab" role="tab" aria-controls="era-panel-${idx}" aria-selected="${selected}" tabindex="${selected ? 0 : -1}"><span class="era-tab-company">${escapeHtml(item.company)}</span><span class="era-tab-period">${escapeHtml(item.period)}</span></button>`;
  }).join("");
}

function renderEraPanels(): string {
  return EXPERIENCE.map((item, idx) => {
    const highlights = item.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("");
    const hiddenAttr = idx === 0 ? "" : " hidden";
    return `<div id="era-panel-${idx}" class="era-stage" role="tabpanel" aria-labelledby="era-tab-${idx}"${hiddenAttr}><div class="era-left"><h3 class="era-company">${escapeHtml(item.company)}</h3><p class="era-role">${escapeHtml(item.role)}</p><p class="era-meta">${escapeHtml(item.period)} · ${escapeHtml(item.location)}</p><p class="era-summary">${escapeHtml(item.summary)}</p><p class="era-stack">${escapeHtml(item.stack.join(" · "))}</p></div><ul class="era-highlights">${highlights}</ul></div>`;
  }).join("");
}

function renderSkills(): string {
  return SKILLS.map(
    (group) =>
      `<div class="cap-row"><span class="cap-row-key">${escapeHtml(group.label)}</span><p class="cap-row-val">${escapeHtml(group.items.join(", "))}</p></div>`,
  ).join("");
}

function renderEducation(): string {
  return EDUCATION.map(
    (edu) =>
      `<div class="edu-card"><div class="edu-card-top"><p class="edu-degree">${escapeHtml(edu.degree)}</p><span class="mono-label">${escapeHtml(edu.year)}</span></div><p class="edu-school">${escapeHtml(edu.school)}, ${escapeHtml(edu.location)}</p></div>`,
  ).join("");
}

function renderPhotosSection(rootDir: string): string {
  const photos = getCuratedPhotos(rootDir, 8);
  const frames = photos
    .map((photo, idx) => {
      const alt = `${photo.camera} — ${photo.settings}`;
      const width = Math.round(photo.aspectRatio * 600);
      return `<button type="button" class="film-frame" style="--ar: ${photo.aspectRatio}" aria-haspopup="dialog" aria-label="View photograph from ${escapeHtml(photo.capturedAt)}" data-photo-idx="${idx}" data-full-src="${escapeHtml(photo.fullSrc)}" data-full-href="${escapeHtml(photo.fullHref)}" data-camera="${escapeHtml(photo.camera)}"><span class="film-mat"><img src="${escapeHtml(photo.previewSrc)}" alt="${escapeHtml(alt)}" width="${width}" height="600" loading="lazy" decoding="async" /></span><span class="film-caption"><span class="film-date">${escapeHtml(photo.capturedAt)}</span><span>${escapeHtml(photo.settings)}</span></span></button>`;
    })
    .join("");

  const head = `<div class="darkroom-head"><div class="darkroom-title-wrap"><h2 id="photos-heading" class="darkroom-title">Photography</h2><p class="darkroom-sub">Light, shadow, and quiet frames.</p></div><div class="darkroom-controls"><a class="room-ext" href="${escapeHtml(PROFILE.links.photos)}" target="_blank" rel="noopener noreferrer">Full archive ↗</a></div></div>`;

  const strip = `<div class="film-strip" aria-label="Curated photograph contact strip">${frames}</div>`;

  const navBar = `<div class="film-nav-bar"><span class="film-hint">Scroll horizontally or select a frame to inspect it.</span><div class="film-arrows"><button type="button" class="room-arrow" data-strip-scroll="-1" aria-label="Scroll gallery left">←</button><button type="button" class="room-arrow" data-strip-scroll="1" aria-label="Scroll gallery right">→</button></div></div>`;

  const lightbox = `<dialog id="photo-lightbox" class="lb-dialog" closedby="any" aria-label="Photo lightbox"><div class="lb-inner"><div class="lb-top"><span class="mono-label" id="lb-date"></span><form method="dialog"><button type="submit" value="cancel" class="lb-control" aria-label="Close lightbox">Close</button></form></div><div class="lb-stage"><button type="button" class="lb-arrow" id="lb-prev" aria-label="Previous photograph">←</button><figure class="lb-figure"><img id="lb-img" alt="" decoding="async" /></figure><button type="button" class="lb-arrow" id="lb-next" aria-label="Next photograph">→</button></div><div class="lb-foot"><div class="lb-meta"><span id="lb-settings"></span><span id="lb-camera"></span></div><a id="lb-ext" class="lb-ext" target="_blank" rel="noopener noreferrer">View in archive ↗</a></div></div></dialog>`;

  return `${head}${strip}${navBar}${lightbox}`;
}

export function injectPrerenderedHtml(html: string, rootDir: string): string {
  return html
    .replace("<!-- PRERENDER:WORK -->", renderWorkSection())
    .replace("<!-- PRERENDER:ERA_TABS -->", renderEraTabs())
    .replace("<!-- PRERENDER:ERA_PANELS -->", renderEraPanels())
    .replace("<!-- PRERENDER:SKILLS -->", renderSkills())
    .replace("<!-- PRERENDER:EDUCATION -->", renderEducation())
    .replace("<!-- PRERENDER:PHOTOS -->", renderPhotosSection(rootDir));
}
