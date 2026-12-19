---
title: "Mobile Development Skills"
date: 2026-11-26
description: "Agent skills that give coding assistants a shared engineering baseline across Android, iOS, Flutter, and Kotlin Multiplatform."
tags: ["AI", "MOBILE", "TOOLING"]
type: "TOOLING"
stack: ["Agent Skills", "Android", "iOS", "Flutter", "KMP"]
icon: "smartphone"
github: "https://github.com/maranix/mobile-development-skills"
---

Mobile Development Skills is an open-source pair of [Agent Skills](https://agentskills.io) that teach coding assistants how to work cleanly inside Android, iOS, Flutter, and Kotlin Multiplatform repos.

It works with 7 agents that support the Agent Skills format, including Claude Code, Codex, Gemini CLI, Antigravity, OpenCode, Cursor, and GitHub Copilot.

## Included Skills

### `mobile-conventions`
A model-invocable reference covering architecture, naming, state ownership, navigation, DI, persistence, error handling, lint, testing, accessibility, and documentation hygiene. It pairs one shared spine with four stack references:

- Android (Kotlin, Compose)
- iOS (Swift, SwiftUI)
- Flutter (Dart)
- Kotlin Multiplatform

It also ships a pass/fail review checklist and a planning guide so docs stay concise snapshots of current state instead of turning into sprawling logs.

### `mobile-scaffold`
An explicit-only workflow for starting a new mobile app. It reads your brief, infers the stack and defaults, asks only for missing choices, and runs the platform's official generator first. Then it wires up DI, lint, CI, navigation, a test harness, accessibility basics, `docs/architecture.md`, `docs/plan.md`, and optional `AGENTS.md` instructions.

## Core Principles

- **Language-level syntax**: Checks the project's build file first and uses the newest idioms supported by that SDK version (for example Dart primary constructors at 3.13+, dot shorthands at 3.10+, and patterns at 3.0+).
- **Seams over folder trees**: Keeps boundaries between UI, logic, data, and platform code narrow and testable rather than enforcing rigid directory templates.
- **Official generators first**: Never hand-builds a project tree when an official CLI or wizard exists, and never downgrades toolchain versions just to satisfy a third-party tool.
- **Cheap feedback loops**: Compiles the touched target and runs one filtered test in the inner loop, then runs the full formatter, linter, test suite, and build once per batch.
