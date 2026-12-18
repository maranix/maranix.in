import {
  SHARED_COLOR_GLSL,
  compileProgram,
  getSurfacePalette,
  hexToRgb,
  type RgbColor,
} from "./light-field-shader";
import { SpringValue, scheduleMotion } from "./spring";
import { isDarkTheme, onThemeChange } from "./theme";

const BUTTON_SURFACE_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uHover;
uniform float uRipple;
uniform float uPhase;
uniform vec2 uOrigin;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform float uEdgeOnly;
uniform vec2 uPointer;
out vec4 fragColor;
${SHARED_COLOR_GLSL}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 norm = uv / max(uResolution, vec2(1.0));
  float minDim = min(uResolution.x, uResolution.y);

  // Orbiting dual-hue pools along the pill perimeter (repeats every 2*PI)
  vec2 c0Pos = vec2(0.5 + 0.36 * cos(uPhase), 0.5 + 0.28 * sin(uPhase));
  vec2 c1Pos = vec2(0.5 - 0.36 * cos(uPhase), 0.5 - 0.28 * sin(uPhase));
  float d0 = length((norm - c0Pos) * vec2(1.6, 1.0));
  float d1 = length((norm - c1Pos) * vec2(1.6, 1.0));
  float w0 = exp(-d0 * d0 * 2.2);
  float w1 = exp(-d1 * d1 * 2.2);

  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  vec3 fieldLab = (lab0 * w0 + lab1 * w1) / max(w0 + w1, 0.001);

  float hoverField = uHover * (0.45 + 0.65 * (w0 + w1));

  // Constrain primary dual-hue glow to ~20% inward from the edges at 70% brightness,
  // with a subtle interior tint so the center blends smoothly instead of looking stark white
  vec2 halfSize = max(uResolution * 0.5, vec2(1.0));
  float pillR = min(halfSize.x, halfSize.y);
  vec2 q = abs(uv - halfSize) - (halfSize - vec2(pillR));
  float edgeDistPx = -(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - pillR);
  float edgeMask = 1.0 - smoothstep(0.0, max(minDim * 0.22, 1.0), edgeDistPx);
  float primaryMask = mix(1.0, mix(0.16, 0.70, edgeMask), step(0.5, uEdgeOnly));
  hoverField *= primaryMask;

  // Tactile Ripple from exact click origin
  vec2 origPx = uOrigin * uResolution;
  float dist = length(uv - origPx);
  float maxR = length(uResolution) * 0.95;
  float waveR = mix(minDim * 0.08, maxR, uRipple);
  float band = minDim * 0.48;
  float ring = exp(-pow((dist - waveR) / max(band, 1.0), 2.0));
  float trail = exp(-max(waveR - dist, 0.0) / max(band * 2.0, 1.0)) * step(dist, waveR) * 0.4;
  float amp = (1.0 - smoothstep(0.55, 1.0, uRipple)) * smoothstep(0.0, 0.06, uRipple);

  float energy = (hoverField + (ring + trail) * amp * 1.35) * 0.5;
  float core = ((ring * amp * 0.28) + uHover * 0.12 * max(w0, w1)) * 0.5;

  // Primary buttons: Wrapping Left-to-Right Dichroic Interference + Pointer Focus
  if (uEdgeOnly > 0.5) {
    float hoverAmt = clamp((uHover - 0.72) / 0.33, 0.0, 1.0);
    float t = fract(uPhase / 6.2831853);
    float diagOffset = (norm.y - 0.5) * (0.28 + (uPointer.y - 0.5) * 0.35 * hoverAmt);
    float waveCoord = fract(norm.x + diagOffset - t);
    float distToWave = abs(waveCoord - 0.5);
    float caustic = exp(-distToWave * distToWave * 26.0);
    fieldLab = mix(lab0, lab1, 0.5 + 0.5 * sin(waveCoord * 6.2831853));

    float ptrDist = length((norm - uPointer) * vec2(1.4, 1.0));
    float ptrFocus = exp(-ptrDist * ptrDist * 4.5) * hoverAmt;
    float edgeSoft = mix(0.22, 0.85, edgeMask);
    float hf1 = uHover * (0.24 * edgeSoft + caustic * 0.42 + ptrFocus * 0.32);
    energy = (hf1 + (ring + trail) * amp * 1.35) * 0.5;
    core = ((ring * amp * 0.28) + uHover * (caustic * 0.16 + ptrFocus * 0.10)) * 0.5;
  }

  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), fieldLab, energy, core), 1.0);
}
`;

const COHESIVE_SDF_GLSL = `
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

float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;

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
${COHESIVE_SDF_GLSL}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 p = uv - 0.5 * uResolution;
  float w = max(uResolution.x, 1.0);
  float h = max(uResolution.y, 1.0);
  float aa = 0.75;
  float press = sin(clamp(uRipple, 0.0, 1.0) * 3.14159265) * 0.5;

  // Cohesive toggle inside optical well: separated primary + secondary beads -> smin meniscus -> fused pill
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

  // Tactile Ripple from click origin
  vec2 origPx = uOrigin * uResolution;
  float rDist = length(uv - origPx);
  float maxR = length(uResolution) * 0.95;
  float waveR = mix(h * 0.1, maxR, uRipple);
  float band = h * 0.55;
  float ring = exp(-pow((rDist - waveR) / max(band, 1.0), 2.0));
  float amp = (1.0 - smoothstep(0.55, 1.0, uRipple)) * smoothstep(0.0, 0.06, uRipple);

  float shapeEnergy = 0.92 + uHover * 0.24 + uProgress * 0.42 + shapeRim * (0.32 + uProgress * 0.30);
  float energy = (shapeEnergy + ring * amp * 1.1) * 0.5;
  float core = (0.12 + uProgress * 0.18 + shapeRim * 0.24 + ring * amp * 0.24) * 0.5;

  vec3 col = applyPolarity(srgbToLin(uBaseColor), avgLab, energy, core);
  fragColor = vec4(col * shapeMask, shapeMask);
}
`;

const SLIDER_WAKE_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uProgress;
uniform float uVelocity;
uniform float uHover;
uniform float uRipple;
uniform vec2 uOrigin;
uniform float uThermal; // 0 = Cyan->Magenta, 1 = State Spectrum
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
out vec4 fragColor;
${SHARED_COLOR_GLSL}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  float h = max(uResolution.y, 1.0);
  float pad = h * 0.5;
  float leftX = pad;
  float rightX = max(uResolution.x - pad, leftX + 1.0);
  float thumbX = mix(leftX, rightX, clamp(uProgress, 0.0, 1.0));
  float xT = clamp((uv.x - leftX) / max(rightX - leftX, 1.0), 0.0, 1.0);

  vec3 l0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 l1 = linSrgbToOklab(srgbToLin(uColor1));
  vec3 l2 = linSrgbToOklab(srgbToLin(uColor2));
  vec3 l3 = linSrgbToOklab(srgbToLin(uColor3));

  vec3 twoTone = mix(l0, l1, xT);
  vec3 spectrum = mix(l0, l1, smoothstep(0.0, 0.38, xT));
  spectrum = mix(spectrum, l2, smoothstep(0.35, 0.72, xT));
  spectrum = mix(spectrum, l3, smoothstep(0.68, 1.0, xT));
  vec3 trackLab = mix(twoTone, spectrum, uThermal);

  // Active fill up to thumb
  float fillMask = 1.0 - smoothstep(thumbX - h * 0.15, thumbX + h * 0.15, uv.x);
  float trackEnergy = (0.048 + uHover * 0.082) + fillMask * (0.42 + uProgress * 0.38);

  // Velocity Wake + Dichroic Inverted Thumb Bead (shifts gradually with uProgress)
  float velPx = clamp(uVelocity, -1.5, 1.5) * h * 2.2;
  vec2 head = vec2(thumbX, h * 0.5);
  vec2 tail = vec2(clamp(thumbX - velPx, leftX * 0.5, uResolution.x - leftX * 0.5), h * 0.5);
  float dWake = sdSegment(uv, tail, head);
  float r = h * 0.36;
  float wake = exp(-(dWake * dWake) / (r * r * 0.65));
  float beadDist = length(uv - head);
  float bead = 1.0 - smoothstep(r * 0.68, r * 0.96, beadDist);
  float beadRim = exp(-pow((beadDist - r * 0.82) / max(r * 0.18, 1.0), 2.0));

  // Tactile Ripple from pointerdown origin
  vec2 origPx = uOrigin * uResolution;
  float rDist = length(uv - origPx);
  float maxR = uResolution.x * 0.55;
  float waveR = mix(h * 0.15, maxR, uRipple);
  float band = h * 0.9;
  float ring = exp(-pow((rDist - waveR) / max(band, 1.0), 2.0));
  float amp = (1.0 - smoothstep(0.55, 1.0, uRipple)) * smoothstep(0.0, 0.06, uRipple);

  // Complementary OKLab inversion inside the thumb bead, evolving continuously with uProgress
  vec3 invertedLab = vec3(
    mix(0.74, 0.68, uProgress),
    -trackLab.y * (1.1 + 0.25 * uProgress),
    -trackLab.z * (1.1 + 0.25 * uProgress)
  );
  vec3 avgLab = mix(trackLab, invertedLab, clamp(bead + wake * 0.35, 0.0, 1.0));
  float energy = (trackEnergy + wake * (0.55 + min(abs(uVelocity), 1.0) * 0.55) + bead * 0.95 + beadRim * 0.35 + ring * amp * 1.1) * 0.5;
  float core = (bead * 0.24 + beadRim * 0.22 + wake * 0.10 + ring * amp * 0.24) * 0.5;

  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), avgLab, energy, core), 1.0);
}
`;

// 4. Checkbox & Radio (Crisp Optical Geometry + Chromatic Cohesion + Tactile Ripple at 50% hue)
const COHESION_CONTROL_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uProgress; // 0 = Off, 0.5 = Partial, 1 = Checked/Selected
uniform float uHover;
uniform float uRipple;
uniform float uShape;    // 0 = Checkbox, 1 = Radio
uniform vec2 uOrigin;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform float uEdgeOnly;
uniform vec2 uPointer;
out vec4 fragColor;
${SHARED_COLOR_GLSL}
${COHESIVE_SDF_GLSL}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  float minDim = max(min(uResolution.x, uResolution.y), 1.0);
  vec2 p = uv - uResolution * 0.5;
  float aa = 0.75;
  float press = sin(clamp(uRipple, 0.0, 1.0) * 3.14159265) * 0.45;

  // Checkbox geometry: 0.0 separated pair -> 0.5 partial meniscus -> 1.0 rounded square
  float cSpan = mix(minDim * 0.26, 0.0, smoothstep(0.0, 0.92, uProgress));
  float cDotR = mix(minDim * 0.18, minDim * 0.23, smoothstep(0.0, 0.70, uProgress)) + press * (minDim * 0.015);
  float cK = minDim * (0.04 + sin(clamp(uProgress, 0.0, 1.0) * 3.14159265) * 0.16 + press * 0.04);
  float dPair = smin(
    sdCircle(p - vec2(-cSpan, 0.0), cDotR),
    sdCircle(p - vec2(cSpan, 0.0), cDotR),
    cK
  );
  float dBox = sdRoundedBox(p, vec2(minDim * 0.36 + press * (minDim * 0.015)), minDim * 0.115);
  float dCheck = mix(dPair, dBox, smoothstep(0.55, 1.0, uProgress));

  // Radio geometry: 0.0 separated pair -> liquid bridge -> 1.0 unified optical core
  float rSpan = mix(minDim * 0.26, 0.0, smoothstep(0.0, 0.92, uProgress));
  float rDotR = mix(minDim * 0.18, minDim * 0.36, smoothstep(0.24, 1.0, uProgress)) + press * (minDim * 0.015);
  float rK = minDim * (0.04 + sin(clamp(uProgress, 0.0, 1.0) * 3.14159265) * 0.17 + press * 0.04);
  float dRadio = smin(
    sdCircle(p - vec2(-rSpan, 0.0), rDotR),
    sdCircle(p - vec2(rSpan, 0.0), rDotR),
    rK
  );

  float d = mix(dCheck, dRadio, uShape);
  float shapeMask = 1.0 - smoothstep(-aa, aa, d);
  float shapeRim = exp(-pow(d / max(minDim * 0.04, 1.0), 2.0));

  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  float lr = clamp(0.5 + p.x / max(minDim * 0.36, 1.0), 0.0, 1.0);
  vec3 avgLab = mix(lab0, lab1, mix(lr, 0.5 + 0.35 * (p.x / max(minDim * 0.3, 1.0)), uProgress));

  vec2 origPx = uOrigin * uResolution;
  float rDist = length(uv - origPx);
  float waveR = mix(minDim * 0.1, minDim * 0.9, uRipple);
  float ring = exp(-pow((rDist - waveR) / max(minDim * 0.35, 1.0), 2.0));
  float amp = (1.0 - smoothstep(0.55, 1.0, uRipple)) * smoothstep(0.0, 0.06, uRipple);

  float shapeEnergy = 0.44 + uHover * 0.22 + uProgress * 0.66 + shapeRim * (0.28 + uProgress * 0.36);
  float energy = (shapeEnergy + ring * amp * 1.1) * 0.5;
  float core = (0.12 + 0.22 * uProgress + shapeRim * 0.22 + ring * amp * 0.24) * 0.5;

  vec3 col = applyPolarity(srgbToLin(uBaseColor), avgLab, energy, core);
  fragColor = vec4(col * shapeMask, shapeMask);
}
`;

// 5. Text Input & Stepper (Pointer/Caret-Following Spectral Field + Error Tint at 50% hue)
const FIELD_WELL_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uFocus;   // 0..1
uniform float uHover;   // 0..1
uniform float uError;   // 0..1
uniform float uRipple;  // 0..1 (used by Stepper)
uniform vec2 uOrigin;   // Light position / ripple origin 0..1
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColorErr;
out vec4 fragColor;
${SHARED_COLOR_GLSL}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  float x = uv.x / max(uResolution.x, 1.0);
  float minDim = min(uResolution.x, uResolution.y);

  vec2 lightPx = uOrigin * uResolution;
  float dist = length((uv - lightPx) * vec2(0.55, 1.0));
  float spot = exp(-(dist * dist) / max(minDim * minDim * 2.4, 1.0));

  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  vec3 labErr = linSrgbToOklab(srgbToLin(uColorErr));
  vec3 avgLab = mix(mix(lab0, lab1, smoothstep(0.1, 0.9, mix(x, uOrigin.x, 0.45))), labErr, uError);

  vec2 origPx = uOrigin * uResolution;
  float rDist = length(uv - origPx);
  float maxR = length(uResolution) * 0.85;
  float waveR = mix(minDim * 0.1, maxR, uRipple);
  float ring = exp(-pow((rDist - waveR) / max(minDim * 0.65, 1.0), 2.0));
  float amp = (1.0 - smoothstep(0.55, 1.0, uRipple)) * smoothstep(0.0, 0.06, uRipple);

  float field = 0.058 + uHover * spot * 0.44 + uFocus * (0.24 + spot * 0.42) + uError * 0.38;
  float energy = (field + ring * amp * 1.15) * 0.5;
  float core = (spot * (uHover * 0.12 + uFocus * 0.16) + ring * amp * 0.22) * 0.5;

  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), avgLab, energy, core), 1.0);
}
`;

// 6. Overlay Surface (Bottom Sheet, Dialog, Toast — Subtle Spectral Field + Entrance Ripple)
const OVERLAY_SURFACE_FRAG = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform vec3 uBaseColor;
uniform float uError;
uniform float uRipple;
uniform vec2 uOrigin;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColorErr;
out vec4 fragColor;
${SHARED_COLOR_GLSL}

void main() {
  vec2 uv = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y);
  vec2 norm = uv / max(uResolution, vec2(1.0));
  float minDim = min(uResolution.x, uResolution.y);

  // Subtle ambient wash biased toward top & pointer
  vec2 origPx = uOrigin * uResolution;
  float dist = length(uv - origPx);
  float maxR = length(uResolution) * 0.95;
  float waveR = mix(minDim * 0.08, maxR, uRipple);
  float ring = exp(-pow((dist - waveR) / max(minDim * 0.45, 1.0), 2.0));
  float amp = (1.0 - smoothstep(0.55, 1.0, uRipple)) * smoothstep(0.0, 0.06, uRipple);

  float topWash = exp(-norm.y * 2.2) * 0.28;
  float spot = exp(-(dist * dist) / max(minDim * minDim * 1.4, 1.0)) * 0.22;

  vec3 lab0 = linSrgbToOklab(srgbToLin(uColor0));
  vec3 lab1 = linSrgbToOklab(srgbToLin(uColor1));
  vec3 labErr = linSrgbToOklab(srgbToLin(uColorErr));
  vec3 avgLab = mix(mix(lab0, lab1, smoothstep(0.1, 0.9, norm.x)), labErr, uError);

  float energy = (topWash + spot + uError * 0.26 + ring * amp * 1.05) * 0.5;
  float core = (ring * amp * 0.20) * 0.5;
  fragColor = vec4(applyPolarity(srgbToLin(uBaseColor), avgLab, energy, core), 1.0);
}
`;

function getOverlayBase(): RgbColor {
  return isDarkTheme() ? hexToRgb("#13161D") : hexToRgb("#FAF9F6");
}

function getLightWellBase(): RgbColor {
  return isDarkTheme() ? hexToRgb("#0C0F15") : hexToRgb("#F1EEE7");
}

let sharedGlCanvas: HTMLCanvasElement | null = null;
let sharedGl: WebGL2RenderingContext | null = null;
let sharedVao: WebGLVertexArrayObject | null = null;
const programCache = new Map<string, WebGLProgram>();

function getSharedGl() {
  if (!sharedGlCanvas) {
    sharedGlCanvas = document.createElement("canvas");
    sharedGl = sharedGlCanvas.getContext("webgl2", {
      antialias: false,
      depth: false,
      stencil: false,
    });
    if (sharedGl) {
      if ("drawingBufferColorSpace" in sharedGl) {
        try {
          (
            sharedGl as WebGL2RenderingContext & { drawingBufferColorSpace: string }
          ).drawingBufferColorSpace = "display-p3";
        } catch {
          // Fallback
        }
      }
      sharedVao = sharedGl.createVertexArray();
    }
  }
  return sharedGl && sharedGlCanvas && sharedVao
    ? { gl: sharedGl, glCanvas: sharedGlCanvas, vao: sharedVao }
    : null;
}

function setupSurface(canvas: HTMLCanvasElement, fragSrc: string) {
  const ctx = canvas.getContext("2d", { colorSpace: "display-p3" }) ?? canvas.getContext("2d");
  const shared = getSharedGl();
  if (!ctx || !shared) return null;

  const { gl, glCanvas, vao } = shared;
  let program = programCache.get(fragSrc);
  if (!program) {
    const compiled = compileProgram(gl, fragSrc);
    if (!compiled) return null;
    program = compiled;
    programCache.set(fragSrc, program);
  }

  const syncSize = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 1);
    const h = Math.max(rect.height, 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    return { w, h };
  };

  const begin = () => {
    if (glCanvas.width !== canvas.width) glCanvas.width = canvas.width;
    if (glCanvas.height !== canvas.height) glCanvas.height = canvas.height;
  };

  const commit = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(glCanvas, 0, 0, canvas.width, canvas.height);
  };

  return { gl, program, vao, syncSize, begin, commit };
}

export interface ComponentSurfaceHandle {
  sync: () => void;
}

export function mountShaderButton(
  btn: HTMLButtonElement,
  options: {
    variant: "primary" | "secondary" | "warm" | "danger";
    disabled?: boolean;
  },
): ComponentSurfaceHandle {
  const canvas = btn.querySelector<HTMLCanvasElement>(".comp-btn-canvas");
  if (!canvas) return { sync: () => {} };

  const surf = setupSurface(canvas, BUTTON_SURFACE_FRAG);
  const restHover =
    options.variant === "primary"
      ? 0.72
      : options.variant === "warm" || options.variant === "danger"
        ? 0.28
        : 0;
  const hoverSpring = new SpringValue(restHover, 18, 0.78);
  const rippleSpring = new SpringValue(1, 7.5, 0.96);
  let ox = 0.5;
  let oy = 0.5;
  let px = 0.5;
  let py = 0.5;
  let phase = 0.4;
  let scheduled = false;
  let internalRaf: number | null = null;
  let lastInternalTime: number | null = null;

  const render = () => {
    if (!surf) return;
    const { gl, program, vao } = surf;
    if (canvas.width <= 1 || canvas.height <= 1) surf.syncSize();
    if (canvas.width <= 1 || canvas.height <= 1) return;

    const pal = getSurfacePalette();
    const base = options.variant === "secondary" ? pal.base : getOverlayBase();
    let c0 = pal.primary;
    let c1 = pal.secondary;
    if (options.variant === "warm") {
      c0 = pal.warm;
      c1 = pal.secondary;
    } else if (options.variant === "danger") {
      c0 = pal.error;
      c1 = pal.warm;
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    surf.begin();
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(gl.getUniformLocation(program, "uResolution"), canvas.width, canvas.height);
    gl.uniform3f(gl.getUniformLocation(program, "uBaseColor"), base.r, base.g, base.b);
    gl.uniform1f(gl.getUniformLocation(program, "uHover"), hoverSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uRipple"), rippleSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uPhase"), phase);
    gl.uniform2f(gl.getUniformLocation(program, "uOrigin"), ox, oy);
    gl.uniform3f(gl.getUniformLocation(program, "uColor0"), c0.r, c0.g, c0.b);
    gl.uniform3f(gl.getUniformLocation(program, "uColor1"), c1.r, c1.g, c1.b);
    gl.uniform1f(
      gl.getUniformLocation(program, "uEdgeOnly"),
      options.variant === "primary" ? 1.0 : 0.0,
    );
    gl.uniform2f(gl.getUniformLocation(program, "uPointer"), px, py);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    surf.commit();
  };

  const animateInternal = options.variant === "primary" && !options.disabled;

  const startInternalLoop = () => {
    if (!animateInternal || internalRaf !== null) return;
    lastInternalTime = null;
    const loop = (now: number) => {
      if (canvas.closest("[hidden]")) {
        internalRaf = null;
        lastInternalTime = null;
        return;
      }
      const dt =
        lastInternalTime === null
          ? 1 / 60
          : Math.min(Math.max((now - lastInternalTime) / 1000, 0.001), 0.05);
      lastInternalTime = now;
      phase = (phase + dt * 1.05) % (Math.PI * 2);
      render();
      internalRaf = requestAnimationFrame(loop);
    };
    internalRaf = requestAnimationFrame(loop);
  };

  const drive = () => {
    if (scheduled) return;
    scheduled = true;
    scheduleMotion((dt) => {
      const m1 = hoverSpring.step(dt);
      const m2 = rippleSpring.step(dt);
      render();
      const keepGoing = m1 || m2;
      if (!keepGoing) scheduled = false;
      return keepGoing;
    });
  };

  if (!options.disabled) {
    btn.addEventListener("pointerenter", () => {
      hoverSpring.setTarget(options.variant === "primary" ? 1.05 : 0.65);
      drive();
    });
    btn.addEventListener("pointermove", (e) => {
      if (options.variant === "primary") {
        const rect = btn.getBoundingClientRect();
        px = (e.clientX - rect.left) / Math.max(rect.width, 1);
        py = (e.clientY - rect.top) / Math.max(rect.height, 1);
        render();
      }
    });
    btn.addEventListener("pointerleave", () => {
      hoverSpring.setTarget(restHover);
      drive();
    });
    btn.addEventListener("pointerdown", (e) => {
      const rect = btn.getBoundingClientRect();
      ox = (e.clientX - rect.left) / Math.max(rect.width, 1);
      oy = (e.clientY - rect.top) / Math.max(rect.height, 1);
      rippleSpring.setTarget(0, true);
      rippleSpring.setTarget(1);
      drive();
    });
  }

  new ResizeObserver(() => {
    surf?.syncSize();
    render();
    if (animateInternal && !canvas.closest("[hidden]")) startInternalLoop();
  }).observe(canvas);
  onThemeChange(render);

  return {
    sync: () => {
      surf?.syncSize();
      render();
      startInternalLoop();
    },
  };
}

export function mountLensToggle(
  root: HTMLElement,
  options: { initial?: boolean; disabled?: boolean; onChange?: (on: boolean) => void },
): ComponentSurfaceHandle {
  const canvas = root.querySelector<HTMLCanvasElement>(".comp-toggle-canvas");
  if (!canvas) return { sync: () => {} };

  const surf = setupSurface(canvas, TOGGLE_LENS_FRAG);
  let active = Boolean(options.initial);
  const progSpring = new SpringValue(active ? 1 : 0, 17, 0.64);
  const hoverSpring = new SpringValue(0, 18, 0.78);
  const rippleSpring = new SpringValue(1, 7.5, 0.96);
  let ox = 0.5;
  let oy = 0.5;
  let scheduled = false;

  const render = () => {
    if (!surf) return;
    const { gl, program, vao } = surf;
    if (canvas.width <= 1 || canvas.height <= 1) surf.syncSize();
    if (canvas.width <= 1 || canvas.height <= 1) return;

    const pal = getSurfacePalette();
    const base = getLightWellBase();
    gl.viewport(0, 0, canvas.width, canvas.height);
    surf.begin();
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
    gl.uniform1f(gl.getUniformLocation(program, "uEdgeOnly"), 0.0);
    gl.uniform2f(gl.getUniformLocation(program, "uPointer"), 0.5, 0.5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    surf.commit();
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
    let pressing = false;
    let slid = false;
    let downX = 0;
    let slideValue = active ? 1 : 0;
    let suppressNextClick = false;

    const triggerRippleAt = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      ox = (clientX - rect.left) / Math.max(rect.width, 1);
      oy = (clientY - rect.top) / Math.max(rect.height, 1);
      rippleSpring.setTarget(0, true);
      rippleSpring.setTarget(1);
    };

    const commitState = (next: boolean) => {
      const changed = next !== active;
      active = next;
      root.setAttribute("aria-checked", String(active));
      root.classList.toggle("is-on", active);
      progSpring.setTarget(active ? 1 : 0);
      drive();
      if (changed) options.onChange?.(active);
    };

    root.addEventListener("pointerenter", () => {
      hoverSpring.setTarget(1);
      drive();
    });
    root.addEventListener("pointerleave", () => {
      if (!pressing) {
        hoverSpring.setTarget(0);
        drive();
      }
    });
    root.addEventListener("pointerdown", (e) => {
      pressing = true;
      slid = false;
      downX = e.clientX;
      slideValue = active ? 1 : 0;
      root.setPointerCapture(e.pointerId);
      triggerRippleAt(e.clientX, e.clientY);
      drive();
    });
    root.addEventListener("pointermove", (e) => {
      if (!pressing) return;
      if (Math.abs(e.clientX - downX) > 4) slid = true;
      if (!slid) return;
      const rect = canvas.getBoundingClientRect();
      const pad = rect.height * 0.5;
      slideValue = Math.max(
        0,
        Math.min(1, (e.clientX - (rect.left + pad)) / Math.max(rect.width - pad * 2, 1)),
      );
      progSpring.setTarget(slideValue);
      drive();
    });
    const finishSlide = (e: PointerEvent) => {
      if (!pressing) return;
      pressing = false;
      hoverSpring.setTarget(0);
      if (slid) {
        suppressNextClick = true;
        triggerRippleAt(e.clientX, e.clientY);
        commitState(slideValue >= 0.5);
      } else {
        triggerRippleAt(e.clientX, e.clientY);
        drive();
      }
    };
    root.addEventListener("pointerup", finishSlide);
    root.addEventListener("pointercancel", finishSlide);
    root.addEventListener("click", (e) => {
      if (suppressNextClick) {
        suppressNextClick = false;
        return;
      }
      if (e.detail === 0) {
        ox = active ? 0.8 : 0.2;
        oy = 0.5;
        rippleSpring.setTarget(0, true);
        rippleSpring.setTarget(1);
      }
      commitState(!active);
    });
  }

  new ResizeObserver(() => {
    surf?.syncSize();
    render();
  }).observe(canvas);
  onThemeChange(render);

  return {
    sync: () => {
      surf?.syncSize();
      render();
    },
  };
}

export interface CohesionControlHandle extends ComponentSurfaceHandle {
  setProgress: (next: number) => void;
  pulse: (nx?: number, ny?: number) => void;
}

export function mountCohesionControl(
  canvas: HTMLCanvasElement,
  options: { initial?: number; disabled?: boolean; shape?: "checkbox" | "radio" },
): CohesionControlHandle {
  const surf = setupSurface(canvas, COHESION_CONTROL_FRAG);
  const progSpring = new SpringValue(options.initial ?? 0, 17, 0.64);
  const hoverSpring = new SpringValue(0, 18, 0.78);
  const rippleSpring = new SpringValue(1, 7.5, 0.96);
  const shapeVal = options.shape === "radio" ? 1 : 0;
  let ox = 0.5;
  let oy = 0.5;
  let scheduled = false;

  const render = () => {
    if (!surf) return;
    const { gl, program, vao } = surf;
    if (canvas.width <= 1 || canvas.height <= 1) surf.syncSize();
    if (canvas.width <= 1 || canvas.height <= 1) return;

    const pal = getSurfacePalette();
    const base = getLightWellBase();
    gl.viewport(0, 0, canvas.width, canvas.height);
    surf.begin();
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(gl.getUniformLocation(program, "uResolution"), canvas.width, canvas.height);
    gl.uniform3f(gl.getUniformLocation(program, "uBaseColor"), base.r, base.g, base.b);
    gl.uniform1f(gl.getUniformLocation(program, "uProgress"), progSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uHover"), hoverSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uRipple"), rippleSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uShape"), shapeVal);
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
    gl.uniform1f(gl.getUniformLocation(program, "uEdgeOnly"), 0.0);
    gl.uniform2f(gl.getUniformLocation(program, "uPointer"), 0.5, 0.5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    surf.commit();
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
    const host = canvas.parentElement ?? canvas;
    host.addEventListener("pointerenter", () => {
      hoverSpring.setTarget(1);
      drive();
    });
    host.addEventListener("pointerleave", () => {
      hoverSpring.setTarget(0);
      drive();
    });
  }

  new ResizeObserver(() => {
    surf?.syncSize();
    render();
  }).observe(canvas);
  onThemeChange(render);

  return {
    sync: () => {
      surf?.syncSize();
      render();
    },
    setProgress: (next: number) => {
      progSpring.setTarget(Math.max(0, Math.min(1, next)));
      drive();
    },
    pulse: (nx = 0.5, ny = 0.5) => {
      ox = nx;
      oy = ny;
      rippleSpring.setTarget(0, true);
      rippleSpring.setTarget(1);
      drive();
    },
  };
}

export interface FieldWellHandle extends ComponentSurfaceHandle {
  setFocus: (focused: boolean) => void;
  setHover: (hovered: boolean) => void;
  setLightPos: (nx: number, ny?: number) => void;
  setError: (err: boolean) => void;
  pulse: (nx?: number, ny?: number) => void;
}

export function mountFieldWell(canvas: HTMLCanvasElement): FieldWellHandle {
  const surf = setupSurface(canvas, FIELD_WELL_FRAG);
  const focusSpring = new SpringValue(0, 16, 0.78);
  const hoverSpring = new SpringValue(0, 16, 0.78);
  const errorSpring = new SpringValue(0, 16, 0.78);
  const lightX = new SpringValue(0.35, 16, 0.78);
  const lightY = new SpringValue(0.5, 16, 0.78);
  const rippleSpring = new SpringValue(1, 7.5, 0.96);
  let scheduled = false;

  const render = () => {
    if (!surf) return;
    const { gl, program, vao } = surf;
    if (canvas.width <= 1 || canvas.height <= 1) surf.syncSize();
    if (canvas.width <= 1 || canvas.height <= 1) return;

    const pal = getSurfacePalette();
    const base = getLightWellBase();
    gl.viewport(0, 0, canvas.width, canvas.height);
    surf.begin();
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(gl.getUniformLocation(program, "uResolution"), canvas.width, canvas.height);
    gl.uniform3f(gl.getUniformLocation(program, "uBaseColor"), base.r, base.g, base.b);
    gl.uniform1f(gl.getUniformLocation(program, "uFocus"), focusSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uHover"), hoverSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uError"), errorSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uRipple"), rippleSpring.value);
    gl.uniform2f(gl.getUniformLocation(program, "uOrigin"), lightX.value, lightY.value);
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
    gl.uniform3f(
      gl.getUniformLocation(program, "uColorErr"),
      pal.error.r,
      pal.error.g,
      pal.error.b,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    surf.commit();
  };

  const drive = () => {
    if (scheduled) return;
    scheduled = true;
    scheduleMotion((dt) => {
      const m1 = focusSpring.step(dt);
      const m2 = hoverSpring.step(dt);
      const m3 = errorSpring.step(dt);
      const m4 = lightX.step(dt);
      const m5 = lightY.step(dt);
      const m6 = rippleSpring.step(dt);
      render();
      const moving = m1 || m2 || m3 || m4 || m5 || m6;
      if (!moving) scheduled = false;
      return moving;
    });
  };

  new ResizeObserver(() => {
    surf?.syncSize();
    render();
  }).observe(canvas);
  onThemeChange(render);

  return {
    sync: () => {
      surf?.syncSize();
      render();
    },
    setFocus: (focused: boolean) => {
      focusSpring.setTarget(focused ? 1 : 0);
      drive();
    },
    setHover: (hovered: boolean) => {
      hoverSpring.setTarget(hovered ? 1 : 0);
      drive();
    },
    setLightPos: (nx: number, ny = 0.5) => {
      lightX.setTarget(Math.max(0.05, Math.min(0.95, nx)));
      lightY.setTarget(Math.max(0.1, Math.min(0.9, ny)));
      drive();
    },
    setError: (err: boolean) => {
      errorSpring.setTarget(err ? 1 : 0);
      drive();
    },
    pulse: (nx = 0.5, ny = 0.5) => {
      lightX.setTarget(nx, true);
      lightY.setTarget(ny, true);
      rippleSpring.setTarget(0, true);
      rippleSpring.setTarget(1);
      drive();
    },
  };
}

export interface ChipSurfaceHandle extends ComponentSurfaceHandle {
  setSelected: (selected: boolean) => void;
}

export function mountFilterChip(
  btn: HTMLButtonElement,
  initialSelected = false,
): ChipSurfaceHandle {
  const canvas = btn.querySelector<HTMLCanvasElement>(".comp-btn-canvas");
  if (!canvas) return { sync: () => {}, setSelected: () => {} };

  const surf = setupSurface(canvas, BUTTON_SURFACE_FRAG);
  let selected = initialSelected;
  const hoverSpring = new SpringValue(selected ? 0.65 : 0, 18, 0.78);
  const rippleSpring = new SpringValue(1, 7.5, 0.96);
  let ox = 0.5;
  let oy = 0.5;
  let scheduled = false;

  const render = () => {
    if (!surf) return;
    const { gl, program, vao } = surf;
    if (canvas.width <= 1 || canvas.height <= 1) surf.syncSize();
    if (canvas.width <= 1 || canvas.height <= 1) return;

    const pal = getSurfacePalette();
    const base = selected ? getOverlayBase() : pal.base;
    gl.viewport(0, 0, canvas.width, canvas.height);
    surf.begin();
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(gl.getUniformLocation(program, "uResolution"), canvas.width, canvas.height);
    gl.uniform3f(gl.getUniformLocation(program, "uBaseColor"), base.r, base.g, base.b);
    gl.uniform1f(gl.getUniformLocation(program, "uHover"), hoverSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uRipple"), rippleSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uPhase"), 0.8);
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
    gl.uniform1f(gl.getUniformLocation(program, "uEdgeOnly"), 0.0);
    gl.uniform2f(gl.getUniformLocation(program, "uPointer"), 0.5, 0.5);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    surf.commit();
  };

  const drive = () => {
    if (scheduled) return;
    scheduled = true;
    scheduleMotion((dt) => {
      const m1 = hoverSpring.step(dt);
      const m2 = rippleSpring.step(dt);
      render();
      const moving = m1 || m2;
      if (!moving) scheduled = false;
      return moving;
    });
  };

  btn.addEventListener("pointerenter", () => {
    if (!selected) hoverSpring.setTarget(0.32);
    drive();
  });
  btn.addEventListener("pointerleave", () => {
    hoverSpring.setTarget(selected ? 0.65 : 0);
    drive();
  });
  btn.addEventListener("pointerdown", (e) => {
    const rect = btn.getBoundingClientRect();
    ox = (e.clientX - rect.left) / Math.max(rect.width, 1);
    oy = (e.clientY - rect.top) / Math.max(rect.height, 1);
    rippleSpring.setTarget(0, true);
    rippleSpring.setTarget(1);
    drive();
  });

  new ResizeObserver(() => {
    surf?.syncSize();
    render();
  }).observe(canvas);
  onThemeChange(render);

  return {
    sync: () => {
      surf?.syncSize();
      render();
    },
    setSelected: (next: boolean) => {
      selected = next;
      hoverSpring.setTarget(next ? 0.65 : 0);
      drive();
    },
  };
}

export interface SliderSurfaceHandle extends ComponentSurfaceHandle {
  setValue: (nextNorm: number, instant?: boolean) => void;
}

export function mountWakeSlider(
  canvas: HTMLCanvasElement,
  options: {
    initial?: number;
    thermal?: boolean;
    onValue?: (value: number) => void;
  },
): SliderSurfaceHandle {
  const surf = setupSurface(canvas, SLIDER_WAKE_FRAG);
  if (!surf) return { sync: () => {}, setValue: () => {} };
  const initial = options.initial ?? 0.5;
  const progSpring = new SpringValue(initial, 24, 0.85);
  const hoverSpring = new SpringValue(0, 18, 0.78);
  const rippleSpring = new SpringValue(1, 7.5, 0.96);
  let ox = initial;
  let oy = 0.5;
  let scheduled = false;

  const render = () => {
    if (!surf) return;
    const { gl, program, vao } = surf;
    if (canvas.width <= 1 || canvas.height <= 1) surf.syncSize();
    if (canvas.width <= 1 || canvas.height <= 1) return;

    const pal = getSurfacePalette();
    const base = getLightWellBase();
    gl.viewport(0, 0, canvas.width, canvas.height);
    surf.begin();
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(gl.getUniformLocation(program, "uResolution"), canvas.width, canvas.height);
    gl.uniform3f(gl.getUniformLocation(program, "uBaseColor"), base.r, base.g, base.b);
    gl.uniform1f(gl.getUniformLocation(program, "uProgress"), progSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uVelocity"), progSpring.velocity * 0.22);
    gl.uniform1f(gl.getUniformLocation(program, "uHover"), hoverSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uRipple"), rippleSpring.value);
    gl.uniform2f(gl.getUniformLocation(program, "uOrigin"), ox, oy);
    gl.uniform1f(gl.getUniformLocation(program, "uThermal"), options.thermal ? 1 : 0);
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
    gl.uniform3f(gl.getUniformLocation(program, "uColor2"), pal.warm.r, pal.warm.g, pal.warm.b);
    gl.uniform3f(gl.getUniformLocation(program, "uColor3"), pal.error.r, pal.error.g, pal.error.b);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    surf.commit();
  };

  const drive = () => {
    if (scheduled) return;
    scheduled = true;
    scheduleMotion((dt) => {
      const m1 = progSpring.step(dt);
      const m2 = hoverSpring.step(dt);
      const m3 = rippleSpring.step(dt);
      options.onValue?.(progSpring.value);
      render();
      const moving = m1 || m2 || m3;
      if (!moving) scheduled = false;
      return moving;
    });
  };

  let dragging = false;
  const scrub = (clientX: number) => {
    const rect = canvas.getBoundingClientRect();
    const pad = rect.height * 0.5;
    const t = Math.max(
      0,
      Math.min(1, (clientX - (rect.left + pad)) / Math.max(rect.width - pad * 2, 1)),
    );
    progSpring.setTarget(t);
    drive();
  };

  canvas.addEventListener("pointerenter", () => {
    hoverSpring.setTarget(1);
    drive();
  });
  canvas.addEventListener("pointerleave", () => {
    hoverSpring.setTarget(0);
    drive();
  });
  canvas.addEventListener("pointerdown", (e) => {
    dragging = true;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    ox = (e.clientX - rect.left) / Math.max(rect.width, 1);
    oy = (e.clientY - rect.top) / Math.max(rect.height, 1);
    rippleSpring.setTarget(0, true);
    rippleSpring.setTarget(1);
    scrub(e.clientX);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (dragging) scrub(e.clientX);
  });
  const endDrag = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    const rect = canvas.getBoundingClientRect();
    ox = (e.clientX - rect.left) / Math.max(rect.width, 1);
    oy = (e.clientY - rect.top) / Math.max(rect.height, 1);
    rippleSpring.setTarget(0, true);
    rippleSpring.setTarget(1);
    drive();
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  new ResizeObserver(() => {
    surf?.syncSize();
    render();
  }).observe(canvas);
  onThemeChange(render);

  options.onValue?.(initial);

  return {
    sync: () => {
      surf?.syncSize();
      render();
    },
    setValue: (nextNorm: number, instant = false) => {
      const clamped = Math.min(Math.max(nextNorm, 0), 1);
      progSpring.setTarget(clamped, instant);
      if (instant) {
        render();
        return;
      }
      drive();
    },
  };
}

export interface OverlaySurfaceHandle extends ComponentSurfaceHandle {
  enter: (nx?: number, ny?: number) => void;
  setError: (err: boolean) => void;
}

export function mountOverlaySurface(canvas: HTMLCanvasElement): OverlaySurfaceHandle {
  const surf = setupSurface(canvas, OVERLAY_SURFACE_FRAG);
  const errorSpring = new SpringValue(0, 16, 0.78);
  const rippleSpring = new SpringValue(1, 7.2, 0.95);
  const oxSpring = new SpringValue(0.5, 14, 0.8);
  const oySpring = new SpringValue(0.15, 14, 0.8);
  let scheduled = false;

  const render = () => {
    if (!surf) return;
    const { gl, program, vao } = surf;
    if (canvas.width <= 1 || canvas.height <= 1) surf.syncSize();
    if (canvas.width <= 1 || canvas.height <= 1) return;

    const pal = getSurfacePalette();
    const base = getOverlayBase();
    gl.viewport(0, 0, canvas.width, canvas.height);
    surf.begin();
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(gl.getUniformLocation(program, "uResolution"), canvas.width, canvas.height);
    gl.uniform3f(gl.getUniformLocation(program, "uBaseColor"), base.r, base.g, base.b);
    gl.uniform1f(gl.getUniformLocation(program, "uError"), errorSpring.value);
    gl.uniform1f(gl.getUniformLocation(program, "uRipple"), rippleSpring.value);
    gl.uniform2f(gl.getUniformLocation(program, "uOrigin"), oxSpring.value, oySpring.value);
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
    gl.uniform3f(
      gl.getUniformLocation(program, "uColorErr"),
      pal.error.r,
      pal.error.g,
      pal.error.b,
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    surf.commit();
  };

  const drive = () => {
    if (scheduled) return;
    scheduled = true;
    scheduleMotion((dt) => {
      const m1 = errorSpring.step(dt);
      const m2 = rippleSpring.step(dt);
      const m3 = oxSpring.step(dt);
      const m4 = oySpring.step(dt);
      render();
      const moving = m1 || m2 || m3 || m4;
      if (!moving) scheduled = false;
      return moving;
    });
  };

  const host = canvas.parentElement;
  host?.addEventListener("pointermove", (e) => {
    const rect = canvas.getBoundingClientRect();
    oxSpring.setTarget(
      Math.max(0.05, Math.min(0.95, (e.clientX - rect.left) / Math.max(rect.width, 1))),
    );
    oySpring.setTarget(
      Math.max(0.05, Math.min(0.95, (e.clientY - rect.top) / Math.max(rect.height, 1))),
    );
    drive();
  });

  new ResizeObserver(() => {
    surf?.syncSize();
    render();
  }).observe(canvas);
  onThemeChange(render);

  return {
    sync: () => {
      surf?.syncSize();
      render();
    },
    enter: (nx = 0.5, ny = 0.15) => {
      oxSpring.setTarget(nx, true);
      oySpring.setTarget(ny, true);
      rippleSpring.setTarget(0, true);
      rippleSpring.setTarget(1);
      drive();
    },
    setError: (err: boolean) => {
      errorSpring.setTarget(err ? 1 : 0);
      drive();
    },
  };
}
