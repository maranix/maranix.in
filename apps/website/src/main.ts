import { initKineticWordmark, prefersReducedMotion } from "@maranix/ui/kinetic";

let toastTimer: number | undefined;

function showToast(message: string): void {
  const toast = document.getElementById("site-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-open");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-open"), 1900);
}

function attachDialogLightDismiss(dlg: HTMLDialogElement): void {
  dlg.addEventListener("close", () => {
    dlg.returnValue = "";
  });

  if ("closedBy" in HTMLDialogElement.prototype) return;

  const outside = (e: PointerEvent) => {
    const r = dlg.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  dlg.addEventListener("pointerdown", (e) => {
    pressedOutside = outside(e);
  });
  dlg.addEventListener("pointerup", (e) => {
    if (pressedOutside && outside(e)) dlg.close();
  });
}

function initRailNav(): void {
  const header = document.getElementById("site-header");
  const inner = header?.querySelector<HTMLElement>(".rail-inner");
  const menu = document.getElementById("site-menu");
  if (!header || !inner || !menu) return;

  const isPopoverOpen = () => {
    try {
      return menu.matches(":popover-open");
    } catch {
      return false;
    }
  };

  let lastWidth = 0;

  const updateLayout = (force = false) => {
    const isWide = header.classList.contains("is-wide");
    const width = header.getBoundingClientRect().width;
    if (!force && !isWide && width <= lastWidth) return;
    lastWidth = width;

    const wasOpen = isPopoverOpen();
    header.classList.add("is-measuring");
    menu.removeAttribute("popover");
    header.classList.add("is-wide");

    const fits = width >= 960 && inner.scrollWidth <= inner.clientWidth + 1;
    if (fits) {
      menu.removeAttribute("popover");
    } else {
      header.classList.remove("is-wide");
      menu.setAttribute("popover", "auto");
      if (wasOpen && typeof menu.showPopover === "function") {
        try {
          menu.showPopover();
        } catch {
          // Ignore if already open or unsupported
        }
      }
    }

    requestAnimationFrame(() => header.classList.remove("is-measuring"));
  };

  new ResizeObserver(() => updateLayout(false)).observe(header);
  if (document.fonts?.ready) void document.fonts.ready.then(() => updateLayout(true));
  updateLayout(true);

  const navLinks = [...menu.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
  for (const link of navLinks) {
    link.addEventListener("click", () => {
      if (menu.hasAttribute("popover") && isPopoverOpen()) menu.hidePopover();
    });
  }

  const syncDocked = () => {
    header.classList.toggle(
      "is-docked",
      header.getBoundingClientRect().top <= 1 && window.scrollY > 40,
    );
  };
  window.addEventListener("scroll", syncDocked, { passive: true });
  syncDocked();

  const sections = navLinks
    .map((a) => document.querySelector<HTMLElement>(a.getAttribute("href") ?? ""))
    .filter((el): el is HTMLElement => el !== null);

  if (sections.length > 0 && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = `#${entry.target.id}`;
          for (const a of navLinks) {
            if (a.getAttribute("href") === id) a.setAttribute("aria-current", "location");
            else a.removeAttribute("aria-current");
          }
        }
      },
      { rootMargin: "-30% 0px -55% 0px" },
    );
    for (const s of sections) observer.observe(s);
  }
}

function initEraDeck(): void {
  const tabs = [...document.querySelectorAll<HTMLButtonElement>("#era-tabs .era-tab")];
  const panels = [...document.querySelectorAll<HTMLElement>("#era-deck .era-stage")];
  if (tabs.length === 0 || panels.length === 0) return;

  const select = (idx: number, focus = false) => {
    tabs.forEach((btn, i) => {
      const selected = i === idx;
      btn.setAttribute("aria-selected", String(selected));
      btn.tabIndex = selected ? 0 : -1;
      if (selected && focus) btn.focus();
    });

    panels.forEach((panel, i) => {
      const active = i === idx;
      panel.hidden = !active;
      if (active && !prefersReducedMotion()) {
        panel.classList.remove("is-animating");
        panel.getBoundingClientRect();
        panel.classList.add("is-animating");
      }
    });
  };

  tabs.forEach((btn, idx) => {
    btn.addEventListener("click", () => select(idx));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        select((idx + 1) % tabs.length, true);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        select((idx - 1 + tabs.length) % tabs.length, true);
      }
    });
  });
}

function initProjectDrawer(): void {
  const dlg = document.getElementById("project-drawer") as HTMLDialogElement | null;
  const spreads = [...document.querySelectorAll<HTMLElement>(".work-spread[data-project-meta]")];
  if (!dlg || spreads.length === 0) return;

  attachDialogLightDismiss(dlg);

  let activeIdx = 0;
  const year = dlg.querySelector<HTMLElement>("#drawer-year");
  const title = dlg.querySelector<HTMLElement>("#drawer-title");
  const tagline = dlg.querySelector<HTMLElement>("#drawer-tagline");
  const summary = dlg.querySelector<HTMLElement>("#drawer-summary");
  const category = dlg.querySelector<HTMLElement>("#drawer-category");
  const stack = dlg.querySelector<HTMLElement>("#drawer-stack");
  const metrics = dlg.querySelector<HTMLElement>("#drawer-metrics");
  const link = dlg.querySelector<HTMLAnchorElement>("#drawer-link");
  const pkgLink = dlg.querySelector<HTMLAnchorElement>("#drawer-pkg-link");

  const open = (idx: number) => {
    const spread = spreads[idx];
    if (!spread) return;
    activeIdx = idx;

    const meta = JSON.parse(spread.dataset.projectMeta ?? "{}") as {
      version?: string;
      category?: string;
      stack?: string;
      metrics?: string[];
    };
    const repo = spread.querySelector<HTMLAnchorElement>("[data-drawer-repo]");
    const pkg = spread.querySelector<HTMLAnchorElement>("[data-drawer-pkg]");

    if (year) year.textContent = meta.version ?? "";
    if (title) title.textContent = spread.querySelector(".spread-title")?.textContent ?? "";
    if (tagline) tagline.textContent = spread.querySelector(".spread-tagline")?.textContent ?? "";
    if (summary) summary.textContent = spread.querySelector(".spread-summary")?.textContent ?? "";
    if (category) category.textContent = meta.category ?? "";
    if (stack) stack.textContent = meta.stack ?? "";

    if (metrics) {
      metrics.replaceChildren(
        ...(meta.metrics ?? []).map((m) => {
          const item = document.createElement("div");
          item.className = "drawer-metric";
          const dd = document.createElement("dd");
          dd.textContent = m;
          item.appendChild(dd);
          return item;
        }),
      );
    }

    if (pkgLink) {
      if (pkg) {
        pkgLink.href = pkg.href;
        pkgLink.textContent = pkg.textContent ?? "";
        pkgLink.hidden = false;
      } else {
        pkgLink.hidden = true;
      }
    }

    if (link && repo) {
      link.href = repo.href;
      link.textContent = repo.textContent ?? "";
      link.hidden = false;
    }

    if (!dlg.open) dlg.showModal();
  };

  document.querySelectorAll<HTMLButtonElement>("[data-open-drawer]").forEach((btn) => {
    btn.addEventListener("click", () => open(Number(btn.dataset.openDrawer)));
  });
  dlg.querySelector("#drawer-prev")?.addEventListener("click", () => {
    open((activeIdx - 1 + spreads.length) % spreads.length);
  });
  dlg.querySelector("#drawer-next")?.addEventListener("click", () => {
    open((activeIdx + 1) % spreads.length);
  });
}

function initInteractivePlates(): void {
  const work = document.getElementById("work");
  const slots = [...document.querySelectorAll<HTMLElement>(".spread-plate[data-project-id]")];
  if (!work || slots.length === 0) return;

  let loaded = false;
  let observer: IntersectionObserver | null = null;

  const load = () => {
    if (loaded) return;
    loaded = true;
    observer?.disconnect();
    observer = null;
    void import("./components/project-plates").then((plates) => {
      for (const slot of slots) {
        if (slot.dataset.projectId === "circuitry") {
          slot.replaceChildren(plates.createCircuitryPlate());
        } else if (slot.dataset.projectId === "path-manager") {
          slot.replaceChildren(plates.createPathManagerPlate());
        }
      }
    });
  };

  if (!("IntersectionObserver" in window)) {
    load();
    return;
  }

  observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) load();
    },
    { rootMargin: "800px 0px" },
  );
  observer.observe(work);
}

function initPhotoGallery(): void {
  const strip = document.querySelector<HTMLElement>("#photos .film-strip");
  const frames = [...document.querySelectorAll<HTMLButtonElement>("#photos .film-frame")];
  const dlg = document.getElementById("photo-lightbox") as HTMLDialogElement | null;

  if (strip) {
    document.querySelectorAll<HTMLButtonElement>("[data-strip-scroll]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const dir = Number(btn.dataset.stripScroll);
        strip.scrollBy({
          left: dir * Math.round(strip.clientWidth * 0.65),
          behavior: prefersReducedMotion() ? "instant" : "smooth",
        });
      });
    });
  }

  if (!dlg || frames.length === 0) return;

  attachDialogLightDismiss(dlg);

  let activeIdx = 0;
  const img = dlg.querySelector<HTMLImageElement>("#lb-img");
  const date = dlg.querySelector<HTMLElement>("#lb-date");
  const settings = dlg.querySelector<HTMLElement>("#lb-settings");
  const camera = dlg.querySelector<HTMLElement>("#lb-camera");
  const ext = dlg.querySelector<HTMLAnchorElement>("#lb-ext");

  const open = (idx: number) => {
    const frame = frames[idx];
    if (!frame) return;
    activeIdx = idx;

    const thumb = frame.querySelector("img");
    const capSpans = frame.querySelectorAll(".film-caption > span");
    if (img) {
      img.src = frame.dataset.fullSrc ?? "";
      img.alt = thumb?.alt ?? "";
    }
    if (date) date.textContent = capSpans[0]?.textContent ?? "";
    if (settings) settings.textContent = capSpans[1]?.textContent ?? "";
    if (camera) camera.textContent = frame.dataset.camera ?? "";
    if (ext) ext.href = frame.dataset.fullHref ?? "";

    if (!dlg.open) dlg.showModal();
  };

  frames.forEach((btn, idx) => {
    btn.addEventListener("click", () => open(idx));
  });
  dlg.querySelector("#lb-prev")?.addEventListener("click", () => {
    open((activeIdx - 1 + frames.length) % frames.length);
  });
  dlg.querySelector("#lb-next")?.addEventListener("click", () => {
    open((activeIdx + 1) % frames.length);
  });
  dlg.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      open((activeIdx - 1 + frames.length) % frames.length);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      open((activeIdx + 1) % frames.length);
    }
  });
}

function initCopyEmail(): void {
  const btn = document.getElementById("copy-email-btn");
  if (!btn) return;
  const email = btn.dataset.email ?? "";
  let resetTimer: number | undefined;
  btn.addEventListener("click", () => {
    const markCopied = () => {
      btn.textContent = "Copied ✓";
      showToast(`Copied ${email}`);
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        btn.textContent = "Copy email address";
      }, 2200);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(email)
        .then(markCopied)
        .catch(() => showToast(email));
    } else {
      showToast(email);
    }
  });
}

initRailNav();
initEraDeck();
initProjectDrawer();
initInteractivePlates();
initPhotoGallery();
initCopyEmail();

const wordmark = document.getElementById("kinetic-wordmark");
if (wordmark) initKineticWordmark(wordmark);
