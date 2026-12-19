---
title: "Noct"
date: 2026-12-19
description: "An ambient bedside and desk clock app built in Flutter with a composable fractional grid, multiple clock faces, and OLED-friendly typography."
tags: ["FLUTTER", "DART", "DESIGN"]
type: "APP"
stack: ["Dart", "Flutter"]
icon: "schedule"
github: "https://github.com/maranix/noct"
---

Noct is an ambient bedside and workspace display app built with Flutter. It shows glanceable time and date from across a room on an OLED-friendly dark canvas without asking for attention. Currently in early beta (`1.0.0-beta`).

## How It Works

Instead of hard-coding one or two clock layouts, Noct models the screen as a composable fractional grid powered by `flutter_layout_grid`. Each cell holds an independent tile with its own span constraints and supports separate landscape and portrait presets (`Classic Bedside` and `Split Date`).

Recent work added digital, editorial, analog, stacked, and word clock faces, standalone day and date tiles, a tile showcase with split controls, and an edit mode for rearranging faces on the device.

## Features

- **Variable typography**: Uses Fredoka with tabular digits so numbers stay steady as seconds and minutes change.
- **Clock faces**: Digital, editorial, analog, stacked, and word variants.
- **Hidden settings**: Long-press or double-tap anywhere on the canvas to open settings, toggle 24-hour time, lock orientation (`Auto` / `Portrait` / `Landscape`), or switch faces.
- **Local persistence**: Preferences and face choices are stored via `shared_preferences`.

## Stack Under the Hood

Noct also acts as a real-world testbed for my own Dart packages:

- [`circuitry_flutter`](https://pub.dev/packages/circuitry_flutter) for DI scoping and lifecycle management
- [`analyzer_kit_annotation`](https://pub.dev/packages/analyzer_kit_annotation) for value equality and data class generation
- `flutter_layout_grid` for proportional grid placement
- `shared_preferences` and `intl` for persistence and locale formatting
