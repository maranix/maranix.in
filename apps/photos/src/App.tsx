import { createEffect, createMemo, createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { BrandMark } from "./components/BrandMark";
import { FilmstripView } from "./components/FilmstripView";
import { JustifiedGallery, type PhotoGroup } from "./components/JustifiedGallery";
import { Lightbox } from "./components/Lightbox";
import {
  findPhotoById,
  getAllPhotos,
  getMonthsForYear,
  getPhotoCountForBucket,
  getPhotoCountForYear,
  getPhotosForBucket,
  getPhotosForYear,
  getTotalPhotoCount,
  getYearsWithPhotos,
  MONTH_NAMES,
  MONTH_NAMES_FULL,
  type PhotoItem,
} from "./data/photos";
import { initKineticWordmark } from "./utils/kinetic";

type ViewMode = "grid" | "strip";

function parseUrlState(years: number[]) {
  const params = new URLSearchParams(window.location.search);
  const yearParamRaw = params.get("year");
  const monthParamRaw = params.get("month");
  const photoParam = params.get("photo");

  let year: number | null = null;
  let month: number | null = null;

  if (yearParamRaw) {
    const parsedYear = Number(yearParamRaw);
    if (years.includes(parsedYear)) {
      year = parsedYear;
      if (monthParamRaw) {
        const parsedMonth = Number(monthParamRaw) - 1;
        const months = getMonthsForYear(parsedYear);
        if (months.includes(parsedMonth)) {
          month = parsedMonth;
        }
      }
    }
  }

  const matchedPhoto = photoParam ? findPhotoById(photoParam) : null;
  return {
    year,
    month,
    photoId: matchedPhoto ? matchedPhoto.id : null,
  };
}

function buildUrl(year: number | null, month: number | null, photoId: string | null): string {
  const params = new URLSearchParams();
  if (year !== null) {
    params.set("year", String(year));
    if (month !== null) {
      params.set("month", String(month + 1));
    }
  }
  if (photoId) {
    params.set("photo", photoId);
  }
  const query = params.toString();
  return query ? `${window.location.pathname}?${query}` : window.location.pathname;
}

function formatFrameCount(count: number): string {
  return `${count} ${count === 1 ? "frame" : "frames"}`;
}

export function App() {
  const years = getYearsWithPhotos();
  const totalCount = getTotalPhotoCount();
  const yearRange =
    years.length >= 2 ? `${years[years.length - 1]}–${years[0]}` : String(years[0] ?? "");

  const initial = parseUrlState(years);

  const [selectedYear, setSelectedYear] = createSignal<number | null>(initial.year);
  const [selectedMonth, setSelectedMonth] = createSignal<number | null>(initial.month);
  const [viewMode, setViewMode] = createSignal<ViewMode>("grid");
  const [lightboxPhotoId, setLightboxPhotoId] = createSignal<string | null>(initial.photoId);
  const [toastMsg, setToastMsg] = createSignal<string | null>(null);

  let wordmarkRef: HTMLHeadingElement | undefined;
  let railRef: HTMLElement | undefined;
  let toastTimer: number | undefined;

  const showToast = (message: string) => {
    setToastMsg(message);
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => setToastMsg(null), 1900);
  };

  onCleanup(() => {
    window.clearTimeout(toastTimer);
  });

  onSettled(() => {
    const cleanups: (() => void)[] = [];

    if (wordmarkRef) {
      cleanups.push(initKineticWordmark(wordmarkRef));
    }

    if (railRef) {
      const rail = railRef;
      const syncDocked = () => {
        rail.classList.toggle(
          "is-docked",
          rail.getBoundingClientRect().top <= 1 && window.scrollY > 24,
        );
      };
      window.addEventListener("scroll", syncDocked, { passive: true });
      syncDocked();
      cleanups.push(() => window.removeEventListener("scroll", syncDocked));
    }

    return () => {
      for (const fn of cleanups) fn();
    };
  });

  createEffect(
    () => [selectedYear(), selectedMonth(), lightboxPhotoId()] as const,
    ([year, month, photoId], prev) => {
      const nextUrl = buildUrl(year, month, photoId);
      const currentUrl = `${window.location.pathname}${window.location.search}`;
      if (nextUrl === currentUrl) return;

      const lightboxToggled = prev && Boolean(prev[2]) !== Boolean(photoId);
      if (lightboxToggled) {
        window.history.pushState(null, "", nextUrl);
      } else {
        window.history.replaceState(null, "", nextUrl);
      }
    },
  );

  const handlePopState = () => {
    const next = parseUrlState(years);
    setSelectedYear(next.year);
    setSelectedMonth(next.month);
    setLightboxPhotoId(next.photoId);
  };
  window.addEventListener("popstate", handlePopState);
  onCleanup(() => window.removeEventListener("popstate", handlePopState));

  const availableMonths = createMemo(() => {
    const y = selectedYear();
    return y === null ? [] : getMonthsForYear(y);
  });

  const activePhotos = createMemo<PhotoItem[]>(() => {
    const y = selectedYear();
    const m = selectedMonth();
    if (y === null) return getAllPhotos();
    if (m === null) return getPhotosForYear(y);
    return getPhotosForBucket(y, m);
  });

  const galleryGroups = createMemo<PhotoGroup[]>(() => {
    const y = selectedYear();
    const m = selectedMonth();

    if (y === null) {
      return years.map((yr) => {
        const photos = getPhotosForYear(yr);
        return {
          key: `y-${yr}`,
          label: String(yr),
          countLabel: formatFrameCount(photos.length),
          photos,
        };
      });
    }

    if (m !== null) {
      const photos = getPhotosForBucket(y, m);
      return [
        {
          key: `y-${y}-m-${m}`,
          label: `${MONTH_NAMES_FULL[m]} ${y}`,
          countLabel: formatFrameCount(photos.length),
          photos,
        },
      ];
    }

    const photos = getPhotosForYear(y);
    return [
      {
        key: `y-${y}`,
        label: String(y),
        countLabel: formatFrameCount(photos.length),
        photos,
      },
    ];
  });

  const handleSelectYear = (year: number | null) => {
    setSelectedYear(year);
    setSelectedMonth(null);
  };

  const handleCopyLink = (photoId: string) => {
    const url = `${window.location.origin}/?photo=${encodeURIComponent(photoId)}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(url)
        .then(() => showToast("Link copied"))
        .catch(() => showToast(url));
    } else {
      showToast(url);
    }
  };

  const lightboxIndex = createMemo(() => {
    const id = lightboxPhotoId();
    if (!id) return -1;
    return activePhotos().findIndex((p) => p.id === id);
  });

  const lightboxPhoto = createMemo<PhotoItem | null>(() => {
    const idx = lightboxIndex();
    return idx >= 0 ? activePhotos()[idx] : null;
  });

  const activeFilterSummary = createMemo(() => {
    const y = selectedYear();
    const m = selectedMonth();
    const count = formatFrameCount(activePhotos().length);
    if (y === null) return `${count} · ${yearRange}`;
    if (m === null) return `${count} · ${y}`;
    return `${count} · ${MONTH_NAMES_FULL[m]} ${y}`;
  });

  return (
    <div id="top" class="archive-shell">
      <a class="skip-link" href="#main">
        Skip to photographs
      </a>
      <div class="paper-grain" aria-hidden="true" />

      <section class="masthead" aria-label="Photography archive header">
        <h1
          ref={(el) => {
            wordmarkRef = el;
          }}
          class="masthead-wordmark"
          aria-label="Photos"
        >
          <span class="k-line" data-kinetic-line>
            Photos
          </span>
        </h1>

        <div class="masthead-aside">
          <p class="masthead-sub">Light, shadow, and quiet frames.</p>
          <span class="masthead-stats">{activeFilterSummary()}</span>
        </div>
      </section>

      <header
        ref={(el) => {
          railRef = el;
        }}
        class="archive-rail"
      >
        <div class="rail-inner">
          <div class="rail-col rail-id">
            <a class="brand-mark" href="https://maranix.in" aria-label="Back to maranix.in">
              <BrandMark size={24} />
              <span class="rail-home-label">maranix.in</span>
            </a>
          </div>

          <nav class="rail-col rail-years" aria-label="Filter by year">
            <button
              type="button"
              class="rail-tab"
              aria-pressed={selectedYear() === null ? "true" : "false"}
              onClick={() => handleSelectYear(null)}
            >
              <span>All</span>
              <span class="rail-tab-count">{totalCount}</span>
            </button>
            <For each={years}>
              {(year) => (
                <button
                  type="button"
                  class="rail-tab"
                  aria-pressed={selectedYear() === year ? "true" : "false"}
                  onClick={() => handleSelectYear(year)}
                >
                  <span>{year}</span>
                  <span class="rail-tab-count">{getPhotoCountForYear(year)}</span>
                </button>
              )}
            </For>
          </nav>

          <div class="rail-col rail-tools">
            <div class="segmented-control" role="group" aria-label="Gallery layout">
              <button
                type="button"
                aria-pressed={viewMode() === "grid" ? "true" : "false"}
                onClick={() => setViewMode("grid")}
              >
                Grid
              </button>
              <button
                type="button"
                aria-pressed={viewMode() === "strip" ? "true" : "false"}
                onClick={() => setViewMode("strip")}
              >
                Strip
              </button>
            </div>
          </div>
        </div>

        <Show when={selectedYear() !== null && availableMonths().length > 1}>
          <nav class="month-rail" aria-label={`Months in ${selectedYear()}`}>
            <button
              type="button"
              class="month-tab"
              aria-pressed={selectedMonth() === null ? "true" : "false"}
              onClick={() => setSelectedMonth(null)}
            >
              <span>All</span>
              <span class="month-tab-count">{getPhotoCountForYear(selectedYear()!)}</span>
            </button>
            <For each={availableMonths()}>
              {(month) => (
                <button
                  type="button"
                  class="month-tab"
                  aria-pressed={selectedMonth() === month ? "true" : "false"}
                  onClick={() => setSelectedMonth(month)}
                >
                  <span>{MONTH_NAMES[month]}</span>
                  <span class="month-tab-count">
                    {getPhotoCountForBucket(selectedYear()!, month)}
                  </span>
                </button>
              )}
            </For>
          </nav>
        </Show>
      </header>

      <main id="main" class="archive-main">
        <Show
          when={activePhotos().length > 0}
          fallback={<p class="empty-state">No photographs in this selection yet.</p>}
        >
          <Show
            when={viewMode() === "grid"}
            fallback={
              <FilmstripView
                photos={activePhotos()}
                onOpenLightbox={(photo) => setLightboxPhotoId(photo.id)}
              />
            }
          >
            <JustifiedGallery
              groups={galleryGroups()}
              filterKey={`${selectedYear() ?? "all"}-${selectedMonth() ?? "all"}`}
              onOpenLightbox={(photo) => setLightboxPhotoId(photo.id)}
            />
          </Show>
        </Show>
      </main>

      <footer class="closing">
        <div class="closing-colophon">
          <div class="colophon-cell colophon-brand">
            <BrandMark size={28} class="rv-mark--colophon" />
            <span>© 2026 Raman Verma</span>
          </div>

          <div class="colophon-cell">
            <span class="meta-key">Location</span>
            <span>Lucknow, India</span>
          </div>

          <nav class="colophon-cell colophon-links" aria-label="Footer">
            <span class="meta-key">Elsewhere</span>
            <div class="colophon-link-row">
              <a href="https://maranix.in">Portfolio</a>
              <a href="https://github.com/maranix" target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
              <a href="https://linkedin.com/in/maranix" target="_blank" rel="noopener noreferrer">
                LinkedIn
              </a>
              <a href="https://x.com/its_maranix" target="_blank" rel="noopener noreferrer">
                X
              </a>
              <a class="colophon-up" href="#top">
                Top ↑
              </a>
            </div>
          </nav>
        </div>
      </footer>

      <Lightbox
        photo={lightboxPhoto()}
        index={lightboxIndex()}
        total={activePhotos().length}
        hasPrev={lightboxIndex() > 0}
        hasNext={lightboxIndex() >= 0 && lightboxIndex() < activePhotos().length - 1}
        onClose={() => setLightboxPhotoId(null)}
        onPrev={() => {
          const idx = lightboxIndex();
          if (idx > 0) setLightboxPhotoId(activePhotos()[idx - 1].id);
        }}
        onNext={() => {
          const idx = lightboxIndex();
          if (idx >= 0 && idx < activePhotos().length - 1) {
            setLightboxPhotoId(activePhotos()[idx + 1].id);
          }
        }}
        onCopyLink={handleCopyLink}
      />

      <div class={toastMsg() ? "toast is-open" : "toast"} role="status" aria-live="polite">
        {toastMsg() ?? ""}
      </div>
    </div>
  );
}
