---
title: "Dichroic v4.1: An Optical, Edge-Free Reactive Design System"
date: 2026-12-19
category: "Design"
---

Most UI design systems lean on the same toolbox to separate content: `1px` borders, drop shadows, or frosted glass blur. In **Dichroic v4.1**, I explored a different premise: replace boxed chrome with a three-plane optical hierarchy, OKLab legibility envelopes, role-bound WebGL2 shaders, and calibrated spring physics attached to native elements and `<dichroic-*>` controls.

## Three-Plane Optical Hierarchy

Every surface sits on one of three explicit planes:

- **Plane 0 (Canvas, `--surface-canvas`)**: A single continuous base substrate carrying only quiet ambient depth.
- **Plane 1 (Region, `--surface-elevated`)**: Separated by a calibrated tonal step and an optional soft inner optical rim (`--surface-rim`). Reactive light composites transparently over the region instead of repainting an opaque rectangle.
- **Plane 2 (Instrument, `--surface-well` / `--surface-overlay`)**: Interactive controls with deterministic resting silhouettes and unified reaction physics.

Every screen also has to pass what I called the **Freeze Test**: it remains 100% legible and clearly interactive even when idle animation is paused.

## One Semantic Job per Shader

Rather than slapping decorative WebGL effects everywhere, each shader in v4.1 maps to a single interaction role on a shared WebGL2 context:

| Shader | Role |
| --- | --- |
| `field` | Ambient Plane 0 and stage depth (low frequency, quiet) |
| `lens` | Pointer focus and containment reveal |
| `wake` | Continuous direct manipulation (sliders, scrubbers) |
| `ripple` | Discrete commit or tap impulse that settles to rest |
| `caustic` | Singular focal emphasis (capped to one hero or primary CTA) |
| `spectrum` | Semantic data and value encoding (progress, thermal, ranges) |

## OKLab Legibility Envelopes

Each shader reads the active CSS custom properties (`--surface-canvas`, `--surface-elevated`, `--surface-well`, `--surface-overlay`, `--accent-*`) and enforces polarity-safe OKLab lightness bounds by surface role:

- **Dark mode (`#090B10`)**: Chroma carries the vibrancy while text-safe lightness stays capped so `#F4F6FB` and `#8E97AD` ink stay crisp.
- **Light mode (`#F4F2EC`)**: Translucent optical gel tints sit over warm paper with lightness floored so `#111521` and `#596275` ink stay readable.

Accents blend in OKLab across cyan (`#00D4FF` / `#0077CC`), magenta (`#FF2E93` / `#D91463`), violet (`#8B5CF6` / `#6D28D9`), amber, mint, and crimson.

## Layout-Safe Tactile Physics

Interactions run on calibrated underdamped springs (`SpringValue`, `Spring2D`, `attachTactile`). Motion uses GPU transforms, shader uniforms, and `wght` modulation while keeping `wdth` static by default so text never reflows mid-interaction.

- [Dichroic on Codeberg](https://codeberg.org/dichroic/dichroic)
