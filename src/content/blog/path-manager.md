---
title: "Path Manager 1.0: Filesystem Access in Flutter Without MethodChannels"
date: 2026-11-13
category: "Release"
---

`path_provider` solves a simple problem, yet for years it has pushed every lookup through asynchronous `MethodChannel` calls. That becomes awkward when you need a directory synchronously during `main()`, inside a dependency injection setup, or before opening a local database.

I built [Path Manager](https://github.com/maranix/path_manager) as a federated Flutter plugin that talks directly to each OS using JNI and FFI.

## Direct Interop on All Five Platforms

- **Android (API 21+)**: JNI via `package:jni`
- **iOS (13.0+) & macOS (10.15+)**: Objective-C FFI via `package:objective_c`
- **Linux**: XDG Base Directory specification via `package:xdg_directories`
- **Windows (10+)**: Win32 Shell Known Folders via `package:win32`

Each platform lives in its own package inside the Dart Pub Workspace (`path_manager_android`, `path_manager_foundation`, `path_manager_linux`, `path_manager_windows`). Dependencies only compile for the platform you actually target.

## Practical Additions

Skipping `MethodChannel` unlocked synchronous variants for the core methods (`getTemporaryDirectorySync()`, `getApplicationSupportDirectorySync()`, `getApplicationDocumentsDirectorySync()`, `getApplicationCacheDirectorySync()`, `getDownloadsDirectorySync()`).

On top of standard paths, v1.0.0 includes a few utilities I kept rewriting across apps:

- **Application-scoped directories**: Support and cache paths are properly namespaced per app using bundle IDs on macOS/iOS, `GApplication` or executable name on Linux, and executable metadata on Windows.
- **Disk and cache helpers**: `getDiskSpace()` / `getDiskSpaceSync()`, `getApplicationCacheSize()`, `clearApplicationCache()`, and `formatBytes()`.
- **Safe subdirectories**: Create validated, namespaced subdirectories that cannot escape the application root.
- **Backup exclusions**: A default `__no_backup__` directory plus `setApplicationPathIsExcludedFromBackup(...)` on iOS and macOS (`NSURLIsExcludedFromBackupKey`).
- **Desktop media folders**: Global desktop, pictures, music, and videos directories on macOS, Linux, and Windows.

## Install

```yaml
dependencies:
  path_manager: ^1.0.0
```

- [Path Manager on GitHub](https://github.com/maranix/path_manager)
- [Path Manager on pub.dev](https://pub.dev/packages/path_manager)
