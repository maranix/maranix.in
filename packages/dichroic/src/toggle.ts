import { SpringValue, scheduleMotion } from "./spring";
import { SHARED_COLOR_GLSL, compileProgram } from "./surface";
import { isDarkTheme, onThemeChange, readCssPalette } from "./theme";

const TOGGLE_LENS_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uProgress;
uniform float uHover;
uniform float uRipple;
uniform vec2 uOrigin;
uniform vec3 uColor0;
uniform vec3 uColor1;
out vec4 fragColor;
${SHARED_COLOR_GLSL}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.0001), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdCircle(vec2 p, float r) {
  return length(p) - r;
}

float sdCapsule(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 p = uv - 0.5 * uResolution;
  float w = max(uResolution.x, 1.0);
  float h = max(uResolution.y, 1.0);
  float aa = 0.75;
  float press = sin(clamp(uRipple, 0.0, 1.0) * 3.14159265) * 0.5;

  float tSpan = mix(w * 0.24, w * 0.21, smoothstep(0.0, 0.85, uProgress));
  float tDotR = mix(h * 0.24, h * 0.36, smoothstep(0.22, 1.0, uProgress)) + press * (h * 0.02);
  float tK = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265) * (h * 0.42) + press * (h * 0.06) + 0.001;
  float dToggleDots = smin(
    sdCircle(p - vec2(-tSpan, 0.0), tDotR),
    sdCircle(p - vec2(tSpan, 0.0), tDotR),
    tK
  );
  float capR = mix(h * 0.14, h * 0.36 + press * (h * 0.02), smoothstep(0.22, 0.96, uProgress));
  float dToggleCap = sdCapsule(p, vec2(-tSpan, 0.0), vec2(tSpan, 0.0), capR);
  float bridgeGate = smoothstep(0.20, 0.58, uProgress);
  float d = mix(dToggleDots, smin(dToggleDots, dToggleCap, h * 0.08 + press * h * 0.03), bridgeGate);

  float shapeMask = 1.0 - smoothstep(-aa, aa, d);
  float shapeRim = exp(-pow(d / max(h * 0.045, 1.0), 2.0));

  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  float lr = clamp(0.5 + 0.5 * (p.x / max(tSpan, 1.0)), 0.0, 1.0);
  vec3 avgLab = mix(lab0, lab1, lr);

  vec2 origPx = uOrigin * uResolution;
  float rDist = length(uv - origPx);
  float maxR = length(uResolution) * 0.95;
  float waveR = mix(h * 0.1, maxR, uRipple);
  float band = h * 0.55;
  float ring = exp(-pow((rDist - waveR) / max(band, 1.0), 2.0));
  float amp = (1.0 - smoothstep(0.55, 1.0, uRipple)) * smoothstep(0.0, 0.06, uRipple);

  float shapeEnergy = 0.92 + uHover * 0.24 + uProgress * 0.42 + shapeRim * (0.32 + uProgress * 0.30);
  float bgLum = dot(srgbToLin(uBaseColor), vec3(0.2126, 0.7152, 0.0722));
  float energyScale = mix(0.5, 0.92, smoothstep(0.16, 0.45, bgLum));
  float energy = (shapeEnergy + ring * amp * 1.1) * energyScale;
  float core = (0.12 + uProgress * 0.18 + shapeRim * 0.24 + ring * amp * 0.24) * 0.5;

  vec3 col = applyPolarity(srgbToLin(uBaseColor), avgLab, energy, core);
  fragColor = vec4(col * shapeMask, shapeMask);
}
`;

export function mountLensToggle(
  root: HTMLElement,
  options: { initial?: boolean; disabled?: boolean; onChange?: (on: boolean) => void },
) {
  const canvas = root.querySelector<HTMLCanvasElement>(".comp-toggle-canvas");
  if (!canvas) return { sync: () => {} };

  const gl = canvas.getContext("webgl2", {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
  });
  const program = gl ? compileProgram(gl, TOGGLE_LENS_FRAG) : null;
  const vao = gl ? gl.createVertexArray() : null;

  let active = Boolean(options.initial);
  const progSpring = new SpringValue(active ? 1 : 0, 17, 0.64);
  const hoverSpring = new SpringValue(0, 18, 0.78);
  const rippleSpring = new SpringValue(1, 7.5, 0.96);
  let ox = 0.5;
  let oy = 0.5;
  let scheduled = false;

  const syncSize = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.max(Math.round(rect.width * dpr), 1);
    const ph = Math.max(Math.round(rect.height * dpr), 1);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
  };

  const render = () => {
    if (!gl || !program || !vao) return;
    syncSize();
    if (canvas.width <= 1 || canvas.height <= 1) return;

    const pal = readCssPalette();
    const base = isDarkTheme() ? pal.base : pal.overlay;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(gl.getUniformLocation(program, "uResolution"), canvas.width, canvas.height);
    gl.uniform3f(gl.getUniformLocation(program, "uBaseColor"), base.r, base.g, base.b);
    gl.uniform1f(gl.getUniformLocation(program, "uProgress"), progSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uHover"), hoverSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uRipple"), rippleSpring.value);
    gl.uniform2f(gl.getUniformLocation(program, "uOrigin"), ox, oy);
    gl.uniform3f(
      gl.getUniformLocation(program, "uColor0"),
      pal.primary.r,
      pal.primary.g,
      pal.primary.b,
    );
    gl.uniform3f(
      gl.getUniformLocation(program, "uColor1"),
      pal.secondary.r,
      pal.secondary.g,
      pal.secondary.b,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const drive = () => {
    if (scheduled) return;
    scheduled = true;
    scheduleMotion((dt) => {
      const m1 = progSpring.step(dt);
      const m2 = hoverSpring.step(dt);
      const m3 = rippleSpring.step(dt);
      render();
      const moving = m1 || m2 || m3;
      if (!moving) scheduled = false;
      return moving;
    });
  };

  if (!options.disabled) {
    root.addEventListener("pointerenter", () => {
      hoverSpring.setTarget(1);
      drive();
    });
    root.addEventListener("pointerleave", () => {
      hoverSpring.setTarget(0);
      drive();
    });
    root.addEventListener("pointerdown", (e) => {
      const rect = root.getBoundingClientRect();
      ox = (e.clientX - rect.left) / Math.max(rect.width, 1);
      oy = (e.clientY - rect.top) / Math.max(rect.height, 1);
      rippleSpring.value = 0;
      rippleSpring.velocity = 0;
      rippleSpring.setTarget(1);
      drive();
    });
    root.addEventListener("click", () => {
      active = !active;
      progSpring.setTarget(active ? 1 : 0);
      drive();
      options.onChange?.(active);
    });
  }

  new ResizeObserver(() => render()).observe(canvas);
  onThemeChange(() => render());
  render();

  return {
    sync: () => render(),
  };
}
