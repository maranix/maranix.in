---
title: "Daxle 5.1: Dropping Functional Types to Focus on Queries, Concurrency, and State Machines"
date: 2026-10-03
category: "Release"
---

When I first published Daxle, it was a functional programming toolkit built around `Option`, `Either`, `Task`, and `TaskEither`. Over the last few releases, the parts people actually reached for were `QueryMap` and `Concurrency`.

In Daxle 5.1, I made that focus explicit. `Option`, `Either`, `Task`, `TaskEither`, and `Unit` are completely removed.

## A Smaller, Sharper Surface

The library now splits into two clean entrypoints so IDE autocomplete stays focused:

- **`package:daxle/daxle.dart`**: Core annotations, data classes, zero-cost `QueryMap` lookups, field redaction, and preview state machine primitives.
- **`package:daxle/async.dart`**: `Concurrency`, `Pool` and `PoolResource` (from `package:pool`), complete `stream_transform` re-exports (`debounce`, `throttle`, `audit`, `buffer`, `combineLatest`, `merge`, `switchMap`, `scan`, `tap`, `whereType`), plus `FutureGroup`, `AsyncCache`, and `StreamQueue`.

Under the hood, `Concurrency` now delegates worker scheduling to `package:pool` while keeping the exact same public API and `shouldStop` early termination behavior. You can also call `Concurrency.createPool()` when you want a `Pool` directly.

## New in 5.1

### Sensitive Field Redaction (`@redact` / `Redact`)
Annotate API keys, tokens, or PII with `@redact` or `Redact(mask: '...', preserveLength: bool)` to sanitize them in `toString()` and `toDebugMap()` while keeping wire-format `toMap()` output unchanged.

### State Machine & Workflows (Preview)
Daxle 5.1 ships an experimental state machine API:

- `@StateMachine([Flow(...)])` marks a class for compile-time validated state machine synthesis.
- `Flow(from: ..., to: ..., using: ...)` models directed state transitions and event triggers.
- `TransitionScope<TState>` gives async handlers `getActiveState`, `isCurrent`, and `transit(nextState)`.
- `InvalidFlowException` catches illegal transitions or unauthorized event dispatches.

This API is still preview and experimental, so the generated mixin contracts may evolve before stabilizing.

## Upgrade

If you still rely on `Option` or `Either`, stay on `4.x`. If you use Daxle for `QueryMap`, concurrency, and stream utilities, 5.1 trims the parts that got in the way.

- [Official Documentation](https://daxle.maranix.in)
- [Daxle on pub.dev](https://pub.dev/packages/daxle)
- [GitHub Repository](https://github.com/maranix/daxle)
