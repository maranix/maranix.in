export type ProjectCategory = "all" | "systems" | "mobile" | "design";

export interface ProjectSpec {
  label: string;
  value: string;
}

export interface ProjectItem {
  id: string;
  title: string;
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
    year: "2026",
    category: "systems",
    tagline: "A Dart analyzer plugin that keeps model boilerplate in sync via editor quick fixes.",
    summary:
      "Annotate a class with @CopyWith, @OverrideEquality, @OverrideToString, @Serialize, @Deserialize, or a reusable CompositeAnnotation bundle. Analyzer Kit flags missing methods as errors and catches field or signature drift as warnings directly in your editor. Apply a quick fix to insert or update copyWith, ==, hashCode, toString, toMap, and fromMap in place, with @Ignore and @Redact for sensitive or excluded fields.",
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
];

export const EXPERIENCE: ExperienceItem[] = [
  {
    company: "Unstudio.ai",
    role: "Flutter Engineer (Contract)",
    period: "Apr 2025 – Aug 2025",
    location: "Remote",
    highlights: [
      "Built and shipped the production mobile app to public beta as the sole client engineer.",
      "Implemented the client-side flow for ML virtual try-on, handling multi-angle image uploads and asynchronous outfit generation.",
      "Added image caching and rendering optimizations to keep media-heavy transitions at 60 FPS.",
      "Set up crash and event tracking with Sentry and Mixpanel, and documented the app architecture.",
    ],
  },
  {
    company: "Grad Clubs",
    role: "Software Engineering Intern",
    period: "Mar 2023 – Jun 2023",
    location: "Remote",
    highlights: [
      "Built and released modular features across the iOS and Android apps.",
      "Cut cold startup time by profiling the Dart VM, running initialization tasks in parallel with Future.wait, and deferring widget tree construction.",
    ],
  },
  {
    company: "Ghootmee Technology",
    role: "Software Engineering Intern",
    period: "Feb 2022 – May 2022",
    location: "Remote",
    highlights: [
      "Built Flutter UI screens and discovery flows for an event management app.",
      "Built a GraphQL client layer to shrink response payloads and keep app state synchronized in real time.",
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
