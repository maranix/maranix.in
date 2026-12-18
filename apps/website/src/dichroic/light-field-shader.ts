import { SpringValue, scheduleMotion } from "./spring";
import { isDarkTheme, onThemeChange } from "./theme";

export const VERTEX_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}
`;

export const SHARED_COLOR_GLSL = `
vec3 srgbToLin(vec3 c) { return pow(max(c, 0.0), vec3(2.2)); }
vec3 linToSrgb(vec3 c) { return pow(max(c, 0.0), vec3(1.0 / 2.2)); }

vec3 linSrgbToOklab(vec3 c) {
  float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
  float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
  float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
  float l_ = pow(max(l, 0.0), 1.0 / 3.0);
  float m_ = pow(max(m, 0.0), 1.0 / 3.0);
  float s_ = pow(max(s, 0.0), 1.0 / 3.0);
  return vec3(
    0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
    1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
    0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_
  );
}

vec3 oklabToLinSrgb(vec3 c) {
  float l_ = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m_ = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s_ = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  float l = l_ * l_ * l_;
  float m = m_ * m_ * m_;
  float s = s_ * s_ * s_;
  return max(vec3(
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  ), 0.0);
}

float edgeVignette(vec2 res) {
  vec2 norm = (gl_FragCoord.xy / max(res, vec2(1.0))) * 2.0 - 1.0;
  float edgeDist = length(max(abs(norm) - vec2(0.76), 0.0)) / 0.24;
  return 1.0 - smoothstep(0.0, 1.0, edgeDist);
}

vec3 applyPolarity(vec3 baseLin, vec3 avgLab, float energy, float core) {
  float bgLum = dot(baseLin, vec3(0.2126, 0.7152, 0.0722));
  float lightFactor = smoothstep(0.16, 0.45, bgLum);

  avgLab.yz *= 1.18;
  vec3 fieldLin = oklabToLinSrgb(avgLab);

  float darkE = energy / (1.0 + energy * 0.52);
  vec3 darkOut = linToSrgb(baseLin + fieldLin * (darkE * 0.78) + vec3(core * 0.22));

  float lightE = energy / (1.0 + energy * 0.45);
  vec3 gelLab = vec3(clamp(avgLab.x, 0.58, 0.82), avgLab.yz * 1.25);
  vec3 gelLin = oklabToLinSrgb(gelLab);
  vec3 tinted = mix(baseLin, gelLin, clamp(lightE * 0.78, 0.0, 0.86));
  vec3 lightOut = linToSrgb(mix(tinted, min(gelLin + vec3(0.14), vec3(1.0)), clamp(core * 0.20, 0.0, 0.24)));

  return clamp(mix(darkOut, lightOut, lightFactor), 0.0, 1.0);
}
`;

// 1. Spectral Field & Chromatic Cohesion
const FIELD_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uChromaGain;
uniform float uParam;
uniform vec4 uEmitter0;
uniform vec4 uEmitter1;
uniform vec4 uEmitter2;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
out vec4 fragColor;
${SHARED_COLOR_GLSL}

void accumEmitter(vec2 uv, vec4 pr, vec3 col, inout vec3 labAccum, inout float totalW, inout float peakCore) {
  if (pr.w <= 0.0001) return;
  float r = max(pr.z * uParam, 1.0);
  float d = length(uv - pr.xy) / r;
  float w = pr.w * exp(-d * d * 1.45);
  float core = pr.w * exp(-d * d * 4.2);
  peakCore = max(peakCore, core);
  labAccum += linSrgbToOklab(srgbToLin(col)) * w;
  totalW += w;
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  float fade = edgeVignette(uResolution);
  vec3 labAccum = vec3(0.0);
  float totalW = 0.0, peakCore = 0.0;
  accumEmitter(uv, uEmitter0, uColor0, labAccum, totalW, peakCore);
  accumEmitter(uv, uEmitter1, uColor1, labAccum, totalW, peakCore);
  accumEmitter(uv, uEmitter2, uColor2, labAccum, totalW, peakCore);

  vec3 avgLab = (totalW > 0.0001) ? (labAccum / totalW) : vec3(0.0);
  float gain = uChromaGain * fade;
  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), avgLab, totalW * gain, clamp(peakCore * gain * 0.22, 0.0, 0.35)), 1.0);
}
`;

// 2. Tactile Ripple (Touch & Press Impulse Wave)
const RIPPLE_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uChromaGain;
uniform float uParam;
uniform float uRipple;
uniform vec2 uFocus;
uniform vec3 uColor0;
uniform vec3 uColor1;
out vec4 fragColor;
${SHARED_COLOR_GLSL}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  float minDim = min(uResolution.x, uResolution.y);
  vec2 origin = uFocus * uResolution;
  float dist = length(uv - origin);

  float maxR = length(uResolution) * 0.65;
  float waveR = mix(minDim * 0.04, maxR, uRipple);
  float band = minDim * (0.07 + uParam * 0.12);

  float ring = exp(-pow((dist - waveR) / max(band, 1.0), 2.0));
  float trail = exp(-max(waveR - dist, 0.0) / max(band * 2.2, 1.0)) * step(dist, waveR) * 0.45;
  float amp = (1.0 - smoothstep(0.65, 1.0, uRipple)) * (0.25 + 0.75 * smoothstep(0.0, 0.08, uRipple));
  float pool = exp(-(dist * dist) / (minDim * minDim * 0.18)) * 0.55;

  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  float t = clamp((dist - (waveR - band)) / max(band * 2.0, 1.0), 0.0, 1.0);
  vec3 avgLab = mix(lab1, lab0, t);

  float fade = edgeVignette(uResolution);
  float energy = ((ring + trail) * amp * 1.45 + pool) * uChromaGain * fade;
  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), avgLab, energy, ring * amp * 0.35), 1.0);
}
`;

// 3. Dichroic Lens (Hue Inversion / Complementary Split)
const LENS_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uChromaGain;
uniform float uParam; // Lens radius
uniform vec2 uFocus;
uniform vec3 uColor0;
uniform vec3 uColor1;
out vec4 fragColor;
${SHARED_COLOR_GLSL}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  float minDim = min(uResolution.x, uResolution.y);
  vec2 lensPos = uFocus * uResolution;
  float dist = length(uv - lensPos);
  float lensR = minDim * (0.18 + uParam * 0.24);

  // Underlying horizontal dichroic wash
  float baseT = smoothstep(0.15, 0.85, uv.x / max(uResolution.x, 1.0));
  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  vec3 underLab = mix(lab0, lab1, baseT);

  // Dichroic optical filter: smoothly inverts / splits into complementary hue inside lens
  float inside = 1.0 - smoothstep(lensR * 0.72, lensR, dist);
  float rim = exp(-pow((dist - lensR * 0.86) / max(lensR * 0.14, 1.0), 2.0));
  vec3 compLab = mix(lab1, lab0, baseT);
  vec3 shiftedLab = mix(underLab, compLab, inside);
  shiftedLab = mix(shiftedLab, vec3(0.76, (lab0.yz + lab1.yz) * 0.65), rim * 0.45);

  float fade = edgeVignette(uResolution);
  float energy = (0.72 + inside * 0.48 + rim * 0.65) * uChromaGain * fade;
  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), shiftedLab, energy, rim * 0.32), 1.0);
}
`;

// 4. Velocity Wake (Motion Shear & Trail)
const WAKE_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uChromaGain;
uniform float uParam; // Trail reach
uniform vec2 uFocus;
uniform vec2 uVelocity; // Normalized spring velocity
uniform vec3 uColor0;
uniform vec3 uColor1;
out vec4 fragColor;
${SHARED_COLOR_GLSL}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  float minDim = min(uResolution.x, uResolution.y);
  vec2 head = uFocus * uResolution;
  vec2 velPx = uVelocity * minDim * (0.08 + uParam * 0.22);
  float speed = length(velPx);
  vec2 tail = head - velPx;

  float dWake = sdSegment(uv, tail, head);
  float r = minDim * 0.24;
  float wWake = exp(-(dWake * dWake) / (r * r * 0.75));

  // Color shifts from primary at head to secondary along the wake tail
  vec2 ba = tail - head;
  float tAlong = (speed > 0.5) ? clamp(dot(uv - head, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0) : 0.0;
  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  vec3 avgLab = mix(lab0, lab1, tAlong * smoothstep(2.0, 40.0, speed));

  float fade = edgeVignette(uResolution);
  float energy = wWake * (1.05 + min(speed / (minDim * 0.25), 0.65)) * uChromaGain * fade;
  float core = exp(-(dWake * dWake) / (r * r * 0.18)) * 0.28;
  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), avgLab, energy, core), 1.0);
}
`;

// 5. State Spectrum (Thermal / Load Wash)
const SPECTRUM_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uChromaGain;
uniform float uParam; // Energy level 0..1
uniform vec3 uColor0; // Cool / Resting
uniform vec3 uColor1; // Active
uniform vec3 uColor2; // Warm / Peak
uniform vec3 uColor3; // Limit / Alert
out vec4 fragColor;
${SHARED_COLOR_GLSL}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  float x = uv.x / max(uResolution.x, 1.0);
  float y = uv.y / max(uResolution.y, 1.0);

  vec3 l0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 l1 = linSrgbToOklab(srgbToLin(uColor1));
  vec3 l2 = linSrgbToOklab(srgbToLin(uColor2));
  vec3 l3 = linSrgbToOklab(srgbToLin(uColor3));

  // Spatial gradient shifted by current system energy (uParam)
  float s = clamp(x * 0.65 + uParam * 0.55 - 0.15, 0.0, 1.0);
  vec3 avgLab = mix(l0, l1, smoothstep(0.0, 0.38, s));
  avgLab = mix(avgLab, l2, smoothstep(0.35, 0.72, s));
  avgLab = mix(avgLab, l3, smoothstep(0.68, 1.0, s));

  float verticalBody = exp(-pow((y - 0.5) / 0.42, 2.0));
  float wave = 0.88 + 0.12 * cos((x - uParam) * 6.2831853);
  float fade = edgeVignette(uResolution);
  float energy = verticalBody * wave * (0.78 + uParam * 0.55) * uChromaGain * fade;

  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), avgLab, energy, verticalBody * 0.16), 1.0);
}
`;

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace("#", "").trim();
  const num = parseInt(clean, 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

export function getSurfacePalette() {
  const isDark = isDarkTheme();
  return isDark
    ? {
        base: hexToRgb("#0A0C10"),
        primary: hexToRgb("#00D4FF"),
        secondary: hexToRgb("#FF2E93"),
        warm: hexToRgb("#FFB020"),
        error: hexToRgb("#FF3B4E"),
      }
    : {
        base: hexToRgb("#F3F2EE"),
        primary: hexToRgb("#0084D6"),
        secondary: hexToRgb("#E01A68"),
        warm: hexToRgb("#E07400"),
        error: hexToRgb("#D91E36"),
      };
}

export function compileProgram(gl: WebGL2RenderingContext, fragSrc: string): WebGLProgram | null {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  if (!vs || !fs) return null;

  gl.shaderSource(vs, VERTEX_SRC);
  gl.compileShader(vs);
  gl.shaderSource(fs, fragSrc);
  gl.compileShader(fs);

  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

export type OpticalStageMode = "field" | "cohesion" | "ripple" | "lens" | "wake" | "spectrum";

type ProgramKey = "field" | "ripple" | "lens" | "wake" | "spectrum";

export class OpticalStageCanvas {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private programs: Partial<Record<ProgramKey, WebGLProgram>> = {};
  private vao: WebGLVertexArrayObject | null = null;

  private cssW = 0;
  private cssH = 0;
  private mode: OpticalStageMode = "field";
  private chromaGain = 1.05;
  private param = 1.0;
  private primaryOverride: RgbColor | null = null;
  private secondaryOverride: RgbColor | null = null;

  private focusX = new SpringValue(0.32, 14, 0.76);
  private focusY = new SpringValue(0.46, 14, 0.76);
  private proximity = new SpringValue(0.35, 16, 0.68);
  private modeBlend = new SpringValue(0, 15, 0.75);
  private ripple = new SpringValue(0.35, 6.5, 0.95);
  private motionScheduled = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false });
    if (gl) {
      if ("drawingBufferColorSpace" in gl) {
        try {
          (
            gl as WebGL2RenderingContext & { drawingBufferColorSpace: string }
          ).drawingBufferColorSpace = "display-p3";
        } catch {
          // Fallback to sRGB
        }
      }
      this.gl = gl;
      this.vao = gl.createVertexArray();
      const map: Record<ProgramKey, string> = {
        field: FIELD_FRAG,
        ripple: RIPPLE_FRAG,
        lens: LENS_FRAG,
        wake: WAKE_FRAG,
        spectrum: SPECTRUM_FRAG,
      };
      for (const [key, src] of Object.entries(map) as [ProgramKey, string][]) {
        const prog = compileProgram(gl, src);
        if (prog) this.programs[key] = prog;
      }
    }

    this.syncSize();
    new ResizeObserver(() => {
      this.syncSize();
      this.render();
    }).observe(this.canvas);
    onThemeChange(() => this.render());
  }

  syncSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 1);
    const h = Math.max(rect.height, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssW = w;
    this.cssH = h;
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
  }

  private ensureAnimating(): void {
    if (this.motionScheduled) return;
    this.motionScheduled = true;
    scheduleMotion((dt) => {
      const m1 = this.focusX.step(dt);
      const m2 = this.focusY.step(dt);
      const m3 = this.proximity.step(dt);
      const m4 = this.modeBlend.step(dt);
      const m5 = this.ripple.step(dt);
      this.render();
      const moving = m1 || m2 || m3 || m4 || m5;
      if (!moving) this.motionScheduled = false;
      return moving;
    });
  }

  setMode(mode: OpticalStageMode): void {
    this.mode = mode;
    if (mode === "field" || mode === "cohesion") {
      this.modeBlend.setTarget(mode === "cohesion" ? 1 : 0);
    }
    if (mode === "lens" || mode === "wake") {
      this.focusX.setTarget(0.5, true);
      this.focusY.setTarget(0.5, true);
    }
    if (mode === "ripple") {
      this.triggerRipple(0.5, 0.5);
    }
    this.ensureAnimating();
    this.render();
  }

  getMode(): OpticalStageMode {
    return this.mode;
  }

  setFocus(nx: number, ny: number): void {
    this.focusX.setTarget(Math.max(0.08, Math.min(0.92, nx)));
    this.focusY.setTarget(Math.max(0.12, Math.min(0.88, ny)));
    this.ensureAnimating();
  }

  triggerRipple(nx: number, ny: number): void {
    this.focusX.setTarget(Math.max(0.08, Math.min(0.92, nx)), true);
    this.focusY.setTarget(Math.max(0.12, Math.min(0.88, ny)), true);
    this.ripple.setTarget(0, true);
    this.ripple.setTarget(1.0);
    this.ensureAnimating();
  }

  setProximity(target: number): void {
    this.proximity.setTarget(Math.max(0, Math.min(1, target)));
    this.ensureAnimating();
  }

  getProximityTarget(): number {
    return this.proximity.target;
  }

  setChromaGain(val: number): void {
    this.chromaGain = val;
    this.render();
  }

  setParam(val: number): void {
    this.param = val;
    this.render();
  }

  setColors(primary: RgbColor | null, secondary: RgbColor | null): void {
    this.primaryOverride = primary;
    this.secondaryOverride = secondary;
    this.render();
  }

  render(): void {
    if (!this.gl || !this.vao) return;
    if (this.cssW <= 1 || this.cssH <= 1) this.syncSize();
    if (this.cssW <= 1 || this.cssH <= 1) return;

    const progKey: ProgramKey =
      this.mode === "field" || this.mode === "cohesion" ? "field" : this.mode;
    const program = this.programs[progKey];
    if (!program) return;

    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const minDim = Math.min(w, h);
    const pal = getSurfacePalette();
    const c0 = this.primaryOverride ?? pal.primary;
    const c1 = this.secondaryOverride ?? pal.secondary;
    const c2 = pal.warm;
    const c3 = pal.error;

    gl.viewport(0, 0, w, h);
    gl.useProgram(program);
    gl.bindVertexArray(this.vao);

    gl.uniform2f(gl.getUniformLocation(program, "uResolution"), w, h);
    gl.uniform3f(gl.getUniformLocation(program, "uBaseColor"), pal.base.r, pal.base.g, pal.base.b);
    gl.uniform1f(gl.getUniformLocation(program, "uChromaGain"), this.chromaGain);
    gl.uniform1f(gl.getUniformLocation(program, "uParam"), this.param);
    gl.uniform3f(gl.getUniformLocation(program, "uColor0"), c0.r, c0.g, c0.b);
    gl.uniform3f(gl.getUniformLocation(program, "uColor1"), c1.r, c1.g, c1.b);

    if (progKey === "field") {
      const blend = Math.max(0, Math.min(1, this.modeBlend.value));
      const prox = Math.max(0, Math.min(1, this.proximity.value));
      const span = w * 0.24 * (1 - prox);

      gl.uniform4f(
        gl.getUniformLocation(program, "uEmitter0"),
        w * this.focusX.value * (1 - blend) + (w * 0.5 - span) * blend,
        h * this.focusY.value * (1 - blend) + h * 0.5 * blend,
        minDim * (0.58 * (1 - blend) + (0.52 + prox * 0.14) * blend),
        1.08 * (1 - blend) + (0.98 + prox * 0.16) * blend,
      );
      gl.uniform4f(
        gl.getUniformLocation(program, "uEmitter1"),
        w * 0.72 * (1 - blend) + (w * 0.5 + span) * blend,
        h * 0.54 * (1 - blend) + h * 0.5 * blend,
        minDim * (0.56 * (1 - blend) + (0.52 + prox * 0.14) * blend),
        0.98 * (1 - blend) + (0.98 + prox * 0.16) * blend,
      );
      gl.uniform4f(
        gl.getUniformLocation(program, "uEmitter2"),
        w * 0.52,
        h * 0.28,
        minDim * 0.44,
        0.42 * (1 - blend),
      );
      gl.uniform3f(gl.getUniformLocation(program, "uColor2"), c2.r, c2.g, c2.b);
    } else if (progKey === "ripple") {
      gl.uniform2f(gl.getUniformLocation(program, "uFocus"), this.focusX.value, this.focusY.value);
      gl.uniform1f(gl.getUniformLocation(program, "uRipple"), this.ripple.value);
    } else if (progKey === "lens") {
      gl.uniform2f(gl.getUniformLocation(program, "uFocus"), this.focusX.value, this.focusY.value);
    } else if (progKey === "wake") {
      gl.uniform2f(gl.getUniformLocation(program, "uFocus"), this.focusX.value, this.focusY.value);
      gl.uniform2f(
        gl.getUniformLocation(program, "uVelocity"),
        this.focusX.velocity,
        this.focusY.velocity,
      );
    } else if (progKey === "spectrum") {
      gl.uniform3f(gl.getUniformLocation(program, "uColor2"), c2.r, c2.g, c2.b);
      gl.uniform3f(gl.getUniformLocation(program, "uColor3"), c3.r, c3.g, c3.b);
    }

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
