import { initKineticWordmark, prefersReducedMotion } from "./components/kinetic";
import { registerPortfolioPhotos } from "./components/portfolio-photos";
import { registerPortfolioProjects } from "./components/portfolio-projects";
import { EDUCATION, EXPERIENCE, PROFILE, SKILLS } from "./data/portfolio";

registerPortfolioProjects();
registerPortfolioPhotos();

let toastTimer: number | undefined;

function showToast(message: string): void {
  const toast = document.getElementById("site-toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("is-open");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-open"), 1900);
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

  const ro = new ResizeObserver(() => updateLayout(false));
  ro.observe(header);
  if (document.fonts?.ready) void document.fonts.ready.then(() => updateLayout(true));
  updateLayout(true);

  menu.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((link) => {
    link.addEventListener("click", () => {
      if (menu.hasAttribute("popover") && isPopoverOpen()) menu.hidePopover();
    });
  });

  const syncDocked = () => {
    header.classList.toggle(
      "is-docked",
      header.getBoundingClientRect().top <= 1 && window.scrollY > 40,
    );
  };
  window.addEventListener("scroll", syncDocked, { passive: true });
  syncDocked();

  const navLinks = [...menu.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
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
  const tablist = document.getElementById("era-tabs");
  const stage = document.getElementById("era-stage");
  if (!tablist || !stage || EXPERIENCE.length === 0) return;

  const tabs: HTMLButtonElement[] = [];

  const renderRole = (idx: number, animate: boolean) => {
    const item = EXPERIENCE[idx];
    if (!item) return;

    tabs.forEach((btn, i) => {
      const selected = i === idx;
      btn.setAttribute("aria-selected", String(selected));
      btn.tabIndex = selected ? 0 : -1;
    });

    stage.setAttribute("aria-labelledby", tabs[idx]?.id ?? "");
    stage.innerHTML = "";

    const left = document.createElement("div");
    left.className = "era-left";

    const company = document.createElement("h3");
    company.className = "era-company";
    company.textContent = item.company;

    const role = document.createElement("p");
    role.className = "era-role";
    role.textContent = item.role;

    const meta = document.createElement("p");
    meta.className = "era-meta";
    meta.textContent = `${item.period} · ${item.location}`;

    const summary = document.createElement("p");
    summary.className = "era-summary";
    summary.textContent = item.summary;

    const stack = document.createElement("p");
    stack.className = "era-stack";
    stack.textContent = item.stack.join(" · ");

    left.append(company, role, meta, summary, stack);

    const list = document.createElement("ul");
    list.className = "era-highlights";
    for (const h of item.highlights) {
      const li = document.createElement("li");
      li.textContent = h;
      list.appendChild(li);
    }

    stage.append(left, list);

    if (animate && !prefersReducedMotion()) {
      stage.classList.remove("is-animating");
      stage.getBoundingClientRect();
      stage.classList.add("is-animating");
    }
  };

  EXPERIENCE.forEach((item, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = `era-tab-${idx}`;
    btn.className = "era-tab";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-controls", "era-stage");
    btn.setAttribute("aria-selected", String(idx === 0));
    btn.tabIndex = idx === 0 ? 0 : -1;

    const name = document.createElement("span");
    name.className = "era-tab-company";
    name.textContent = item.company;

    const period = document.createElement("span");
    period.className = "era-tab-period";
    period.textContent = item.period;

    btn.append(name, period);
    btn.addEventListener("click", () => renderRole(idx, true));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = (idx + 1) % EXPERIENCE.length;
        tabs[next]?.focus();
        renderRole(next, true);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prev = (idx - 1 + EXPERIENCE.length) % EXPERIENCE.length;
        tabs[prev]?.focus();
        renderRole(prev, true);
      }
    });

    tabs.push(btn);
    tablist.appendChild(btn);
  });

  renderRole(0, false);
}

function renderLedger(): void {
  const toolsList = document.getElementById("tools-list");
  if (toolsList) {
    for (const group of SKILLS) {
      const row = document.createElement("div");
      row.className = "cap-row";

      const key = document.createElement("span");
      key.className = "cap-row-key";
      key.textContent = group.label;

      const val = document.createElement("p");
      val.className = "cap-row-val";
      val.textContent = group.items.join(", ");

      row.append(key, val);
      toolsList.appendChild(row);
    }
  }

  const eduList = document.getElementById("edu-list");
  if (eduList) {
    for (const edu of EDUCATION) {
      const card = document.createElement("div");
      card.className = "edu-card";

      const top = document.createElement("div");
      top.className = "edu-card-top";

      const degree = document.createElement("p");
      degree.className = "edu-degree";
      degree.textContent = edu.degree;

      const year = document.createElement("span");
      year.className = "mono-label";
      year.textContent = edu.year;

      top.append(degree, year);

      const school = document.createElement("p");
      school.className = "edu-school";
      school.textContent = `${edu.school}, ${edu.location}`;

      card.append(top, school);
      eduList.appendChild(card);
    }
  }
}

function initCopyEmail(): void {
  const btn = document.getElementById("copy-email-btn");
  if (!btn) return;
  let resetTimer: number | undefined;
  btn.addEventListener("click", () => {
    const email = PROFILE.email;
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
renderLedger();
initCopyEmail();

const wordmark = document.getElementById("kinetic-wordmark");
if (wordmark) initKineticWordmark(wordmark);
