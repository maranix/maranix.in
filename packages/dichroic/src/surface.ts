import { SpringValue, prefersReducedMotion, scheduleMotion } from "./spring";
import { onThemeChange, readCssPalette, type RgbColor } from "./theme";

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

float edgeVignette(vec2 res, float amount) {
  if (amount <= 0.001) return 1.0;
  vec2 norm = (gl_FragCoord.xy / max(res, vec2(1.0))) * 2.0 - 1.0;
  float edgeDist = length(max(abs(norm) - vec2(0.76), 0.0)) / 0.24;
  return mix(1.0, 1.0 - smoothstep(0.0, 1.0, edgeDist), amount);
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

const FIELD_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uChromaGain;
uniform float uParam;
uniform float uVignette;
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
  float fade = edgeVignette(uResolution, uVignette);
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

const RIPPLE_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uChromaGain;
uniform float uParam;
uniform float uVignette;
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
  float trail = exp(-max(waveR - dist, 0.0) / max(band * 2.0, 1.0)) * step(dist, waveR) * 0.36;
  float amp = (1.0 - smoothstep(0.55, 1.0, uRipple)) * smoothstep(0.0, 0.06, uRipple);

  float baseGlow = exp(-pow(dist / max(minDim * 0.38, 1.0), 2.0)) * 0.42;

  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  float hueT = clamp(dist / max(maxR, 1.0), 0.0, 1.0);
  vec3 avgLab = mix(lab0, lab1, hueT);

  float fade = edgeVignette(uResolution, uVignette);
  float energy = (baseGlow + (ring + trail) * amp * 1.45) * uChromaGain * fade;
  float core = (ring * amp * 0.24 + baseGlow * 0.12) * uChromaGain;
  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), avgLab, energy, core), 1.0);
}
`;

const LENS_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uChromaGain;
uniform float uParam;
uniform float uVignette;
uniform vec2 uFocus;
uniform vec3 uColor0;
uniform vec3 uColor1;
out vec4 fragColor;
${SHARED_COLOR_GLSL}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  float minDim = min(uResolution.x, uResolution.y);
  vec2 center = uFocus * uResolution;
  float dist = length(uv - center);
  float lensR = minDim * (0.16 + uParam * 0.14);

  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  float baseT = clamp((uv.x / max(uResolution.x, 1.0)) * 0.75 + 0.15, 0.0, 1.0);
  vec3 underLab = mix(lab0, lab1, baseT);

  float inside = 1.0 - smoothstep(lensR * 0.72, lensR, dist);
  float rim = exp(-pow((dist - lensR * 0.86) / max(lensR * 0.14, 1.0), 2.0));
  vec3 compLab = mix(lab1, lab0, baseT);
  vec3 shiftedLab = mix(underLab, compLab, inside);
  shiftedLab = mix(shiftedLab, vec3(0.76, (lab0.yz + lab1.yz) * 0.65), rim * 0.45);

  float fade = edgeVignette(uResolution, uVignette);
  float energy = (0.72 + inside * 0.48 + rim * 0.65) * uChromaGain * fade;
  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), shiftedLab, energy, rim * 0.32), 1.0);
}
`;

const WAKE_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uChromaGain;
uniform float uParam;
uniform float uVignette;
uniform vec2 uFocus;
uniform vec2 uVelocity;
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

  vec2 ba = tail - head;
  float tAlong = (speed > 0.5) ? clamp(dot(uv - head, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0) : 0.0;
  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  vec3 avgLab = mix(lab0, lab1, tAlong * smoothstep(2.0, 40.0, speed));

  float fade = edgeVignette(uResolution, uVignette);
  float energy = wWake * (1.05 + min(speed / (minDim * 0.25), 0.65)) * uChromaGain * fade;
  float core = exp(-(dWake * dWake) / (r * r * 0.18)) * 0.28;
  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), avgLab, energy, core), 1.0);
}
`;

const SPECTRUM_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uChromaGain;
uniform float uParam;
uniform float uVignette;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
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

  float s = clamp(x * 0.65 + uParam * 0.55 - 0.15, 0.0, 1.0);
  vec3 avgLab = mix(l0, l1, smoothstep(0.0, 0.38, s));
  avgLab = mix(avgLab, l2, smoothstep(0.35, 0.72, s));
  avgLab = mix(avgLab, l3, smoothstep(0.68, 1.0, s));

  float verticalBody = exp(-pow((y - 0.5) / 0.42, 2.0));
  float wave = 0.88 + 0.12 * cos((x - uParam) * 6.2831853);
  float fade = edgeVignette(uResolution, uVignette);
  float energy = verticalBody * wave * (0.78 + uParam * 0.55) * uChromaGain * fade;

  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), avgLab, energy, verticalBody * 0.16), 1.0);
}
`;

export function compileProgram(gl: WebGL2RenderingContext, fragSrc: string): WebGLProgram | null {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  if (!vs || !fs) return null;

  gl.shaderSource(vs, VERTEX_SRC);
  gl.compileShader(vs);
  if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.shaderSource(fs, fragSrc);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

export type OpticalSurfaceMode = "field" | "ripple" | "lens" | "wake" | "spectrum";

export class OpticalSurface {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private programs: Partial<Record<OpticalSurfaceMode, WebGLProgram>> = {};
  private vao: WebGLVertexArrayObject | null = null;

  private mode: OpticalSurfaceMode = "field";
  private chromaGain = 0.5;
  private param = 0.85;
  private vignette = 0.0;
  private baseOverride: RgbColor | null = null;

  private focusX = new SpringValue(0.5, 14, 0.76);
  private focusY = new SpringValue(0.5, 14, 0.76);
  private proximity = new SpringValue(0.35, 16, 0.68);
  private ripple = new SpringValue(1.0, 6.5, 0.95);
  private motionScheduled = false;
  private ro: ResizeObserver;
  private unsubTheme: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", { antialias: false, depth: false, stencil: false });
    if (gl) {
      this.gl = gl;
      this.vao = gl.createVertexArray();
      const map: Record<OpticalSurfaceMode, string> = {
        field: FIELD_FRAG,
        ripple: RIPPLE_FRAG,
        lens: LENS_FRAG,
        wake: WAKE_FRAG,
        spectrum: SPECTRUM_FRAG,
      };
      for (const [key, src] of Object.entries(map) as [OpticalSurfaceMode, string][]) {
        const prog = compileProgram(gl, src);
        if (prog) this.programs[key] = prog;
      }
    }

    this.syncSize();
    this.ro = new ResizeObserver(() => {
      this.syncSize();
      this.render();
    });
    this.ro.observe(this.canvas);
    this.unsubTheme = onThemeChange(() => this.render());
  }

  syncSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 1);
    const h = Math.max(rect.height, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
      const m4 = this.ripple.step(dt);
      this.render();
      const moving = m1 || m2 || m3 || m4;
      if (!moving) this.motionScheduled = false;
      return moving;
    });
  }

  setMode(mode: OpticalSurfaceMode, trigger = false): void {
    this.mode = mode;
    if (mode === "ripple" && trigger) {
      this.triggerRipple(0.5, 0.5);
    }
    this.render();
  }

  getMode(): OpticalSurfaceMode {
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

  setChromaGain(val: number): void {
    this.chromaGain = Math.max(0, Math.min(2, val));
    this.render();
  }

  setParam(val: number): void {
    this.param = Math.max(0, Math.min(1, val));
    this.render();
  }

  setVignette(enabled: boolean): void {
    this.vignette = enabled ? 1.0 : 0.0;
    this.render();
  }

  setBaseColor(hex: string | null): void {
    if (!hex) {
      this.baseOverride = null;
    } else {
      const clean = hex.replace("#", "").trim();
      const num = Number.parseInt(clean, 16);
      this.baseOverride = {
        r: ((num >> 16) & 255) / 255,
        g: ((num >> 8) & 255) / 255,
        b: (num & 255) / 255,
      };
    }
    this.render();
  }

  render(): void {
    if (!this.gl || !this.vao) return;
    const gl = this.gl;
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (w <= 1 || h <= 1) return;

    const prog = this.programs[this.mode];
    if (!prog) return;

    const pal = readCssPalette();
    const base = this.baseOverride ?? pal.base;

    gl.viewport(0, 0, w, h);
    gl.useProgram(prog);
    gl.bindVertexArray(this.vao);

    gl.uniform2f(gl.getUniformLocation(prog, "uResolution"), w, h);
    gl.uniform3f(gl.getUniformLocation(prog, "uBaseColor"), base.r, base.g, base.b);
    gl.uniform1f(gl.getUniformLocation(prog, "uChromaGain"), this.chromaGain);
    gl.uniform1f(gl.getUniformLocation(prog, "uParam"), this.param);
    gl.uniform1f(gl.getUniformLocation(prog, "uVignette"), this.vignette);

    const minDim = Math.min(w, h);
    const fx = this.focusX.value;
    const fy = this.focusY.value;

    if (this.mode === "field") {
      const p = this.proximity.value;
      gl.uniform4f(
        gl.getUniformLocation(prog, "uEmitter0"),
        w * fx,
        h * fy,
        minDim * (0.28 + p * 0.14),
        0.55 + p * 0.4,
      );
      gl.uniform4f(
        gl.getUniformLocation(prog, "uEmitter1"),
        w * (1 - fx * 0.45),
        h * (0.55 - fy * 0.18),
        minDim * 0.34,
        0.72,
      );
      gl.uniform4f(
        gl.getUniformLocation(prog, "uEmitter2"),
        w * 0.3,
        h * 0.65,
        minDim * 0.28,
        0.42,
      );
      gl.uniform3f(
        gl.getUniformLocation(prog, "uColor0"),
        pal.primary.r,
        pal.primary.g,
        pal.primary.b,
      );
      gl.uniform3f(
        gl.getUniformLocation(prog, "uColor1"),
        pal.secondary.r,
        pal.secondary.g,
        pal.secondary.b,
      );
      gl.uniform3f(gl.getUniformLocation(prog, "uColor2"), pal.warm.r, pal.warm.g, pal.warm.b);
    } else if (this.mode === "ripple") {
      gl.uniform1f(gl.getUniformLocation(prog, "uRipple"), this.ripple.value);
      gl.uniform2f(gl.getUniformLocation(prog, "uFocus"), fx, fy);
      gl.uniform3f(
        gl.getUniformLocation(prog, "uColor0"),
        pal.primary.r,
        pal.primary.g,
        pal.primary.b,
      );
      gl.uniform3f(
        gl.getUniformLocation(prog, "uColor1"),
        pal.secondary.r,
        pal.secondary.g,
        pal.secondary.b,
      );
    } else if (this.mode === "lens") {
      gl.uniform2f(gl.getUniformLocation(prog, "uFocus"), fx, fy);
      gl.uniform3f(
        gl.getUniformLocation(prog, "uColor0"),
        pal.primary.r,
        pal.primary.g,
        pal.primary.b,
      );
      gl.uniform3f(
        gl.getUniformLocation(prog, "uColor1"),
        pal.secondary.r,
        pal.secondary.g,
        pal.secondary.b,
      );
    } else if (this.mode === "wake") {
      gl.uniform2f(gl.getUniformLocation(prog, "uFocus"), fx, fy);
      gl.uniform2f(
        gl.getUniformLocation(prog, "uVelocity"),
        this.focusX.velocity,
        this.focusY.velocity,
      );
      gl.uniform3f(
        gl.getUniformLocation(prog, "uColor0"),
        pal.primary.r,
        pal.primary.g,
        pal.primary.b,
      );
      gl.uniform3f(
        gl.getUniformLocation(prog, "uColor1"),
        pal.secondary.r,
        pal.secondary.g,
        pal.secondary.b,
      );
    } else if (this.mode === "spectrum") {
      gl.uniform3f(
        gl.getUniformLocation(prog, "uColor0"),
        pal.primary.r,
        pal.primary.g,
        pal.primary.b,
      );
      gl.uniform3f(
        gl.getUniformLocation(prog, "uColor1"),
        pal.secondary.r,
        pal.secondary.g,
        pal.secondary.b,
      );
      gl.uniform3f(gl.getUniformLocation(prog, "uColor2"), pal.warm.r, pal.warm.g, pal.warm.b);
      gl.uniform3f(gl.getUniformLocation(prog, "uColor3"), pal.error.r, pal.error.g, pal.error.b);
    }

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  destroy(): void {
    this.ro.disconnect();
    this.unsubTheme();
  }
}

export interface MountSurfaceOptions {
  mode?: OpticalSurfaceMode;
  gain?: number;
  param?: number;
  vignette?: boolean;
  restFocus?: [number, number];
  rippleOnClick?: boolean;
}

/** Attaches a reactive Dichroic optical surface to any HTML container. */
export function mountOpticalSurface(
  container: HTMLElement,
  options: MountSurfaceOptions = {},
): { surface: OpticalSurface; destroy: () => void } {
  container.classList.add("dichroic-surface-host");

  let canvas = container.querySelector<HTMLCanvasElement>(":scope > .dichroic-surface-canvas");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "dichroic-surface-canvas";
    canvas.setAttribute("aria-hidden", "true");
    container.prepend(canvas);
  }

  const mode = options.mode ?? "field";
  const [restX, restY] = options.restFocus ?? [0.5, 0.5];
  const surface = new OpticalSurface(canvas);
  surface.setMode(mode, false);
  surface.setChromaGain(options.gain ?? (mode === "lens" ? 0.24 : mode === "ripple" ? 0.28 : 0.65));
  surface.setParam(options.param ?? (mode === "spectrum" ? 0.42 : 0.82));
  surface.setVignette(Boolean(options.vignette));
  surface.setFocus(restX, restY);

  const reactiveEls = [...container.querySelectorAll<HTMLElement>("[data-dichroic-reactive]")];

  const onMove = (e: PointerEvent) => {
    if (prefersReducedMotion()) return;
    const rect = container.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const y = (e.clientY - rect.top) / Math.max(rect.height, 1);

    if (mode === "spectrum") {
      surface.setParam(x);
    } else {
      surface.setFocus(x, y);
      surface.setProximity(0.95);
    }

    for (const el of reactiveEls) {
      const r = el.getBoundingClientRect();
      const cx = (r.left + r.width * 0.5 - rect.left) / Math.max(rect.width, 1);
      const cy = (r.top + r.height * 0.5 - rect.top) / Math.max(rect.height, 1);
      const dist = Math.hypot(x - cx, y - cy);
      const prox = Math.max(0, 1 - dist * 1.6);
      el.style.setProperty("--dichroic-proximity", prox.toFixed(3));
    }
  };

  const onDown = (e: PointerEvent) => {
    if (options.rippleOnClick === false) return;
    const rect = container.getBoundingClientRect();
    const x = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const y = (e.clientY - rect.top) / Math.max(rect.height, 1);
    surface.triggerRipple(x, y);
  };

  const onLeave = () => {
    if (mode === "spectrum") {
      surface.setParam(options.param ?? 0.42);
    } else {
      surface.setFocus(restX, restY);
      surface.setProximity(0.35);
    }
    for (const el of reactiveEls) {
      el.style.setProperty("--dichroic-proximity", "0");
    }
  };

  container.addEventListener("pointermove", onMove);
  container.addEventListener("pointerdown", onDown);
  container.addEventListener("pointerleave", onLeave);

  return {
    surface,
    destroy: () => {
      container.removeEventListener("pointermove", onMove);
      container.removeEventListener("pointerdown", onDown);
      container.removeEventListener("pointerleave", onLeave);
      surface.destroy();
    },
  };
}

/** `<dichroic-surface mode="lens|wake|ripple|field|spectrum" gain="0.35">` */
export class DichroicSurface extends HTMLElement {
  private handle: ReturnType<typeof mountOpticalSurface> | null = null;

  connectedCallback(): void {
    if (this.handle) return;
    const mode = (this.getAttribute("mode") as OpticalSurfaceMode) || "field";
    const gainAttr = this.getAttribute("gain");
    const gain = gainAttr !== null ? Number(gainAttr) : undefined;
    const vignette = this.hasAttribute("vignette");
    this.handle = mountOpticalSurface(this, { mode, gain, vignette });
  }

  disconnectedCallback(): void {
    this.handle?.destroy();
    this.handle = null;
  }
}

export function registerDichroicSurface(): void {
  if (!customElements.get("dichroic-surface")) {
    customElements.define("dichroic-surface", DichroicSurface);
  }
}
