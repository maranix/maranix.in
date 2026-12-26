import "../styles/project-plates.css";
import { prefersReducedMotion } from "@maranix/ui/kinetic";

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createPlateFrame(plateId: string, caption: string, body: HTMLElement): HTMLElement {
  const root = el("div", "plate");
  root.dataset.plate = plateId;

  const header = el("div", "plate-head");
  header.appendChild(el("span", "plate-caption", caption));

  root.append(header, body);
  return root;
}

/* --------------------------------------------------------------------------
 * Circuitry — Interactive DAG Execution Canvas
 * -------------------------------------------------------------------------- */

interface DagNodeDef {
  id: string;
  name: string;
  kind: "sync" | "async" | "trigger";
  badge: string;
  wave: 0 | 1 | 2;
  row: 0 | 1;
}

interface DagEdgeDef {
  from: string;
  to: string;
  cycle?: boolean;
}

const DAG_NODES: DagNodeDef[] = [
  { id: "config", name: "DatabaseConfig", kind: "sync", badge: "tag: prod", wave: 0, row: 0 },
  { id: "http", name: "HttpClient", kind: "async", badge: "async", wave: 1, row: 0 },
  { id: "db", name: "DatabaseService", kind: "async", badge: "async · onDispose", wave: 1, row: 1 },
  { id: "user", name: "UserService", kind: "sync", badge: "sync", wave: 2, row: 0 },
  { id: "email", name: "SendEmailAction", kind: "trigger", badge: "TriggerWire", wave: 2, row: 1 },
];

const DAG_EDGES: DagEdgeDef[] = [
  { from: "config", to: "db" },
  { from: "db", to: "user" },
  { from: "http", to: "user" },
  { from: "user", to: "email" },
  // Hypothetical invalid wire shown only in "Simulate cycle" mode (DatabaseService also takes UserService).
  { from: "user", to: "db", cycle: true },
];

type DagPhase = "validate" | "waves" | "cycle" | "dispose";

export function createCircuitryPlate(): HTMLElement {
  const wrap = el("div", "dag-studio");

  const toolbar = el("div", "plate-toolbar");
  const phaseGroup = el("div", "phase-pills");
  phaseGroup.setAttribute("role", "group");
  phaseGroup.setAttribute("aria-label", "Circuitry lifecycle stage");

  const phases: { id: DagPhase; label: string }[] = [
    { id: "validate", label: "Validate" },
    { id: "waves", label: "Run waves" },
    { id: "cycle", label: "Simulate cycle" },
    { id: "dispose", label: "Dispose" },
  ];

  const canvas = el("div", "dag-canvas");
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "dag-edges");
  svg.setAttribute("aria-hidden", "true");

  const defs = document.createElementNS(svgNS, "defs");
  // userSpaceOnUse + refX=2 on an 8px arrow keeps the flat stroke butt concealed inside the
  // triangle body while placing the needle tip at exact distance +6px along the path tangent.
  const ARROW_LEAD = 6;
  const makeMarker = (id: string, cls: string) => {
    const m = document.createElementNS(svgNS, "marker");
    m.setAttribute("id", id);
    m.setAttribute("viewBox", "0 0 8 8");
    m.setAttribute("refX", "2");
    m.setAttribute("refY", "4");
    m.setAttribute("markerUnits", "userSpaceOnUse");
    m.setAttribute("markerWidth", "8");
    m.setAttribute("markerHeight", "8");
    m.setAttribute("orient", "auto");
    const p = document.createElementNS(svgNS, "path");
    p.setAttribute("d", "M 0 0.75 L 8 4 L 0 7.25 z");
    p.setAttribute("class", cls);
    m.appendChild(p);
    return m;
  };
  defs.append(
    makeMarker("arrow-base", "dag-arrow-base"),
    makeMarker("arrow-ok", "dag-arrow-ok"),
    makeMarker("arrow-cycle", "dag-arrow-cycle"),
    makeMarker("arrow-dispose", "dag-arrow-dispose"),
    makeMarker("arrow-focus", "dag-arrow-focus"),
  );
  svg.appendChild(defs);

  const grid = el("div", "dag-grid");

  const colLabels = [
    { wave: 0, title: "Wave 0", sub: "sync root" },
    { wave: 1, title: "Wave 1", sub: "parallel async" },
    { wave: 2, title: "Wave 2", sub: "leaves + trigger" },
  ];

  const nodeEls = new Map<string, HTMLButtonElement>();
  const edgePaths = new Map<string, SVGPathElement>();
  const colEls: HTMLElement[] = [];

  for (const c of colLabels) {
    const col = el("div", "dag-col");
    col.dataset.wave = String(c.wave);
    const colHead = el("div", "dag-col-head");
    colHead.append(el("span", "dag-col-title", c.title), el("span", "dag-col-sub", c.sub));
    col.appendChild(colHead);

    const slots = el("div", "dag-col-nodes");
    for (const n of DAG_NODES.filter((item) => item.wave === c.wave)) {
      const btn = el("button", `dag-card is-${n.kind}`);
      btn.type = "button";
      btn.dataset.nodeId = n.id;

      const top = el("span", "dag-card-top");
      const dot = el("span", "dag-state-dot");
      dot.setAttribute("aria-hidden", "true");
      top.append(dot, el("span", "dag-card-badge", n.badge));

      const title = el("span", "dag-card-name", n.name);
      btn.append(top, title);
      nodeEls.set(n.id, btn);
      slots.appendChild(btn);
    }

    col.appendChild(slots);
    colEls.push(col);
    grid.appendChild(col);
  }

  for (const edge of DAG_EDGES) {
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("class", edge.cycle ? "dag-path is-cycle-edge" : "dag-path");
    path.setAttribute("fill", "none");
    path.setAttribute("marker-end", edge.cycle ? "url(#arrow-cycle)" : "url(#arrow-base)");
    svg.appendChild(path);
    edgePaths.set(`${edge.from}->${edge.to}`, path);
  }

  const cycleNote = el(
    "span",
    "dag-cycle-note",
    "Hypothetical wire: DatabaseService takes UserService",
  );
  cycleNote.hidden = true;
  canvas.append(svg, grid, cycleNote);

  const readout = el("div", "plate-readout");
  const statusPill = el("span", "readout-status");
  const statusText = el("span", "readout-text");
  readout.append(statusPill, statusText);

  let phase: DagPhase = "waves";
  let selectedId: string | null = null;
  let waveStep = 2;
  let stepTimers: number[] = [];

  const clearTimers = () => {
    for (const id of stepTimers) window.clearTimeout(id);
    stepTimers = [];
  };

  const getUpstream = (id: string): Set<string> => {
    const visited = new Set<string>();
    const walk = (curr: string) => {
      for (const e of DAG_EDGES) {
        if (!e.cycle && e.to === curr && !visited.has(e.from)) {
          visited.add(e.from);
          walk(e.from);
        }
      }
    };
    walk(id);
    return visited;
  };

  const getDownstream = (id: string): Set<string> => {
    const visited = new Set<string>();
    const walk = (curr: string) => {
      for (const e of DAG_EDGES) {
        if (!e.cycle && e.from === curr && !visited.has(e.to)) {
          visited.add(e.to);
          walk(e.to);
        }
      }
    };
    walk(id);
    return visited;
  };

  const drawEdges = () => {
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    if (cw === 0 || ch === 0) return;

    const rect = canvas.getBoundingClientRect();
    // .dag-edges is positioned inside the padding box, so subtract clientLeft/clientTop.
    const originX = rect.left + canvas.clientLeft;
    const originY = rect.top + canvas.clientTop;

    svg.setAttribute("viewBox", `0 0 ${cw} ${ch}`);
    svg.setAttribute("width", String(cw));
    svg.setAttribute("height", String(ch));
    svg.setAttribute("shape-rendering", "geometricPrecision");

    const isStacked = window.matchMedia("(max-width: 620px)").matches;

    const bezierH = (sx: number, sy: number, tx: number, ty: number) => {
      const endX = tx - ARROW_LEAD;
      const dx = Math.max(8, (endX - sx) * 0.48);
      return `M ${sx} ${sy} C ${sx + dx} ${sy}, ${endX - dx} ${ty}, ${endX} ${ty}`;
    };

    const bezierHRev = (sx: number, sy: number, tx: number, ty: number) => {
      const endX = tx + ARROW_LEAD;
      const dx = Math.max(8, (sx - endX) * 0.48);
      return `M ${sx} ${sy} C ${sx - dx} ${sy}, ${endX + dx} ${ty}, ${endX} ${ty}`;
    };

    const orthoLeft = (sx: number, sy: number, tx: number, ty: number, lane: number) => {
      const endX = tx - ARROW_LEAD;
      const r = Math.min(5, Math.abs(ty - sy) * 0.4, Math.max(0, sx - lane - 1));
      const dir = ty >= sy ? 1 : -1;
      return [
        `M ${sx} ${sy}`,
        `L ${lane + r} ${sy}`,
        `Q ${lane} ${sy} ${lane} ${sy + dir * r}`,
        `L ${lane} ${ty - dir * r}`,
        `Q ${lane} ${ty} ${lane + r} ${ty}`,
        `L ${endX} ${ty}`,
      ].join(" ");
    };

    for (const edge of DAG_EDGES) {
      const pathEl = edgePaths.get(`${edge.from}->${edge.to}`);
      const aEl = nodeEls.get(edge.from);
      const bEl = nodeEls.get(edge.to);
      const aDef = DAG_NODES.find((x) => x.id === edge.from);
      const bDef = DAG_NODES.find((x) => x.id === edge.to);
      if (!pathEl || !aEl || !bEl || !aDef || !bDef) continue;

      const a = aEl.getBoundingClientRect();
      const b = bEl.getBoundingClientRect();

      let d = "";
      if (isStacked) {
        if (aDef.wave === bDef.wave && b.top > a.bottom) {
          const cx = a.left - originX + a.width * 0.5;
          d = `M ${cx} ${a.bottom - originY} L ${cx} ${b.top - originY - ARROW_LEAD}`;
        } else {
          const sx = a.left - originX;
          const tx = b.left - originX;
          const sy =
            a.top - originY + a.height * (edge.cycle ? 0.68 : edge.from === "db" ? 0.36 : 0.5);
          const ty =
            b.top -
            originY +
            b.height *
              (edge.cycle
                ? 0.68
                : edge.to === "user" && edge.from === "http"
                  ? 0.32
                  : edge.to === "user"
                    ? 0.56
                    : 0.5);
          const lane = edge.cycle
            ? 7
            : edge.from === "config"
              ? 14
              : edge.from === "http"
                ? 21
                : 28;
          d = orthoLeft(sx, sy, tx, ty, lane);
        }
      } else if (edge.cycle) {
        // Strictly lower, non-crossing horizontal return lane from UserService back to DatabaseService.
        const sx = a.left - originX;
        const sy = a.top - originY + a.height * 0.8;
        const tx = b.right - originX;
        const ty = b.top - originY + b.height * 0.72;
        d = bezierHRev(sx, sy, tx, ty);
      } else if (aDef.wave === bDef.wave) {
        const cx = a.left - originX + a.width * 0.5;
        const sy = a.bottom - originY;
        const ty = b.top - originY - ARROW_LEAD;
        d = `M ${cx} ${sy} L ${cx} ${ty}`;
      } else if (edge.from === "http" && edge.to === "user") {
        // Straight level wire across the upper lane between HttpClient and UserService.
        const y = a.top - originY + a.height * 0.32;
        d = `M ${a.right - originX} ${y} L ${b.left - originX - ARROW_LEAD} ${y}`;
      } else if (edge.from === "db" && edge.to === "user") {
        // Upper diagonal lane leaving DatabaseService and entering UserService above the cycle lane.
        const sx = a.right - originX;
        const sy = a.top - originY + a.height * 0.36;
        const tx = b.left - originX;
        const ty = b.top - originY + b.height * 0.54;
        d = bezierH(sx, sy, tx, ty);
      } else {
        const sx = a.right - originX;
        const sy = a.top - originY + a.height * 0.5;
        const tx = b.left - originX;
        const ty = b.top - originY + b.height * 0.5;
        d = bezierH(sx, sy, tx, ty);
      }

      pathEl.setAttribute("d", d);
    }
  };

  const syncState = () => {
    canvas.dataset.phase = phase;

    const phaseButtons = [...phaseGroup.querySelectorAll<HTMLButtonElement>("button")];
    phaseButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.phase === phase));
    });

    const upstream = selectedId ? getUpstream(selectedId) : new Set<string>();
    const downstream = selectedId ? getDownstream(selectedId) : new Set<string>();

    colEls.forEach((col, i) => {
      const isCurrentWave =
        (phase === "waves" && i === waveStep) || (phase === "dispose" && i === waveStep);
      col.classList.toggle("is-wave-active", isCurrentWave);
    });

    cycleNote.hidden = phase !== "cycle";

    for (const n of DAG_NODES) {
      const btn = nodeEls.get(n.id);
      if (!btn) continue;
      btn.classList.remove(
        "is-ready",
        "is-running",
        "is-disposed",
        "is-cycle",
        "is-selected",
        "is-related",
        "is-dim",
      );

      const isSelected = selectedId === n.id;
      btn.setAttribute("aria-pressed", String(isSelected));
      if (selectedId) {
        if (isSelected) btn.classList.add("is-selected");
        else if (upstream.has(n.id) || downstream.has(n.id)) btn.classList.add("is-related");
        else btn.classList.add("is-dim");
      }

      if (phase === "waves") {
        if (n.wave < waveStep || (waveStep === 2 && n.wave <= 2)) btn.classList.add("is-ready");
        else if (n.wave === waveStep) btn.classList.add("is-running");
      } else if (phase === "dispose") {
        if (n.wave > waveStep) btn.classList.add("is-disposed");
        else if (n.wave === waveStep) btn.classList.add("is-running");
      } else if (phase === "cycle") {
        if (n.id === "db" || n.id === "user") {
          btn.classList.add("is-cycle");
        } else {
          btn.classList.add("is-dim");
        }
      }
    }

    for (const edge of DAG_EDGES) {
      const pathEl = edgePaths.get(`${edge.from}->${edge.to}`);
      if (!pathEl) continue;

      pathEl.classList.remove("is-lit", "is-dispose", "is-focus", "is-hidden");

      if (edge.cycle) {
        pathEl.classList.toggle("is-hidden", phase !== "cycle");
        pathEl.setAttribute("marker-end", "url(#arrow-cycle)");
        continue;
      }

      if (phase === "cycle") {
        if (edge.from === "db" && edge.to === "user") {
          pathEl.classList.add("is-lit");
          pathEl.setAttribute("marker-end", "url(#arrow-cycle)");
          pathEl.style.opacity = "1";
        } else {
          pathEl.setAttribute("marker-end", "url(#arrow-base)");
          pathEl.style.opacity = "0.2";
        }
        continue;
      }

      pathEl.style.opacity = "";

      const relFocus =
        selectedId !== null &&
        (edge.from === selectedId ||
          edge.to === selectedId ||
          (upstream.has(edge.from) && upstream.has(edge.to)) ||
          (downstream.has(edge.from) && downstream.has(edge.to)));

      if (relFocus) {
        pathEl.classList.add("is-focus");
        pathEl.setAttribute("marker-end", "url(#arrow-focus)");
      } else if (phase === "waves") {
        const targetNode = DAG_NODES.find((x) => x.id === edge.to);
        const lit = targetNode ? targetNode.wave <= waveStep : false;
        pathEl.classList.toggle("is-lit", lit);
        pathEl.setAttribute("marker-end", lit ? "url(#arrow-ok)" : "url(#arrow-base)");
      } else if (phase === "dispose") {
        const sourceNode = DAG_NODES.find((x) => x.id === edge.from);
        const lit = sourceNode ? sourceNode.wave >= waveStep : false;
        pathEl.classList.toggle("is-dispose", lit);
        pathEl.setAttribute("marker-end", lit ? "url(#arrow-dispose)" : "url(#arrow-base)");
      } else {
        pathEl.setAttribute("marker-end", "url(#arrow-base)");
      }
    }

    if (selectedId) {
      const node = DAG_NODES.find((x) => x.id === selectedId);
      const deps = [...upstream];
      const rev = [...downstream];
      statusPill.className = "readout-status is-focus";
      statusPill.textContent = node?.name ?? "";
      statusText.textContent = `deps: [${deps.length ? deps.join(", ") : "none"}] · dependents: [${rev.length ? rev.join(", ") : "none"}]`;
    } else if (phase === "validate") {
      statusPill.className = "readout-status is-ok";
      statusPill.textContent = "Validated";
      statusText.textContent =
        "Circuit.build() checked 5 wires: 0 missing, 0 duplicates, 0 cycles.";
    } else if (phase === "waves") {
      statusPill.className = "readout-status is-ok";
      statusPill.textContent = waveStep === 2 ? "Ready" : `Wave ${waveStep}`;
      statusText.textContent =
        waveStep === 0
          ? "Wave 0: registering synchronous tagged root (DatabaseConfig)."
          : waveStep === 1
            ? "Wave 1: HttpClient and DatabaseService initialize in parallel via Future.wait."
            : "Wave 2: UserService wired; SendEmailAction retained as lazy TriggerWire.";
    } else if (phase === "cycle") {
      statusPill.className = "readout-status is-err";
      statusPill.textContent = "Simulated cycle";
      statusText.textContent =
        "If DatabaseService also takes UserService, Circuit.build() throws CircularDependencyException: DatabaseService → UserService → DatabaseService. TriggerWire is unaffected.";
    } else {
      statusPill.className = "readout-status is-warn";
      statusPill.textContent = waveStep === 0 ? "Disposed" : "Teardown";
      statusText.textContent =
        waveStep === 2
          ? "Disposing Wave 2 leaves first before closing shared services."
          : waveStep === 1
            ? "Disposing Wave 1: awaiting onDispose callbacks concurrently."
            : "All 5 wires torn down cleanly from leaves to roots.";
    }
  };

  const runSequence = (targetPhase: DagPhase) => {
    clearTimers();
    selectedId = null;
    phase = targetPhase;

    if (targetPhase === "waves" && !prefersReducedMotion()) {
      waveStep = 0;
      syncState();
      stepTimers.push(
        window.setTimeout(() => {
          waveStep = 1;
          syncState();
        }, 420),
        window.setTimeout(() => {
          waveStep = 2;
          syncState();
        }, 920),
      );
    } else if (targetPhase === "dispose" && !prefersReducedMotion()) {
      waveStep = 2;
      syncState();
      stepTimers.push(
        window.setTimeout(() => {
          waveStep = 1;
          syncState();
        }, 420),
        window.setTimeout(() => {
          waveStep = 0;
          syncState();
        }, 920),
      );
    } else {
      waveStep = targetPhase === "dispose" ? 0 : 2;
      syncState();
    }
  };

  for (const p of phases) {
    const btn = el("button", "phase-pill", p.label);
    btn.type = "button";
    btn.dataset.phase = p.id;
    btn.setAttribute("aria-pressed", String(p.id === phase));
    btn.addEventListener("click", () => runSequence(p.id));
    phaseGroup.appendChild(btn);
  }

  for (const n of DAG_NODES) {
    const btn = nodeEls.get(n.id);
    btn?.addEventListener("click", () => {
      clearTimers();
      selectedId = selectedId === n.id ? null : n.id;
      syncState();
    });
  }

  toolbar.append(phaseGroup, el("span", "toolbar-hint", "Select a node to trace edges"));
  wrap.append(toolbar, canvas, readout);

  const ro = new ResizeObserver(() => drawEdges());
  ro.observe(canvas);
  if (document.fonts?.ready) {
    void document.fonts.ready.then(() => drawEdges());
  }

  requestAnimationFrame(() => {
    drawEdges();
    syncState();
  });

  return createPlateFrame("circuitry", "DAG lifecycle", wrap);
}

/* --------------------------------------------------------------------------
 * Analyzer Kit — Annotations Reference Table
 * -------------------------------------------------------------------------- */

export function createAnalyzerPlate(): HTMLElement {
  const wrap = el("div", "matrix-shell");
  const table = el("table", "plate-table");
  table.appendChild(el("caption", "sr-only", "Analyzer Kit annotations and diagnostic rules"));

  const thead = el("thead");
  const hr = el("tr");
  for (const h of ["Annotation", "Generates / scope", "Rule / behavior"]) {
    const th = el("th", "", h);
    th.scope = "col";
    hr.appendChild(th);
  }
  thead.appendChild(hr);

  const tbody = el("tbody");
  const rows: [string, string, string][] = [
    ["@CopyWith", "copyWith()", "Missing error + out_of_sync drift warning"],
    ["@OverrideEquality", "==, hashCode", "Deep collection equality (opt-out supported)"],
    ["@OverrideToString", "toString()", "Masks fields marked with @Redact"],
    ["@Serialize", "toMap / toJson", "DateTime, Uri, Duration, BigInt, enums"],
    ["@Deserialize", "fromMap / fromJson", "Handles generics & nested models"],
    ["@Ignore", "All annotations", "Excludes a field from generated methods"],
    ["@Redact", "@OverrideToString", "Masks a sensitive field value in toString()"],
  ];

  for (const [ann, gen, rule] of rows) {
    const tr = el("tr");
    const th = el("th", "cell-mono", ann);
    th.scope = "row";
    tr.append(th, el("td", "cell-mono-sub", gen), el("td", "", rule));
    tbody.appendChild(tr);
  }

  table.append(thead, tbody);
  wrap.appendChild(table);

  return createPlateFrame("analyzer", "Annotations", wrap);
}

/* --------------------------------------------------------------------------
 * Path Manager — Interactive Native FFI Bridge Explorer
 * -------------------------------------------------------------------------- */

interface PlatformSpec {
  id: string;
  label: string;
  minOs: string;
  pkg: string;
  interop: string;
  nativeApi: string;
  supportDir: string;
  cacheDir: string;
  downloadsDir: string;
  caps: { name: string; supported: boolean }[];
}

const PLATFORMS: PlatformSpec[] = [
  {
    id: "android",
    label: "Android",
    minOs: "API 21+",
    pkg: "path_manager_android",
    interop: "package:jni (JNI via FFI)",
    nativeApi: "Context · StatFs",
    supportDir: "Internal app files directory",
    cacheDir: "Internal app cache directory",
    downloadsDir: "External / app downloads directory",
    caps: [
      { name: "Sync getters", supported: true },
      { name: "Disk space", supported: true },
      { name: "External storage", supported: true },
      { name: "Desktop/media", supported: false },
      { name: "Backup flag", supported: false },
    ],
  },
  {
    id: "ios",
    label: "iOS",
    minOs: "iOS 13.0+",
    pkg: "path_manager_foundation",
    interop: "package:objective_c (ObjC FFI)",
    nativeApi: "NSFileManager · NSURL",
    supportDir: "App container Library/Application Support",
    cacheDir: "App container Library/Caches",
    downloadsDir: "Not available on iOS",
    caps: [
      { name: "Sync getters", supported: true },
      { name: "Disk space", supported: true },
      { name: "External storage", supported: false },
      { name: "Desktop/media", supported: false },
      { name: "Backup flag", supported: true },
    ],
  },
  {
    id: "macos",
    label: "macOS",
    minOs: "macOS 10.15+",
    pkg: "path_manager_foundation",
    interop: "package:objective_c (ObjC FFI)",
    nativeApi: "NSFileManager · NSURL",
    supportDir: "~/Library/Application Support/<bundle-id>",
    cacheDir: "~/Library/Caches/<bundle-id>",
    downloadsDir: "~/Downloads",
    caps: [
      { name: "Sync getters", supported: true },
      { name: "Disk space", supported: true },
      { name: "External storage", supported: false },
      { name: "Desktop/media", supported: true },
      { name: "Backup flag", supported: true },
    ],
  },
  {
    id: "linux",
    label: "Linux",
    minOs: "Any distro",
    pkg: "path_manager_linux",
    interop: "package:xdg_directories",
    nativeApi: "XDG Base Directory · GApplication",
    supportDir: "$XDG_DATA_HOME/<app-id>",
    cacheDir: "$XDG_CACHE_HOME/<app-id>",
    downloadsDir: "$XDG_DOWNLOAD_DIR",
    caps: [
      { name: "Sync getters", supported: true },
      { name: "Disk space", supported: true },
      { name: "External storage", supported: false },
      { name: "Desktop/media", supported: true },
      { name: "Backup flag", supported: false },
    ],
  },
  {
    id: "windows",
    label: "Windows",
    minOs: "Windows 10+",
    pkg: "path_manager_windows",
    interop: "package:win32 (Win32 FFI)",
    nativeApi: "SHGetKnownFolderPath",
    supportDir: "%APPDATA%\\<company>\\<product>",
    cacheDir: "%LOCALAPPDATA%\\<company>\\<product>",
    downloadsDir: "%USERPROFILE%\\Downloads",
    caps: [
      { name: "Sync getters", supported: true },
      { name: "Disk space", supported: true },
      { name: "External storage", supported: false },
      { name: "Desktop/media", supported: true },
      { name: "Backup flag", supported: false },
    ],
  },
];

export function createPathManagerPlate(): HTMLElement {
  const wrap = el("div", "pm-wrap");

  const osBar = el("div", "phase-pills pm-os-bar");
  osBar.setAttribute("role", "group");
  osBar.setAttribute("aria-label", "Target platform");

  const stack = el("div", "bridge-stack");

  const dartCard = el("div", "bridge-tier is-dart");
  dartCard.append(
    el("span", "bridge-kicker", "Dart facade · sync + async"),
    el("span", "bridge-title", "PathManager"),
    el("span", "bridge-sub", "path_manager 1.0.0 · path_manager_platform_interface"),
  );

  const hop = el("div", "bridge-hop");
  const hopMain = el("div", "bridge-hop-main");
  hopMain.append(el("span", "hop-arrow", "↓"), el("span", "hop-label", "Direct FFI / native call"));
  hop.appendChild(hopMain);

  const nativeCard = el("div", "bridge-tier is-native");
  const nativeKicker = el("span", "bridge-kicker");
  const nativeTitle = el("span", "bridge-title");
  const nativeSub = el("span", "bridge-sub");
  nativeCard.append(nativeKicker, nativeTitle, nativeSub);

  stack.append(dartCard, hop, nativeCard);

  const paths = el("dl", "pm-paths");
  const makePathRow = (label: string) => {
    const row = el("div", "pm-path-row");
    const dt = el("dt", "", label);
    const dd = el("dd");
    row.append(dt, dd);
    paths.appendChild(row);
    return dd;
  };
  const supDd = makePathRow("Support");
  const cacheDd = makePathRow("Cache");
  const dlDd = makePathRow("Downloads");

  const capStrip = el("ul", "pm-caps");
  capStrip.setAttribute("aria-label", "Platform capabilities");

  let activeId = "android";
  const buttons: HTMLButtonElement[] = [];

  const renderPlatform = (id: string) => {
    activeId = id;
    const spec = PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[0];
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.os === activeId)));

    nativeKicker.textContent = `${spec.label} · ${spec.minOs}`;
    nativeTitle.textContent = spec.pkg;
    nativeSub.textContent = `${spec.interop} → ${spec.nativeApi}`;

    supDd.textContent = spec.supportDir;
    cacheDd.textContent = spec.cacheDir;
    dlDd.textContent = spec.downloadsDir;
    dlDd.classList.toggle("is-muted", spec.id === "ios");

    capStrip.innerHTML = "";
    for (const c of spec.caps) {
      const li = el("li", c.supported ? "pm-cap is-yes" : "pm-cap is-no");
      const mark = el("span", "pm-cap-mark", c.supported ? "✓" : "—");
      mark.setAttribute("aria-hidden", "true");
      li.append(mark, document.createTextNode(c.name));
      capStrip.appendChild(li);
    }
  };

  for (const p of PLATFORMS) {
    const btn = el("button", "phase-pill", p.label);
    btn.type = "button";
    btn.dataset.os = p.id;
    btn.setAttribute("aria-pressed", String(p.id === activeId));
    btn.addEventListener("click", () => renderPlatform(p.id));
    buttons.push(btn);
    osBar.appendChild(btn);
  }

  wrap.append(osBar, stack, paths, capStrip);
  renderPlatform(activeId);

  return createPlateFrame("path-manager", "FFI native bridge", wrap);
}
