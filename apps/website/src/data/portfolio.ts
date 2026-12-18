export type ProjectCategory = "all" | "systems" | "mobile" | "design";

export interface ProjectItem {
  id: string;
  title: string;
  year: string;
  category: Exclude<ProjectCategory, "all">;
  tagline: string;
  summary: string;
  metrics: string[];
  stack: string[];
  accent: "primary" | "secondary" | "warm";
  href?: string;
  hrefLabel?: string;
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
  moniker: "./maranix",
  name: "Raman Verma",
  location: "Lucknow, India",
  status: "Available for hire",
  email: "ramanverma4183@gmail.com",
  headline: "Mobile & Systems Engineer",
  intro:
    "Pragmatic, context-driven engineer crafting fast, scalable software, zero-codegen developer tools, and optical-first interfaces.",
  links: {
    resume: "https://www.maranix.in/resume",
    github: "https://github.com/maranix",
    twitter: "https://x.com/its_maranix",
    linkedin: "https://linkedin.com/in/maranix",
    dichroic: "https://dichroic.maranix.in",
    photos: "https://photos.maranix.in",
  },
} as const;

export const PROJECTS: ProjectItem[] = [
  {
    id: "circuitry",
    title: "Circuitry",
    year: "2026",
    category: "systems",
    tagline: "DAG-Based Dependency Injection Engine & DevTools Ecosystem",
    summary:
      "Published a 4-package monorepo featuring a ~28 KB zero-codegen DAG DI engine with sub-30ns lookups (35M+ ops/sec), parallel async wave resolution with fail-fast rollback, reverse-topological disposal, a Dart analyzer plugin for static DAG checks, and an interactive DevTools DAG canvas.",
    metrics: ["~28 KB core", "<30ns lookup", "35M+ ops/sec"],
    stack: ["Dart", "Flutter", "Analyzer Plugin", "DevTools"],
    accent: "primary",
    href: "https://github.com/maranix",
    hrefLabel: "View on GitHub",
  },
  {
    id: "dichroic",
    title: "Dichroic",
    year: "2026",
    category: "design",
    tagline: "Zero-Idle Optical Design System & WebGL2 SDF Primitives",
    summary:
      "A borderless, variable-mass design system built on OKLab polarity shaders, critically damped spring physics (0 FPS at rest), and surface-tension SDF micro-controls. Powers this portfolio with Mona Sans variable axes and WebGL2 surfaces.",
    metrics: ["0 FPS at rest", "OKLab polarity", "smin SDF"],
    stack: ["WebGL2", "GLSL", "Web Components", "Mona Sans"],
    accent: "secondary",
    href: "https://dichroic.maranix.in",
    hrefLabel: "dichroic.maranix.in",
  },
  {
    id: "analyzer-kit",
    title: "Analyzer Kit",
    year: "2026",
    category: "systems",
    tagline: "Dart Analysis Server Plugin for Zero-Codegen Modeling",
    summary:
      "Published analyzer_kit v2.0.0 to eliminate build_runner overhead by generating copyWith, equality, toString, and JSON serialization via IDE quick fixes. Built single-pass lint rules with out-of-sync field drift detection, generic classes, and Dart 3.14+ primary constructors.",
    metrics: ["v2.0.0", "Zero build_runner", "Single-pass lint"],
    stack: ["Dart", "Analysis Server", "AST"],
    accent: "warm",
    href: "https://github.com/maranix",
    hrefLabel: "View on GitHub",
  },
  {
    id: "twin",
    title: "Twin",
    year: "2025",
    category: "mobile",
    tagline: "AI Fashion Discovery & Virtual Try-On",
    summary:
      "Shipped a production iOS consumer app featuring AI virtual try-on, natural-language fashion discovery, and real-time outfit generation. Optimized media feeds via aggressive image caching, reusable components, and Sentry, Mixpanel, and Firebase telemetry.",
    metrics: ["Production iOS", "60 FPS feeds", "Virtual Try-On"],
    stack: ["Flutter", "Dart", "Firebase", "Sentry", "Mixpanel"],
    accent: "primary",
  },
];

export const EXPERIENCE: ExperienceItem[] = [
  {
    company: "Unstudio.ai",
    role: "Contract Flutter Engineer",
    period: "Apr 2025 — Aug 2025",
    location: "Remote",
    highlights: [
      "Architected and delivered a production mobile app from zero to public beta as the sole core client engineer.",
      "Built the client-side orchestrator for ML-powered Virtual Try-On, managing multi-angle media uploads and async outfit generation flows.",
      "Implemented aggressive media caching and custom rendering optimizations for smooth 60 FPS media-heavy transitions.",
      "Built observability with Sentry and Mixpanel and authored architectural documentation.",
    ],
  },
  {
    company: "Grad Clubs",
    role: "Software Engineering Intern",
    period: "Mar 2023 — Jun 2023",
    location: "Remote",
    highlights: [
      "Directed cross-platform development and deployment of the iOS and Android app with a modular architecture.",
      "Reduced cold startup latency by profiling the Dart VM, parallelizing sequential initialization with Future.wait, and migrating to lazy-loaded widget trees.",
    ],
  },
  {
    company: "Ghootmee Technology",
    role: "Software Engineering Intern",
    period: "Feb 2022 — May 2022",
    location: "Remote",
    highlights: [
      "Built interactive Flutter UI modules and user discovery flows for an event management platform.",
      "Designed a resilient client-side data layer over GraphQL, minimizing payload sizes and ensuring real-time state sync.",
    ],
  },
];

export const SKILLS: SkillGroup[] = [
  {
    label: "Languages",
    items: ["Dart", "TypeScript", "JavaScript"],
  },
  {
    label: "Mobile & UI",
    items: ["Flutter (Primary)", "React Native", "Jetpack Compose", "SwiftUI", "Web Components"],
  },
  {
    label: "State & Architecture",
    items: ["BLoC", "Riverpod", "Provider", "MVVM", "MVI", "MVC"],
  },
  {
    label: "Backend & Cloud",
    items: ["REST APIs", "GraphQL", "Firebase", "AWS", "Supabase"],
  },
  {
    label: "DevOps & Tooling",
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
