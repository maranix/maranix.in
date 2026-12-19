---
title: "Path Manager"
date: 2026-11-13
description: "A federated Flutter plugin for host filesystem directories across five platforms, built on direct JNI and FFI interop instead of MethodChannels."
tags: ["FLUTTER", "FFI", "CROSS-PLATFORM"]
type: "PLUGIN"
stack: ["Dart", "Flutter", "FFI", "JNI"]
icon: "folder_open"
github: "https://github.com/maranix/path_manager"
website: "https://pub.dev/packages/path_manager"
---

Path Manager is a federated Flutter plugin for resolving standard filesystem directories on Android, iOS, macOS, Linux, and Windows. It skips `MethodChannel` serialization completely and talks straight to each OS through JNI and FFI.

## How Each Platform Connects

- **Android (API 21+)**: Java Native Interface via `package:jni`
- **iOS (13.0+) & macOS (10.15+)**: Objective-C FFI via `package:objective_c`
- **Linux**: XDG Base Directory spec via `package:xdg_directories`
- **Windows (10+)**: Win32 Shell Known Folders via `package:win32`

Because each platform lives in its own package inside the Dart Pub Workspace, platform-specific code and dependencies only compile for the target you build.

## What It Adds Beyond Standard Path Lookup

- **Synchronous APIs**: Resolve standard directories synchronously during `main()`, DI setup, or database initialization.
- **Application-scoped directories**: Support and cache directories are properly namespaced per app using bundle IDs, `GApplication` / executable names, or Windows executable metadata.
- **Disk and cache helpers**: Query free and total volume capacity (`getDiskSpace`), measure or clear the app cache, and format byte counts.
- **Safe subdirectories**: Create validated subdirectories that cannot escape the application root.
- **Backup exclusions**: Ships a default `__no_backup__` directory plus `setApplicationPathIsExcludedFromBackup` for arbitrary paths on iOS and macOS (`NSURLIsExcludedFromBackupKey`).
- **Desktop media folders**: Direct access to desktop, pictures, music, and videos directories on macOS, Linux, and Windows.

## Federated Layout

- `path_manager` (app-facing facade, v1.0.0)
- `path_manager_platform_interface`
- `path_manager_android`
- `path_manager_foundation`
- `path_manager_linux`
- `path_manager_windows`
