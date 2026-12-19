---
title: "Circuitry"
date: 2026-12-12
description: "A pure Dart 3.14+ dependency injection engine backed by a directed acyclic graph, with Flutter bindings, a static analyzer plugin, and an opt-in DevTools extension."
tags: ["DART", "FLUTTER", "DI"]
type: "LIBRARY"
stack: ["Dart", "Flutter"]
icon: "account_tree"
github: "https://github.com/maranix/circuitry"
website: "https://pub.dev/packages/circuitry"
---

Circuitry is a graph-based dependency injection engine for Dart 3.14+ and Flutter. It runs without `build_runner`, reflection, or code generation, and validates your dependency graph before creating a single instance.

## Why a Graph

Most DI containers catch missing bindings or circular dependencies at runtime when a screen happens to request them. Circuitry builds a Directed Acyclic Graph (DAG) during `Circuit.build(wires)` and throws specific errors upfront:

- `DuplicateWireException` for colliding keys
- `MissingWireException` for unregistered dependencies
- `CircularDependencyException` with the exact cycle path

Once the graph checks out, `AsyncWire` entries resolve in parallel topological waves using `Future.wait` with `eagerError: true`. If a wave fails, Circuitry rolls back and disposes the instances it already created in reverse topological order.

## Monorepo Packages

- **`circuitry`**: Pure Dart core (~28 KB) with zero Flutter dependencies. Runs on CLI, server, web, and mobile.
- **`circuitry_flutter`**: Provides `CircuitProvider`, `CircuitBuilder`, `InheritedWidget` scoping, `CircuitState` matching, and automatic unmount disposal.
- **`circuitry_devtools_extension`**: An opt-in `dev_dependency` so the 15 MB compiled DevTools UI stays out of the core package. Adds an interactive DAG canvas, wave waterfall profiler, and live wire inspector.
- **`circuitry_analyzer_plugin`**: A Dart Analysis Server plugin enabled by default. Flags missing dependencies, duplicate keys, and bad async factories right in the editor.

## Quick Example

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

In release and profile builds, `CircuitRegistry` and `debugTag` compile down to no-ops and tree-shake away. On-demand introspection (`circuit.inspect()`) can also export your graph as a Mermaid flowchart or JSON when you need to inspect wiring.
