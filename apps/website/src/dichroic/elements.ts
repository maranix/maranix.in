import {
  mountCohesionControl,
  mountFieldWell,
  mountFilterChip,
  mountLensToggle,
  mountShaderButton,
  mountWakeSlider,
  type ChipSurfaceHandle,
  type CohesionControlHandle,
  type ComponentSurfaceHandle,
  type FieldWellHandle,
  type SliderSurfaceHandle,
} from "./component-shaders";
import { bindMassElement } from "./spring";

const registeredHandles = new Set<ComponentSurfaceHandle>();

export function syncAllDichroicElements(): void {
  registeredHandles.forEach((h) => h.sync());
}

function trackHandle<T extends ComponentSurfaceHandle>(handle: T): T {
  registeredHandles.add(handle);
  return handle;
}

/** `<dichroic-button variant="primary|secondary|warm|danger" icon disabled>` */
export class DichroicButton extends HTMLElement {
  private mounted = false;
  private btn!: HTMLButtonElement;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    const variant =
      (this.getAttribute("variant") as "primary" | "secondary" | "warm" | "danger") ?? "secondary";
    const isIcon = this.hasAttribute("icon");
    const disabled = this.hasAttribute("disabled");
    const ariaLabel = this.getAttribute("aria-label") ?? "";
    const content = this.innerHTML;

    this.innerHTML = "";
    const btn = document.createElement("button");
    btn.type = (this.getAttribute("type") as "button" | "submit" | "reset") ?? "button";
    btn.className = `comp-btn${isIcon ? " comp-btn-icon" : ""}${disabled ? " is-disabled" : ""}`;
    btn.disabled = disabled;
    if (ariaLabel) btn.setAttribute("aria-label", ariaLabel);

    const canvas = document.createElement("canvas");
    canvas.className = "comp-btn-canvas";
    canvas.setAttribute("aria-hidden", "true");
    btn.appendChild(canvas);

    if (isIcon) {
      const wrap = document.createElement("span");
      wrap.className = "comp-btn-svg";
      wrap.innerHTML = content;
      const svg = wrap.querySelector("svg");
      if (svg) {
        svg.classList.add("comp-btn-svg");
        btn.appendChild(svg);
      } else {
        btn.appendChild(wrap);
      }
    } else {
      const label = document.createElement("span");
      label.className = "comp-btn-label";
      label.innerHTML = content;
      btn.appendChild(label);
      if (!disabled) {
        const mass = bindMassElement(label, { w0: 500, w1: 740, d0: 94, d1: 114 });
        btn.addEventListener("pointerenter", () => mass.setActive(true));
        btn.addEventListener("pointerleave", () => mass.setActive(false));
      }
    }

    this.btn = btn;
    this.appendChild(btn);
    trackHandle(mountShaderButton(btn, { variant, disabled }));
  }

  get disabled(): boolean {
    return this.hasAttribute("disabled");
  }
  set disabled(val: boolean) {
    this.toggleAttribute("disabled", val);
    if (this.btn) {
      this.btn.disabled = val;
      this.btn.classList.toggle("is-disabled", val);
    }
  }
}

/** `<dichroic-toggle label="..." checked compact disabled>` */
export class DichroicToggle extends HTMLElement {
  private mounted = false;
  private _checked = false;
  private btn!: HTMLButtonElement;
  private mass: ReturnType<typeof bindMassElement> | null = null;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    this._checked = this.hasAttribute("checked");
    const compact = this.hasAttribute("compact");
    const disabled = this.hasAttribute("disabled");
    const labelText = this.getAttribute("label") ?? "";
    const ariaLabel = this.getAttribute("aria-label") ?? (labelText || "Toggle");

    this.innerHTML = "";
    const row = document.createElement(labelText ? "div" : "span");
    row.className = labelText
      ? `comp-toggle-row${disabled ? " is-disabled" : ""}`
      : "comp-toggle-inline";

    if (labelText) {
      const labelEl = document.createElement("span");
      labelEl.className = "comp-toggle-label mass-label";
      labelEl.textContent = labelText;
      row.appendChild(labelEl);
      if (!disabled) {
        this.mass = bindMassElement(labelEl, { w0: 420, w1: 700, d0: 92, d1: 110 });
      }
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `comp-toggle${compact ? " comp-toggle-compact" : ""}`;
    btn.setAttribute("role", "switch");
    btn.setAttribute("aria-checked", String(this._checked));
    btn.setAttribute("aria-label", ariaLabel);
    btn.disabled = disabled;

    const canvas = document.createElement("canvas");
    canvas.className = "comp-toggle-canvas";
    canvas.setAttribute("aria-hidden", "true");
    btn.appendChild(canvas);
    row.appendChild(btn);
    this.appendChild(row);
    this.btn = btn;

    const rootTarget = labelText ? row : btn;
    trackHandle(
      mountLensToggle(rootTarget, {
        initial: this._checked,
        disabled,
        onChange: (on) => {
          this._checked = on;
          this.toggleAttribute("checked", on);
          this.btn.setAttribute("aria-checked", String(on));
          this.mass?.setActive(on);
          this.dispatchEvent(new CustomEvent("change", { detail: { checked: on }, bubbles: true }));
        },
      }),
    );
    this.mass?.setActive(this._checked);
  }

  get checked(): boolean {
    return this._checked;
  }
}

/** `<dichroic-checkbox label="..." state="0|0.5|1" disabled>` */
export class DichroicCheckbox extends HTMLElement {
  private mounted = false;
  private _state = 0;
  private handle: CohesionControlHandle | null = null;
  private btn!: HTMLButtonElement;
  private stateTag: HTMLElement | null = null;
  private mass: ReturnType<typeof bindMassElement> | null = null;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    const rawState = this.getAttribute("state");
    this._state =
      rawState === "mixed" || rawState === "0.5"
        ? 0.5
        : rawState === "true" || rawState === "1" || this.hasAttribute("checked")
          ? 1
          : 0;
    const disabled = this.hasAttribute("disabled");
    const labelText = this.getAttribute("label") ?? "";
    const showState = this.hasAttribute("show-state");

    this.innerHTML = "";
    const row = document.createElement("div");
    row.className = `comp-choice-row${disabled ? " is-disabled" : ""}`;

    if (labelText) {
      const labelEl = document.createElement("span");
      labelEl.className = "comp-check-label mass-label";
      labelEl.textContent = labelText;
      row.appendChild(labelEl);
      if (!disabled) {
        this.mass = bindMassElement(labelEl, { w0: 420, w1: 700, d0: 92, d1: 110 });
      }
    }

    if (showState) {
      const tag = document.createElement("span");
      tag.className = "comp-check-state eyebrow";
      row.appendChild(tag);
      this.stateTag = tag;
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "comp-check";
    btn.setAttribute("role", "checkbox");
    btn.setAttribute("aria-label", labelText || "Checkbox");
    btn.disabled = disabled;

    const canvas = document.createElement("canvas");
    canvas.className = "comp-cohesion-canvas";
    canvas.setAttribute("aria-hidden", "true");
    btn.appendChild(canvas);
    row.appendChild(btn);

    this.appendChild(row);
    this.btn = btn;
    this.handle = trackHandle(
      mountCohesionControl(canvas, { initial: this._state, disabled, shape: "checkbox" }),
    );
    this.syncVisuals();

    if (!disabled) {
      row.addEventListener("click", (e) => {
        const next = this._state < 0.25 ? 0.5 : this._state < 0.75 ? 1 : 0;
        this.state = next;
        const rect = canvas.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(rect.width, 1);
        const ny = (e.clientY - rect.top) / Math.max(rect.height, 1);
        this.handle?.pulse(nx >= 0 && nx <= 1 ? nx : 0.5, ny >= 0 && ny <= 1 ? ny : 0.5);
        this.dispatchEvent(
          new CustomEvent("change", { detail: { state: this._state }, bubbles: true }),
        );
      });
    }
  }

  private syncVisuals(): void {
    const aria = this._state === 1 ? "true" : this._state === 0.5 ? "mixed" : "false";
    this.btn?.setAttribute("aria-checked", aria);
    this.mass?.setProgress(this._state);
    if (this.stateTag) {
      this.stateTag.textContent =
        this._state === 1 ? "CHECKED" : this._state === 0.5 ? "PARTIAL" : "OFF";
    }
  }

  get state(): number {
    return this._state;
  }
  set state(val: number) {
    this._state = val;
    this.setAttribute("state", String(val));
    this.handle?.setProgress(val);
    this.syncVisuals();
  }
}

/** `<dichroic-radio name="..." value="..." label="..." checked disabled>` */
export class DichroicRadio extends HTMLElement {
  private mounted = false;
  private _checked = false;
  private handle: CohesionControlHandle | null = null;
  private btn!: HTMLButtonElement;
  private mass: ReturnType<typeof bindMassElement> | null = null;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    this._checked = this.hasAttribute("checked");
    const disabled = this.hasAttribute("disabled");
    const labelText = this.getAttribute("label") ?? "";

    this.innerHTML = "";
    const row = document.createElement("div");
    row.className = `comp-choice-row${disabled ? " is-disabled" : ""}`;

    if (labelText) {
      const labelEl = document.createElement("span");
      labelEl.className = "comp-radio-label mass-label";
      labelEl.textContent = labelText;
      row.appendChild(labelEl);
      if (!disabled) {
        this.mass = bindMassElement(labelEl, { w0: 420, w1: 700, d0: 92, d1: 110 });
      }
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "comp-radio";
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", String(this._checked));
    btn.setAttribute("aria-label", labelText || "Radio");
    btn.disabled = disabled;

    const canvas = document.createElement("canvas");
    canvas.className = "comp-cohesion-canvas";
    canvas.setAttribute("aria-hidden", "true");
    btn.appendChild(canvas);
    row.appendChild(btn);

    this.appendChild(row);
    this.btn = btn;
    this.handle = trackHandle(
      mountCohesionControl(canvas, { initial: this._checked ? 1 : 0, disabled, shape: "radio" }),
    );
    this.mass?.setActive(this._checked);

    if (!disabled) {
      row.addEventListener("click", (e) => {
        const groupName = this.getAttribute("name");
        if (groupName) {
          document
            .querySelectorAll<DichroicRadio>(`dichroic-radio[name="${groupName}"]`)
            .forEach((peer) => {
              if (peer !== this) peer.checked = false;
            });
        }
        this.checked = true;
        const rect = canvas.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / Math.max(rect.width, 1);
        const ny = (e.clientY - rect.top) / Math.max(rect.height, 1);
        this.handle?.pulse(nx >= 0 && nx <= 1 ? nx : 0.5, ny >= 0 && ny <= 1 ? ny : 0.5);
        this.dispatchEvent(
          new CustomEvent("change", {
            detail: { value: this.getAttribute("value") ?? "", checked: true },
            bubbles: true,
          }),
        );
      });
    }
  }

  get checked(): boolean {
    return this._checked;
  }
  set checked(val: boolean) {
    this._checked = Boolean(val);
    this.toggleAttribute("checked", this._checked);
    this.btn?.setAttribute("aria-checked", String(this._checked));
    this.handle?.setProgress(this._checked ? 1 : 0);
    this.mass?.setActive(this._checked);
  }
}

/** `<dichroic-slider label="..." value="68" min="0" max="100" step="1" unit="%" display-scale="1" mode="dual|thermal">` */
export class DichroicSlider extends HTMLElement {
  private mounted = false;
  private _value = 50;
  private min = 0;
  private max = 100;
  private step = 1;
  private unit = "%";
  private displayScale = 1;
  private readout!: HTMLElement;
  private canvas!: HTMLCanvasElement;
  private sliderHandle: SliderSurfaceHandle | null = null;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    this.min = Number(this.getAttribute("min") ?? 0);
    this.max = Number(this.getAttribute("max") ?? 100);
    this.step = Number(this.getAttribute("step") ?? 1);
    this._value = Number(this.getAttribute("value") ?? 50);
    this.unit = this.getAttribute("unit") ?? "%";
    this.displayScale = Number(this.getAttribute("display-scale") ?? 1);
    const labelText = this.getAttribute("label") ?? "";
    const mode = this.getAttribute("mode") === "thermal" ? "thermal" : "dual";

    this.innerHTML = "";
    const row = document.createElement("div");
    row.className = "comp-slider-row";

    const meta = document.createElement("div");
    meta.className = "comp-slider-meta";

    const label = document.createElement("span");
    label.className = "eyebrow";
    label.textContent = labelText;

    const readout = document.createElement("span");
    readout.className = "comp-slider-readout tabular";
    this.readout = readout;

    meta.appendChild(label);
    meta.appendChild(readout);

    const canvas = document.createElement("canvas");
    canvas.className = "comp-slider-canvas";
    this.canvas = canvas;
    const norm = (this._value - this.min) / Math.max(this.max - this.min, 1e-5);
    canvas.setAttribute("role", "slider");
    canvas.setAttribute("tabindex", "0");
    canvas.setAttribute("aria-label", labelText || "Slider");
    canvas.setAttribute("aria-valuemin", String(this.min));
    canvas.setAttribute("aria-valuemax", String(this.max));
    canvas.setAttribute("aria-valuenow", String(this._value));

    row.appendChild(meta);
    row.appendChild(canvas);
    this.appendChild(row);

    const applyVisuals = (clampedNorm: number, rawVal: number) => {
      this._value = rawVal;
      const shown = Math.round(rawVal * this.displayScale);
      this.readout.textContent = `${shown}${this.unit}`;
      const w = Math.round(360 + clampedNorm * 420);
      const d = (88 + clampedNorm * 30).toFixed(1);
      this.readout.style.fontVariationSettings = `"wdth" ${d}, "wght" ${w}`;
      this.canvas.setAttribute("aria-valuenow", String(rawVal));
    };

    const syncFromNorm = (t: number) => {
      const clamped = Math.min(Math.max(t, 0), 1);
      const raw = this.min + (this.max - this.min) * clamped;
      const stepped = Math.round(raw / this.step) * this.step;
      const finalVal = Number(Math.min(this.max, Math.max(this.min, stepped)).toFixed(4));
      applyVisuals(clamped, finalVal);
      this.dispatchEvent(
        new CustomEvent("input", { detail: { value: this._value }, bubbles: true }),
      );
    };

    applyVisuals(norm, this._value);
    this.sliderHandle = trackHandle(
      mountWakeSlider(canvas, {
        initial: norm,
        thermal: mode === "thermal",
        onValue: syncFromNorm,
      }),
    );
  }

  get value(): number {
    return this._value;
  }
  set value(v: number) {
    const clampedVal = Math.min(this.max, Math.max(this.min, Number(v)));
    const norm = (clampedVal - this.min) / Math.max(this.max - this.min, 1e-5);
    this._value = clampedVal;
    if (this.readout && this.canvas) {
      const shown = Math.round(clampedVal * this.displayScale);
      this.readout.textContent = `${shown}${this.unit}`;
      const w = Math.round(360 + norm * 420);
      const d = (88 + norm * 30).toFixed(1);
      this.readout.style.fontVariationSettings = `"wdth" ${d}, "wght" ${w}`;
      this.canvas.setAttribute("aria-valuenow", String(clampedVal));
    }
    this.sliderHandle?.setValue(norm, true);
  }
}

/** `<dichroic-field label="..." value="..." placeholder="..." caption="..." invalid>` */
export class DichroicField extends HTMLElement {
  private mounted = false;
  private well!: FieldWellHandle;
  private group!: HTMLDivElement;
  private inputEl!: HTMLInputElement;
  private captionEl!: HTMLSpanElement;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    const labelText = this.getAttribute("label") ?? "";
    const placeholder = this.getAttribute("placeholder") ?? "";
    const value = this.getAttribute("value") ?? "";
    const caption = this.getAttribute("caption") ?? "";
    const type = this.getAttribute("type") ?? "text";

    this.innerHTML = "";
    const group = document.createElement("div");
    group.className = "comp-input-group";
    this.group = group;

    let labelMass: ReturnType<typeof bindMassElement> | null = null;
    if (labelText) {
      const label = document.createElement("label");
      label.className = "eyebrow";
      label.textContent = labelText;
      group.appendChild(label);
      labelMass = bindMassElement(label, { w0: 420, w1: 700, d0: 92, d1: 110 });
    }

    const wellWrap = document.createElement("div");
    wellWrap.className = "comp-input-well";

    const canvas = document.createElement("canvas");
    canvas.className = "comp-well-canvas";
    canvas.setAttribute("aria-hidden", "true");

    const input = document.createElement("input");
    input.className = "comp-input-el";
    input.type = type;
    input.placeholder = placeholder;
    input.value = value;
    this.inputEl = input;

    wellWrap.appendChild(canvas);
    wellWrap.appendChild(input);
    group.appendChild(wellWrap);

    const captionEl = document.createElement("span");
    captionEl.className = "comp-input-caption mass-caption";
    captionEl.textContent = caption;
    this.captionEl = captionEl;
    if (caption) group.appendChild(captionEl);

    this.appendChild(group);

    this.well = trackHandle(mountFieldWell(canvas));
    const inputMass = bindMassElement(input, { w0: 420, w1: 560, d0: 96, d1: 104 });

    input.addEventListener("pointerenter", () => this.well.setHover(true));
    input.addEventListener("pointerleave", () => this.well.setHover(false));
    input.addEventListener("pointermove", (e) => {
      const rect = wellWrap.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(rect.width, 1);
      const ny = (e.clientY - rect.top) / Math.max(rect.height, 1);
      this.well.setLightPos(nx, ny);
    });
    input.addEventListener("focus", () => {
      this.well.setFocus(true);
      labelMass?.setActive(true);
      inputMass.setActive(true);
    });
    input.addEventListener("blur", () => {
      this.well.setFocus(false);
      labelMass?.setActive(false);
      inputMass.setActive(false);
    });
    input.addEventListener("input", () => {
      const len = input.value.length;
      const nx = Math.min(0.14 + len * 0.032, 0.88);
      this.well.setLightPos(nx, 0.5);
      this.well.pulse(nx, 0.5);

      const isInvalid =
        this.hasAttribute("invalid") || (type === "email" && len > 0 && !input.value.includes("@"));
      group.classList.toggle("is-error", isInvalid);
      this.well.setError(isInvalid);

      this.dispatchEvent(
        new CustomEvent("input", {
          detail: { value: input.value, invalid: isInvalid },
          bubbles: true,
        }),
      );
    });

    if (this.hasAttribute("invalid")) {
      group.classList.add("is-error");
      this.well.setError(true);
    }
  }

  get value(): string {
    return this.inputEl?.value ?? "";
  }
  set value(v: string) {
    if (this.inputEl) this.inputEl.value = v;
  }
  setError(isErr: boolean, message?: string): void {
    this.toggleAttribute("invalid", isErr);
    this.group?.classList.toggle("is-error", isErr);
    this.well?.setError(isErr);
    if (message !== undefined && this.captionEl) this.captionEl.textContent = message;
  }
}

/** `<dichroic-chip active>Label</dichroic-chip>` */
export class DichroicChip extends HTMLElement {
  private mounted = false;
  private _active = false;
  private handle: ChipSurfaceHandle | null = null;
  private btn!: HTMLButtonElement;
  private mass: ReturnType<typeof bindMassElement> | null = null;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    this._active = this.hasAttribute("active");
    const text = this.innerHTML;
    this.innerHTML = "";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `comp-chip${this._active ? " is-active" : ""}`;
    btn.setAttribute("aria-pressed", String(this._active));

    const canvas = document.createElement("canvas");
    canvas.className = "comp-btn-canvas";
    canvas.setAttribute("aria-hidden", "true");

    const label = document.createElement("span");
    label.className = "comp-btn-label";
    label.innerHTML = text;

    btn.appendChild(canvas);
    btn.appendChild(label);
    this.appendChild(btn);
    this.btn = btn;

    this.handle = trackHandle(mountFilterChip(btn, this._active));
    this.mass = bindMassElement(label, { w0: 450, w1: 720, d0: 90, d1: 112 });
    this.mass.setActive(this._active);

    btn.addEventListener("click", () => {
      const group = this.closest("[data-chip-group]");
      if (group) {
        group.querySelectorAll<DichroicChip>("dichroic-chip").forEach((peer) => {
          peer.active = peer === this;
        });
      } else {
        this.active = !this._active;
      }
      this.dispatchEvent(
        new CustomEvent("change", { detail: { active: this._active }, bubbles: true }),
      );
    });
  }

  get active(): boolean {
    return this._active;
  }
  set active(val: boolean) {
    this._active = Boolean(val);
    this.toggleAttribute("active", this._active);
    this.btn?.classList.toggle("is-active", this._active);
    this.btn?.setAttribute("aria-pressed", String(this._active));
    this.handle?.setSelected(this._active);
    this.mass?.setActive(this._active);
  }
}

/** `<dichroic-stepper value="48" min="24" max="192" step="8" unit=" kHz">` */
export class DichroicStepper extends HTMLElement {
  private mounted = false;
  private _value = 48;

  connectedCallback(): void {
    if (this.mounted) return;
    this.mounted = true;

    const min = Number(this.getAttribute("min") ?? 0);
    const max = Number(this.getAttribute("max") ?? 100);
    const step = Number(this.getAttribute("step") ?? 1);
    const unit = this.getAttribute("unit") ?? "";
    this._value = Number(this.getAttribute("value") ?? min);

    this.innerHTML = "";
    const stepper = document.createElement("div");
    stepper.className = "comp-stepper";

    const canvas = document.createElement("canvas");
    canvas.className = "comp-well-canvas";
    canvas.setAttribute("aria-hidden", "true");

    const decBtn = document.createElement("button");
    decBtn.type = "button";
    decBtn.className = "comp-step-btn";
    decBtn.setAttribute("aria-label", "Decrease");
    decBtn.textContent = "−";

    const valEl = document.createElement("span");
    valEl.className = "comp-step-val tabular";

    const incBtn = document.createElement("button");
    incBtn.type = "button";
    incBtn.className = "comp-step-btn";
    incBtn.setAttribute("aria-label", "Increase");
    incBtn.textContent = "+";

    stepper.appendChild(canvas);
    stepper.appendChild(decBtn);
    stepper.appendChild(valEl);
    stepper.appendChild(incBtn);
    this.appendChild(stepper);

    const well = trackHandle(mountFieldWell(canvas));
    const valMass = bindMassElement(valEl, { w0: 420, w1: 740, d0: 92, d1: 114 });
    const decMass = bindMassElement(decBtn, { w0: 460, w1: 760, d0: 94, d1: 116 });
    const incMass = bindMassElement(incBtn, { w0: 460, w1: 760, d0: 94, d1: 116 });

    const sync = () => {
      valEl.textContent = `${this._value}${unit}`;
      decBtn.disabled = this._value <= min;
      incBtn.disabled = this._value >= max;
    };
    sync();

    stepper.addEventListener("pointerenter", () => well.setHover(true));
    stepper.addEventListener("pointerleave", () => well.setHover(false));
    stepper.addEventListener("pointermove", (e) => {
      const rect = stepper.getBoundingClientRect();
      well.setLightPos(
        (e.clientX - rect.left) / Math.max(rect.width, 1),
        (e.clientY - rect.top) / Math.max(rect.height, 1),
      );
    });

    const fireStep = (
      delta: number,
      originX: number,
      triggerMass: ReturnType<typeof bindMassElement>,
    ) => {
      const next = Math.min(max, Math.max(min, this._value + delta));
      if (next === this._value) return;
      this._value = next;
      sync();
      well.setLightPos(originX, 0.5);
      well.pulse(originX, 0.5);
      valMass.setActive(true);
      triggerMass.setActive(true);
      setTimeout(() => {
        valMass.setActive(false);
        triggerMass.setActive(false);
      }, 150);
      this.dispatchEvent(
        new CustomEvent("change", { detail: { value: this._value }, bubbles: true }),
      );
    };

    decBtn.addEventListener("click", () => fireStep(-step, 0.16, decMass));
    incBtn.addEventListener("click", () => fireStep(step, 0.84, incMass));
  }

  get value(): number {
    return this._value;
  }
}

export function registerDichroicElements(): void {
  const defs: [string, CustomElementConstructor][] = [
    ["dichroic-button", DichroicButton],
    ["dichroic-toggle", DichroicToggle],
    ["dichroic-checkbox", DichroicCheckbox],
    ["dichroic-radio", DichroicRadio],
    ["dichroic-slider", DichroicSlider],
    ["dichroic-field", DichroicField],
    ["dichroic-chip", DichroicChip],
    ["dichroic-stepper", DichroicStepper],
  ];
  defs.forEach(([tag, ctor]) => {
    if (!customElements.get(tag)) customElements.define(tag, ctor);
  });
}
