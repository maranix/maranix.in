---
title: "Analyzer Kit 2.0: Composite Annotations, Field Redaction, and Primary Constructors"
date: 2026-11-26
category: "Release"
---

When I first released `analyzer_kit`, the goal was straightforward: hook into the Dart Analysis Server and inject boilerplate (`copyWith`, `==`, `hashCode`, `toString`, serialization) right inside the source file via IDE quick fixes.

Version 2.0 reworks how those annotations compose, adds drift detection when fields change, and catches up with Dart 3.14 primary constructors.

## `CompositeAnnotation` Replaces `@DataClass`

In v1, `@DataClass()` bundled a fixed set of flags. In v2, `DataClassRule` and `AddDataClassMethods` are gone. You define the exact bundle you want with `CompositeAnnotation`:

```dart
import 'package:analyzer_kit_annotation/analyzer_kit_annotation.dart';

const dataClass = CompositeAnnotation([
  CopyWith(),
  OverrideEquality(),
  OverrideToString(),
  Serialize(),
  Deserialize(),
]);

@dataClass
class User {
  final String name;
  final int age;

  User({required this.name, required this.age});
}
```

Applying the `AddCompositeMethods` quick fix generates every method in the bundle in one pass and formats the result with a single `DartFormatter` run. The plugin also validates entries inside `CompositeAnnotation` and warns on misplaced class or field annotations.

## Out-of-Sync Detection and Field-Level Controls

Generating boilerplate once is the easy part. Keeping it accurate after a refactor is where manual code usually breaks down.

In v2, all five rules run in a single-pass `AnalyzerKitRule` registered with `registerWarningRule`, so they work out of the box without editing `diagnostics:` in `analysis_options.yaml`. When a field is added, removed, or changes nullability, dedicated `*_out_of_sync` warnings (`copy_with_out_of_sync`, `override_equality_out_of_sync`, `override_to_string_out_of_sync`, `serialize_out_of_sync`, `deserialize_out_of_sync`) report the exact missing or extra fields.

You also get two new field-level annotations that work across primary constructor parameters, body fields, and inherited fields:

- **`@Ignore({...})`**: Skips a field for selected `ClassAnnotation` targets.
- **`@Redact({...}, placeholder)`**: Masks sensitive fields in `toString()` and serialization checks so secrets and PII stay out of logs.

## What Else Landed in 2.0

- **Primary constructor support**: Handles declaring positional and named parameters, named primary constructors, and empty `;` class bodies.
- **`FieldRename` support**: `none`, `snake`, `kebab`, `pascal`, and `screamingSnake` across `@Serialize`, `@Deserialize`, and sync checks.
- **Six force-regenerate assists**: Regenerate any individual method or an entire composite bundle in place.
- **Nullable-aware `copyWith` and multiline `toString()`**: Opt in via `@CopyWith(nullable: true)` (`T? Function()?`) and `@OverrideToString(multiline: true)`.
- **Richer types**: Generic classes (`Box<T>`), `DateTime`, `Uri`, `Duration`, `BigInt`, `Enum` (using `asNameMap()` for nullable enums), `double` coercion from `num`, and nested `@Serialize`/`@Deserialize` types.

Upgrade your `pubspec.yaml` and `analysis_options.yaml` to `^2.0.0` (Dart SDK `^3.14.0`).

- [Analyzer Kit on GitHub](https://github.com/maranix/analyzer_kit)
