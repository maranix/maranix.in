---
title: "Introducing Circuitry: Zero-Codegen Dependency Injection Backed by a DAG"
date: 2026-12-12
category: "Release"
---

Most dependency injection packages in Dart pick one of two trade-offs. You either run `build_runner` to wire up annotations, or you use a runtime service locator that only tells you about a missing registration when a screen tries to read it.

I built [Circuitry](https://github.com/maranix/circuitry) to avoid both. It is a pure Dart 3.14+ dependency injection engine backed by a Directed Acyclic Graph (DAG), paired with Flutter bindings, an opt-in DevTools extension, and a first-party analyzer plugin.

## Validate the Graph Before Building Anything

When you call `Circuit.build(wires)`, Circuitry validates the entire graph before instantiating a single object:

- Duplicate keys throw `DuplicateWireException`
- Missing dependencies throw `MissingWireException`
- Cycles throw `CircularDependencyException` with the exact cycle path

Because it uses Dart 3.14+ primary constructors, record tuple keys `(Type, Enum?)`, and typed accumulator chains (`.takes<A>()`, `.takesTagged<B, K>(tag)`), there is nothing to generate ahead of time and no reflection at runtime.

```dart
final circuit = await Circuit.build(
  [
    Wire.tag(
      () => const DatabaseConfig('app.db'),
      tag: Environment.prod,
    ),
    AsyncWire.takesTagged<DatabaseConfig, Environment>(Environment.prod).to(
      (config) async => DatabaseService(config),
      onDispose: (service) => service.close(),
    ),
    Wire.takes<DatabaseService>().to(UserService.new),
    TriggerWire.takes<UserService>().to(SendEmailAction.new),
  ],
  debugTag: 'main_circuit',
);

final userService = circuit.get<UserService>();
```

## Parallel Waves and Safe Rollback

Independent `AsyncWire` entries resolve concurrently wave by wave using `Future.wait` with `eagerError: true`. If any wave throws during startup, Circuitry rolls back and disposes every instance created in earlier waves in reverse topological order.

Teardown uses the same order in reverse (`leaves -> roots`), awaits async `onDispose` hooks concurrently, and collects any failures into a `DisposalException`.

## Keeping the Core Small

The repository is split into four packages so you only ship what you use:

- **`circuitry`** (~28 KB): Pure Dart engine with zero Flutter dependencies.
- **`circuitry_flutter`**: Adds `CircuitProvider`, `CircuitBuilder`, `InheritedWidget` scoping, `CircuitState` matching, and automatic disposal on unmount.
- **`circuitry_devtools_extension`**: Published as an opt-in `dev_dependency` so the 15 MB compiled DevTools UI stays out of the core package. It adds an interactive DAG canvas, wave waterfall profiler, and live wire inspector.
- **`circuitry_analyzer_plugin`**: Runs inside the Dart Analysis Server isolate to flag missing wires, duplicate keys, and bad async factories while you type.

In profile and release builds, `CircuitRegistry` and `debugTag` compile down to no-ops and tree-shake cleanly.

## Where It Stands

Circuitry is at `0.5.2`, and I am already dogfooding `circuitry_flutter` in [Noct](/work/noct). Version `0.5.2` moved compile wave bucketing into a single pass, tightened listener dispatch safety, and qualified DevTools tags.

- [Circuitry on GitHub](https://github.com/maranix/circuitry)
- [Circuitry on pub.dev](https://pub.dev/packages/circuitry)
