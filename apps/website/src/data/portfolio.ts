export type ProjectCategory = "all" | "systems" | "mobile" | "design";

export interface ProjectSpec {
  label: string;
  value: string;
}

export interface ProjectItem {
  id: string;
  title: string;
  version: string;
  year: string;
  category: Exclude<ProjectCategory, "all">;
  tagline: string;
  summary: string;
  specs: ProjectSpec[];
  metrics: string[];
  stack: string[];
  href: string;
  hrefLabel: string;
  packageHref?: string;
  packageLabel?: string;
}

export interface ExperienceItem {
  company: string;
  role: string;
  period: string;
  location: string;
  summary: string;
  stack: string[];
  highlights: string[];
}

export interface SkillGroup {
  label: string;
  items: string[];
}

export const PROFILE = {
  name: "Raman Verma",
  location: "Lucknow, India",
  status: "Available for work",
  email: "ramanverma4183@gmail.com",
  headline: "Mobile and systems engineer",
  intro:
    "I build fast mobile apps and developer tools for Dart and Flutter, and work across TypeScript, Jetpack Compose, and SwiftUI.",
  links: {
    resume: "https://www.maranix.in/resume",
    github: "https://github.com/maranix",
    twitter: "https://x.com/its_maranix",
    linkedin: "https://linkedin.com/in/maranix",
    photos: "https://photos.maranix.in",
  },
} as const;

export const PROJECTS: ProjectItem[] = [
  {
    id: "circuitry",
    title: "Circuitry",
    version: "0.5.2",
    year: "2026",
    category: "systems",
    tagline: "Graph-based dependency injection and lifecycle management for Dart and Flutter.",
    summary:
      "Circuitry models your app's services as a directed acyclic graph. Before initializing anything, Circuit.build() validates dependencies and dependents to catch missing, duplicate, and circular wiring with exact cycle paths. Independent async services start in parallel, failed startups roll back partially created instances, and disposal runs in reverse dependency order from leaves to roots.",
    specs: [
      { label: "Key API", value: "Wire, AsyncWire, TriggerWire, Circuit.build()" },
      { label: "Companions", value: "circuitry_flutter, circuitry_devtools_extension" },
      { label: "Runtime", value: "Dart 3.14+ · enum-tagged keys" },
      { label: "Inspection", value: "dependentsOf(), toMermaid(), toJson()" },
    ],
    metrics: ["~28 KB core", "<30 ns lookup", "35M+ ops/sec"],
    stack: ["Dart", "Flutter", "Analyzer plugin", "DevTools"],
    href: "https://github.com/maranix/circuitry",
    hrefLabel: "GitHub",
    packageHref: "https://pub.dev/packages/circuitry",
    packageLabel: "pub.dev",
  },
  {
    id: "analyzer-kit",
    title: "Analyzer Kit",
    version: "2.0.0",
    year: "2026",
    category: "systems",
    tagline: "A Dart analyzer plugin that keeps model boilerplate in sync via editor quick fixes.",
    summary:
      "Annotate your Dart model classes—or group multiple annotations into a single custom annotation with CompositeAnnotation—and let Analyzer Kit keep generated boilerplate in sync directly inside your editor. It reports missing methods as errors, flags field or signature drift as warnings, and applies in-place quick fixes to insert or update copyWith, equality, toString, and map serialization with no build_runner step required.",
    specs: [
      { label: "Packages", value: "analyzer_kit, analyzer_kit_annotation" },
      { label: "Version", value: "2.0.0 · Dart 3.14+" },
      { label: "Serialization", value: "DateTime, Uri, Duration, BigInt, enums, nested models" },
      { label: "Language support", value: "Generics, inheritance, primary constructors" },
    ],
    metrics: ["6 quick fixes", "6 regenerate assists", "Single-pass AST"],
    stack: ["Dart", "Analysis Server", "AST"],
    href: "https://github.com/maranix/analyzer_kit",
    hrefLabel: "GitHub",
    packageHref: "https://pub.dev/packages/analyzer_kit",
    packageLabel: "pub.dev",
  },
  {
    id: "path-manager",
    title: "Path Manager",
    version: "1.0.0",
    year: "2026",
    category: "mobile",
    tagline:
      "A federated Flutter plugin for host filesystem paths and disk metrics via direct FFI.",
    summary:
      "Path Manager replaces MethodChannels with direct native interop across Android, iOS, macOS, Linux, and Windows: JNI via package:jni, Objective-C FFI via package:objective_c, XDG Base Directory on Linux, and Win32 Shell Known Folders on Windows. Alongside sync and async directory getters, it exposes volume disk space metrics, recursive cache sizing, cache clearing, validated subdirectories, and backup exclusion controls.",
    specs: [
      { label: "Architecture", value: "Federated · 6 packages · zero MethodChannels" },
      { label: "Version", value: "1.0.0 · Dart 3.14+ · Flutter 3.50+" },
      { label: "Native interop", value: "jni, objective_c, xdg_directories, win32" },
      { label: "Storage utils", value: "getDiskSpace(), getApplicationCacheSize()" },
    ],
    metrics: ["5 platforms", "Zero MethodChannels", "Sync + async API"],
    stack: ["Flutter", "Dart FFI", "JNI", "Objective-C", "Win32"],
    href: "https://github.com/maranix/path_manager",
    hrefLabel: "GitHub",
    packageHref: "https://pub.dev/packages/path_manager",
    packageLabel: "pub.dev",
  },
];

export const EXPERIENCE: ExperienceItem[] = [
  {
    company: "Unstudio.ai",
    role: "Flutter Engineer",
    period: "Apr 2025 – Aug 2025",
    location: "Remote",
    summary:
      "Generative AI visual studio behind Twin, a consumer iOS app for AI fashion discovery and virtual try-on.",
    stack: ["Flutter", "Dart", "Firebase", "Sentry", "Mixpanel"],
    highlights: [
      "Built and shipped the production iOS app (Twin) from initial architecture to public beta as the sole client engineer.",
      "Implemented the client-side orchestrator for ML virtual try-on, handling multi-angle media uploads and asynchronous outfit generation flows.",
      "Built natural-language fashion discovery screens and reusable media components across feeds and detail views.",
      "Added image caching and rendering optimizations to sustain smooth 60 FPS scrolling and media-heavy transitions.",
      "Set up crash and event tracking with Sentry, Mixpanel, and Firebase telemetry, and documented the app architecture for handoff.",
    ],
  },
  {
    company: "Grad Clubs",
    role: "Software Engineering Intern",
    period: "Mar 2023 – Jun 2023",
    location: "Remote",
    summary:
      "Cross-platform mobile product team shipping iOS and Android features from a shared Flutter codebase.",
    stack: ["Flutter", "Dart", "iOS", "Android", "Dart VM profiling"],
    highlights: [
      "Built and released modular features across both the iOS and Android apps while keeping platform behavior consistent.",
      "Profiled cold startup in the Dart VM to isolate sequential initialization bottlenecks during app launch.",
      "Parallelized independent startup tasks with Future.wait and deferred non-critical widget tree construction to cut launch latency.",
      "Separated feature modules across UI, state, and service boundaries to simplify maintenance and parallel delivery.",
    ],
  },
  {
    company: "Ghootmee Technology",
    role: "Software Engineering Intern",
    period: "Feb 2022 – May 2022",
    location: "Remote",
    summary:
      "Kolkata-based digital services and custom web/mobile engineering firm building client applications.",
    stack: ["Flutter", "Dart", "GraphQL", "Mobile UI"],
    highlights: [
      "Built Flutter UI screens, navigation flows, and user discovery experiences for a client event management app.",
      "Designed and implemented a client-side GraphQL layer to shrink response payloads and keep app state synchronized in real time.",
      "Translated product requirements into reusable cross-platform widgets for listing, search, and detail views.",
      "Handled loading, empty, and error states across live network queries to keep mobile flows resilient under flaky connections.",
    ],
  },
];

export const SKILLS: SkillGroup[] = [
  {
    label: "Languages",
    items: ["Dart", "TypeScript", "JavaScript"],
  },
  {
    label: "Mobile and UI",
    items: ["Flutter (primary)", "React Native", "Jetpack Compose", "SwiftUI", "Web Components"],
  },
  {
    label: "State and architecture",
    items: ["BLoC", "Riverpod", "Provider", "MVVM", "MVI", "MVC"],
  },
  {
    label: "Backend and cloud",
    items: ["REST APIs", "GraphQL", "Firebase", "AWS", "Supabase"],
  },
  {
    label: "Tools and observability",
    items: [
      "Git",
      "GitHub Actions",
      "Flutter DevTools",
      "Dart Analysis Server",
      "Sentry",
      "Mixpanel",
    ],
  },
];

export const EDUCATION = [
  {
    school: "Dr. A.P.J. Abdul Kalam Technical University",
    degree: "Master of Computer Applications",
    year: "2022",
    location: "Lucknow, India",
  },
  {
    school: "Dr. Bhimrao Ambedkar University",
    degree: "Bachelor of Computer Applications",
    year: "2020",
    location: "Agra, India",
  },
];
