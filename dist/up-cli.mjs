import { createRequire as __upCreateRequire } from 'node:module'; const require = __upCreateRequire(import.meta.url);

// extensions/unified-process/src/state.ts
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";

// extensions/unified-process/src/system-name.ts
var MINOR_WORDS = /* @__PURE__ */ new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "by",
  "com",
  "da",
  "das",
  "de",
  "do",
  "dos",
  "e",
  "em",
  "for",
  "in",
  "na",
  "nas",
  "no",
  "nos",
  "of",
  "on",
  "para",
  "por",
  "sem",
  "the",
  "to",
  "um",
  "uma",
  "with"
]);
var REQUEST_PREFIX_PATTERNS = [
  /^\/up\b[:\s-]*/i,
  /^(?:por favor[,:\s]*)?(?:desenvolva|crie|construa|projete|implemente|gere|monte|faça|elabore|desenhe|produza)\s+/i,
  /^(?:please\s+)?(?:develop|create|build|design|implement|generate|make|draft)\s+/i,
  /^(?:eu\s+)?(?:quero|preciso|gostaria)\s+(?:de\s+)?/i,
  /^i\s+(?:need|want)\s+/i,
  /^(?:me\s+ajude\s+a|help\s+me\s+to)\s+/i
];
var SYSTEM_TYPE_LABELS = /* @__PURE__ */ new Map([
  ["app", "App"],
  ["application", "Application"],
  ["aplica\xE7\xE3o", "Aplica\xE7\xE3o"],
  ["aplicativo", "Aplicativo"],
  ["dashboard", "Dashboard"],
  ["painel", "Painel"],
  ["platform", "Platform"],
  ["plataforma", "Plataforma"],
  ["portal", "Portal"],
  ["site", "Site"],
  ["software", "Software"],
  ["system", "System"],
  ["sistema", "Sistema"]
]);
var SYSTEM_TYPE_PATTERN = /^(?:(?:um|uma|an?|the)\s+)?(?<type>sistema|plataforma|aplicativo|aplicação|software|portal|painel|dashboard|site|system|platform|app|application)\s+(?<link>de|do|da|dos|das|para|for)\s+(?<subject>.+)$/i;
var BOUNDARY_PATTERNS = [
  /\s+(?:que|onde|capaz de|permitindo|deve(?:rá)?|precisa(?:rá)?|incluindo|com foco em|para que)\b/i,
  /\s+(?:that|which|allow(?:s|ing)?|should|must|including|focused on)\b/i
];
function normalizeVisionText(raw) {
  return String(raw ?? "").replace(/\r\n?/g, "\n").trim().replace(/^\/up\b[:\s-]*/i, "").replace(/^["'“”‘’`]+|["'“”‘’`]+$/g, "").trim();
}
function deriveSystemNameFromVision(vision) {
  const normalizedVision = normalizeVisionText(vision);
  if (!normalizedVision) return "Unnamed System";
  let candidate = stripMarkdownNoise(extractCandidateClause(normalizedVision));
  const explicitTypeMatch = candidate.match(SYSTEM_TYPE_PATTERN);
  if (explicitTypeMatch?.groups?.type && explicitTypeMatch.groups.subject) {
    const type = normalizeSystemType(explicitTypeMatch.groups.type);
    const subject = stripLeadingArticle(stripTrailingNoise(explicitTypeMatch.groups.subject));
    candidate = `${type} ${explicitTypeMatch.groups.link.toLowerCase()} ${subject}`;
  }
  return finalizeSystemName(candidate);
}
function extractCandidateClause(vision) {
  let text = flattenWhitespace(vision);
  for (const pattern of REQUEST_PREFIX_PATTERNS) {
    text = text.replace(pattern, "");
  }
  const firstSentence = text.split(/(?:[.!?;]+|\n+)/)[0]?.trim() || text;
  for (const pattern of BOUNDARY_PATTERNS) {
    const match = pattern.exec(firstSentence);
    if (match?.index && match.index > 0) {
      return firstSentence.slice(0, match.index).trim();
    }
  }
  return firstSentence;
}
function finalizeSystemName(candidate) {
  const compact = stripLeadingArticle(stripTrailingNoise(flattenWhitespace(candidate)));
  if (!compact) return "Unnamed System";
  const words = compact.split(" ");
  const limited = words.length > 14 ? words.slice(0, 14).join(" ") : compact;
  return smartTitleCase(limited);
}
function normalizeSystemType(type) {
  const normalized = normalizeWord(type);
  return SYSTEM_TYPE_LABELS.get(normalized) ?? smartTitleCase(type);
}
function stripLeadingArticle(text) {
  return text.replace(/^(?:um|uma|an?|the)\s+/i, "").trim();
}
function stripTrailingNoise(text) {
  return text.replace(/[\s,;:.\-–—]+$/g, "").trim();
}
function stripMarkdownNoise(text) {
  return text.replace(/^[#>\s]+/, "").replace(/[*_`~|]+/g, " ").replace(/[<>]+/g, " ").replace(/\s+/g, " ").trim();
}
function flattenWhitespace(text) {
  return text.replace(/\s+/g, " ").trim();
}
function smartTitleCase(text) {
  return text.split(/\s+/).map((word, index) => {
    if (/^[A-Z0-9]{2,}$/.test(word)) return word;
    const normalized = normalizeWord(word);
    const lower = word.toLocaleLowerCase("pt-BR");
    if (index > 0 && MINOR_WORDS.has(normalized)) return lower;
    return capitalizeWord(lower);
  }).join(" ");
}
function capitalizeWord(word) {
  return word.split("-").map(
    (segment) => segment ? segment[0].toLocaleUpperCase("pt-BR") + segment.slice(1) : segment
  ).join("-");
}
function normalizeWord(word) {
  return word.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR");
}

// extensions/unified-process/src/state.ts
var ACTIVITY_ORDER = [
  "vision",
  "requirements",
  "use-cases",
  "sequence-diagrams",
  "conceptual-model",
  "contracts",
  "tech-stack",
  "tdd",
  "design-patterns",
  "object-design",
  "interface-design",
  "design-system",
  "data-mapping",
  "implementation",
  "deploy",
  "documentation"
];
var PROJECT_STATE_RELATIVE_PATH = ".pi/unified-process/state.json";
var ACTIVITY_COMPLETION_RULES = {
  vision: { mode: "all", paths: ["01-vision.md"], minBytes: 20 },
  requirements: {
    mode: "all",
    paths: ["02-requirements.md", "02-use-case-list.md"],
    minBytes: 20
  },
  "use-cases": { mode: "any", paths: ["03-use-cases/"], minBytes: 20 },
  "sequence-diagrams": { mode: "any", paths: ["04-dss/", "04-system-operations.md"], minBytes: 20 },
  "conceptual-model": { mode: "all", paths: ["05-conceptual-model.md"], minBytes: 20 },
  contracts: { mode: "any", paths: ["06-contracts/", "06-contracts-summary.md"], minBytes: 20 },
  "tech-stack": { mode: "any", paths: ["11-tech-stack.md", "11-tech-research.md"], minBytes: 20 },
  tdd: { mode: "any", paths: ["10-tdd-plan.md", "10-tests/"], minBytes: 20 },
  "design-patterns": { mode: "all", paths: ["12-design-patterns.md"], minBytes: 20 },
  "object-design": { mode: "any", paths: ["07-dcp.md", "07-design-sequences/"], minBytes: 20 },
  "interface-design": { mode: "all", paths: ["08-interface-design.md"], minBytes: 20 },
  "design-system": { mode: "any", paths: ["13-design-system.md", "13-ui-code/"], minBytes: 20 },
  "data-mapping": { mode: "all", paths: ["09-data-model.md"], minBytes: 20 },
  implementation: { mode: "any", paths: ["14-implementation/"], minBytes: 20 },
  deploy: { mode: "any", paths: ["15-deploy/"], minBytes: 20 },
  documentation: { mode: "any", paths: ["16-documentation/"], minBytes: 20 }
};
function normalizeRecommendedNextCommand(command) {
  if (typeof command !== "string") return null;
  const trimmed = command.trim();
  if (!trimmed) return null;
  if (/^\/up-next$/i.test(trimmed)) return "/up-next";
  if (/^\/skill:up-orchestrator$/i.test(trimmed)) return "/skill:up-orchestrator";
  const activityMatch = trimmed.match(/^\/skill:up-([a-z-]+)$/i);
  if (!activityMatch?.[1]) return null;
  const activity = activityMatch[1].toLowerCase();
  if (!ACTIVITY_ORDER.includes(activity)) return null;
  return `/skill:up-${activity}`;
}
function getRecommendedNextCommand(state) {
  return normalizeRecommendedNextCommand(state.recommendedNextCommand);
}
function clearRecommendedNextAction(state) {
  return normalizeState({
    ...state,
    recommendedNextCommand: null,
    recommendedNextReason: ""
  });
}
function getEffectiveNextCommand(state) {
  const explicitNext = getRecommendedNextCommand(state);
  if (explicitNext) return explicitNext;
  const nextActivity = getNextActivity(state);
  return nextActivity ? `/skill:up-${nextActivity}` : null;
}
var ARTIFACT_DEFINITIONS = [
  {
    matches: (artifactPath) => artifactPath === "00-process-plan.md",
    phase: "inception",
    activity: "orchestrator",
    title: "Unified Process Master Plan"
  },
  {
    matches: (artifactPath) => artifactPath === "01-vision.md",
    phase: "inception",
    activity: "vision",
    title: "System Vision Document",
    completedActivity: "vision"
  },
  {
    matches: (artifactPath) => artifactPath === "02-requirements.md" || artifactPath === "02-use-case-list.md",
    phase: "inception",
    activity: "requirements",
    title: (artifactPath) => artifactPath === "02-use-case-list.md" ? "Use Case Catalog" : "System Requirements",
    completedActivity: "requirements"
  },
  {
    matches: (artifactPath) => artifactPath.startsWith("03-use-cases/"),
    phase: "elaboration",
    activity: "use-cases",
    title: (artifactPath) => `Expanded Use Case \u2014 ${humanizeArtifactName(artifactPath)}`,
    completedActivity: "use-cases"
  },
  {
    matches: (artifactPath) => artifactPath.startsWith("04-dss/") || artifactPath === "04-system-operations.md",
    phase: "elaboration",
    activity: "sequence-diagrams",
    title: (artifactPath) => artifactPath === "04-system-operations.md" ? "System Operations List" : `System Sequence Diagram \u2014 ${humanizeArtifactName(artifactPath)}`,
    completedActivity: "sequence-diagrams"
  },
  {
    matches: (artifactPath) => artifactPath === "05-conceptual-model.md",
    phase: "elaboration",
    activity: "conceptual-model",
    title: "Conceptual Model",
    completedActivity: "conceptual-model"
  },
  {
    matches: (artifactPath) => artifactPath.startsWith("06-contracts/") || artifactPath === "06-contracts-summary.md",
    phase: "elaboration",
    activity: "contracts",
    title: (artifactPath) => artifactPath === "06-contracts-summary.md" ? "Contracts Summary" : `System Operation Contract \u2014 ${humanizeArtifactName(artifactPath)}`,
    completedActivity: "contracts"
  },
  {
    matches: (artifactPath) => artifactPath === "12b-integration-matrix.md",
    phase: "elaboration",
    activity: "contracts",
    title: "Integration Matrix (UI \u2194 API \u2194 Operations)"
  },
  {
    matches: (artifactPath) => artifactPath === "11-tech-stack.md" || artifactPath === "11-tech-research.md",
    phase: "construction",
    activity: "tech-stack",
    title: (artifactPath) => artifactPath === "11-tech-research.md" ? "Technology Research Report" : "Technology Stack Decision",
    completedActivity: "tech-stack"
  },
  {
    matches: (artifactPath) => artifactPath === "10-tdd-plan.md" || artifactPath.startsWith("10-tests/"),
    phase: "construction",
    activity: "tdd",
    title: (artifactPath) => artifactPath === "10-tdd-plan.md" ? "TDD Plan" : `TDD Artifact \u2014 ${humanizeArtifactName(artifactPath)}`,
    completedActivity: "tdd"
  },
  {
    matches: (artifactPath) => artifactPath === "12-design-patterns.md",
    phase: "construction",
    activity: "design-patterns",
    title: "Design Patterns Catalog",
    completedActivity: "design-patterns"
  },
  {
    matches: (artifactPath) => artifactPath === "07-dcp.md" || artifactPath.startsWith("07-design-sequences/"),
    phase: "construction",
    activity: "object-design",
    title: (artifactPath) => artifactPath === "07-dcp.md" ? "Design Class Diagram" : `Design Sequence \u2014 ${humanizeArtifactName(artifactPath)}`,
    completedActivity: "object-design"
  },
  {
    matches: (artifactPath) => artifactPath === "08-interface-design.md",
    phase: "construction",
    activity: "interface-design",
    title: "Interface Design",
    completedActivity: "interface-design"
  },
  {
    matches: (artifactPath) => artifactPath === "13-design-system.md" || artifactPath.startsWith("13-ui-code/"),
    phase: "construction",
    activity: "design-system",
    title: (artifactPath) => artifactPath === "13-design-system.md" ? "Design System Specification" : `UI Code Artifact \u2014 ${humanizeArtifactName(artifactPath)}`,
    completedActivity: "design-system"
  },
  {
    matches: (artifactPath) => artifactPath === "09-data-model.md",
    phase: "construction",
    activity: "data-mapping",
    title: "Data Model (ORM Mapping)",
    completedActivity: "data-mapping"
  },
  {
    matches: (artifactPath) => artifactPath.startsWith("14-implementation/"),
    phase: "construction",
    activity: "implementation",
    title: (artifactPath) => `Implementation Artifact \u2014 ${humanizeArtifactName(artifactPath)}`,
    completedActivity: "implementation"
  },
  {
    matches: (artifactPath) => artifactPath.startsWith("15-deploy/"),
    phase: "transition",
    activity: "deploy",
    title: (artifactPath) => `Deployment Artifact \u2014 ${humanizeArtifactName(artifactPath)}`,
    completedActivity: "deploy"
  },
  {
    matches: (artifactPath) => artifactPath.startsWith("16-documentation/"),
    phase: "transition",
    activity: "documentation",
    title: (artifactPath) => `Documentation Artifact \u2014 ${humanizeArtifactName(artifactPath)}`,
    completedActivity: "documentation"
  }
];
function createInitialState(systemName, vision) {
  return normalizeState({
    systemName,
    vision,
    currentPhase: "inception",
    currentIteration: 1,
    completedActivities: [],
    artifacts: [],
    recommendedNextCommand: null,
    recommendedNextReason: "",
    lastUpdated: Date.now()
  });
}
function restoreStateFromEntries(entries) {
  const upEntries = entries.filter(
    (entry) => entry.type === "custom" && entry.customType === "up-state"
  );
  if (!upEntries.length) return null;
  return normalizeState(upEntries[upEntries.length - 1].data);
}
function getProjectStatePath(cwd) {
  return join(cwd, PROJECT_STATE_RELATIVE_PATH);
}
async function saveStateToProject(cwd, state) {
  const path = getProjectStatePath(cwd);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(normalizeState(state), null, 2)}
`, "utf8");
}
async function loadStateFromProject(cwd) {
  try {
    const raw = await readFile(getProjectStatePath(cwd), "utf8");
    return normalizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}
function inferArtifactMetadata(artifactPath) {
  const normalizedPath = artifactPath.replace(/\\/g, "/");
  const definition = ARTIFACT_DEFINITIONS.find(
    (candidate) => candidate.matches(normalizedPath)
  );
  if (!definition) return null;
  return {
    phase: definition.phase,
    activity: definition.activity,
    title: typeof definition.title === "function" ? definition.title(normalizedPath) : definition.title,
    completedActivity: definition.completedActivity
  };
}
async function inferStateFromProject(cwd) {
  const docsRoot = join(cwd, "docs", "up");
  let discoveredFiles;
  try {
    discoveredFiles = await listFilesRecursive(docsRoot);
  } catch {
    return null;
  }
  const artifacts = [];
  const artifactSizes = /* @__PURE__ */ new Map();
  for (const fullPath of discoveredFiles) {
    const relativePath = relative(docsRoot, fullPath).replace(/\\/g, "/");
    if (!relativePath || relativePath.startsWith(".") || relativePath === ".gitkeep") continue;
    const metadata = inferArtifactMetadata(relativePath);
    if (!metadata) continue;
    const info = await stat(fullPath);
    artifactSizes.set(relativePath, info.size);
    artifacts.push({
      path: relativePath,
      phase: metadata.phase,
      activity: metadata.activity,
      title: metadata.title,
      generated: info.mtimeMs
    });
  }
  if (!artifacts.length) return null;
  const planText = await safeReadFile(join(docsRoot, "00-process-plan.md"));
  const visionText = await safeReadFile(join(docsRoot, "01-vision.md"));
  const visionSummary = extractVisionSummary(planText) ?? extractVisionSummary(visionText) ?? "";
  const currentIteration = extractCurrentIteration(planText) ?? 1;
  const recommendedNextCommand = extractRecommendedNextCommand(planText);
  const recommendedNextReason = extractRecommendedNextReason(planText) ?? "";
  const lastUpdated = Math.max(...artifacts.map((artifact) => artifact.generated));
  const systemName = deriveRecoveredSystemName(visionSummary || visionText || planText || "Recovered UP Project");
  return normalizeState({
    systemName,
    vision: visionSummary || visionText || "",
    currentIteration,
    completedActivities: ACTIVITY_ORDER.filter(
      (activity) => validateActivityCompletion(activity, artifactSizes)
    ),
    artifacts: artifacts.sort((a, b) => a.generated - b.generated),
    recommendedNextCommand,
    recommendedNextReason,
    lastUpdated
  });
}
function validateActivityCompletion(activity, artifactPaths) {
  const rule = ACTIVITY_COMPLETION_RULES[activity];
  if (!rule) return false;
  const artifacts = artifactPaths instanceof Map ? [...artifactPaths.entries()].map(([path, size]) => ({ path, size })) : [...artifactPaths].map((path) => ({ path, size: void 0 }));
  const matchesPattern = (pattern) => artifacts.some(({ path, size }) => {
    const matches = pattern.endsWith("/") ? path.startsWith(pattern) : path === pattern;
    if (!matches) return false;
    return size === void 0 || size >= (rule.minBytes ?? 0);
  });
  return rule.mode === "all" ? rule.paths.every(matchesPattern) : rule.paths.some(matchesPattern);
}
async function restoreStateForProject(cwd, entries = []) {
  const sessionState = restoreStateFromEntries(entries);
  const persistedState = await loadStateFromProject(cwd);
  const inferredState = await inferStateFromProject(cwd);
  const states = [sessionState, persistedState, inferredState].filter(
    (state) => Boolean(state)
  );
  if (!states.length) return null;
  const base = states.reduce(
    (best, candidate) => compareStateCompleteness(candidate, best) > 0 ? candidate : best
  );
  const mergedArtifacts = mergeArtifacts(...states.map((state) => state.artifacts));
  return normalizeState({
    ...base,
    systemName: states.find((state) => state.systemName && state.systemName !== "Unnamed System")?.systemName ?? base.systemName,
    vision: states.find((state) => state.vision.trim())?.vision ?? base.vision,
    currentIteration: Math.max(...states.map((state) => state.currentIteration || 1)),
    completedActivities: normalizeActivities(states.flatMap((state) => state.completedActivities)),
    artifacts: mergedArtifacts,
    recommendedNextCommand: states.find((state) => getRecommendedNextCommand(state))?.recommendedNextCommand ?? base.recommendedNextCommand,
    recommendedNextReason: states.find((state) => state.recommendedNextReason.trim())?.recommendedNextReason ?? base.recommendedNextReason,
    lastUpdated: Math.max(...states.map((state) => state.lastUpdated || 0))
  });
}
function getNextActivity(state) {
  return ACTIVITY_ORDER.find((activity) => !state.completedActivities.includes(activity)) ?? null;
}
function getStatusSummary(state) {
  const next = getNextActivity(state);
  const done = state.completedActivities.length;
  const total = ACTIVITY_ORDER.length;
  return `UP[${state.currentPhase}/it${state.currentIteration}] ${done}/${total} ${next ?? "DONE"}`;
}
function computePhase(completedActivities) {
  if (completedActivities.includes("deploy") || completedActivities.includes("documentation")) {
    return "transition";
  }
  if (completedActivities.includes("tech-stack") || completedActivities.includes("tdd") || completedActivities.includes("design-patterns") || completedActivities.includes("object-design") || completedActivities.includes("interface-design") || completedActivities.includes("design-system") || completedActivities.includes("data-mapping") || completedActivities.includes("implementation")) {
    return "construction";
  }
  if (completedActivities.includes("use-cases") || completedActivities.includes("sequence-diagrams") || completedActivities.includes("conceptual-model") || completedActivities.includes("contracts")) {
    return "elaboration";
  }
  return "inception";
}
function normalizeActivities(activities) {
  if (!Array.isArray(activities)) return [];
  const activitySet = new Set(
    activities.filter(
      (item) => typeof item === "string" && ACTIVITY_ORDER.includes(item)
    )
  );
  return ACTIVITY_ORDER.filter((activity) => activitySet.has(activity));
}
function normalizeState(input) {
  const completedActivities = normalizeActivities(input.completedActivities ?? []);
  return {
    systemName: input.systemName ?? "Unnamed System",
    vision: input.vision ?? "",
    currentPhase: computePhase(completedActivities),
    currentIteration: Math.max(1, Number(input.currentIteration ?? 1)),
    completedActivities,
    artifacts: normalizeArtifacts(input.artifacts),
    recommendedNextCommand: normalizeRecommendedNextCommand(input.recommendedNextCommand),
    recommendedNextReason: typeof input.recommendedNextReason === "string" ? input.recommendedNextReason.trim() : "",
    lastUpdated: Number(input.lastUpdated ?? Date.now())
  };
}
function normalizeArtifacts(artifacts) {
  if (!Array.isArray(artifacts)) return [];
  const normalizedArtifacts = [];
  const seenPaths = /* @__PURE__ */ new Set();
  for (const artifact of artifacts) {
    if (!artifact || typeof artifact !== "object") continue;
    const candidate = artifact;
    if (typeof candidate.path !== "string" || !candidate.path.trim()) continue;
    const normalizedPath = candidate.path.replace(/\\/g, "/");
    if (seenPaths.has(normalizedPath)) continue;
    const inferred = inferArtifactMetadata(normalizedPath);
    normalizedArtifacts.push({
      path: normalizedPath,
      phase: candidate.phase === "inception" || candidate.phase === "elaboration" || candidate.phase === "construction" || candidate.phase === "transition" ? candidate.phase : inferred?.phase ?? "inception",
      activity: normalizeArtifactActivity(candidate.activity, inferred?.activity),
      title: typeof candidate.title === "string" && candidate.title.trim() ? candidate.title : inferred?.title ?? humanizeArtifactName(normalizedPath),
      generated: Number(candidate.generated ?? Date.now())
    });
    seenPaths.add(normalizedPath);
  }
  return normalizedArtifacts.sort((left, right) => left.generated - right.generated);
}
function normalizeArtifactActivity(activity, fallback) {
  if (activity === "orchestrator" || activity === "unknown") return activity;
  if (typeof activity === "string" && ACTIVITY_ORDER.includes(activity)) {
    return activity;
  }
  return fallback ?? "unknown";
}
function mergeArtifacts(...artifactCollections) {
  const artifactMap = /* @__PURE__ */ new Map();
  for (const artifact of artifactCollections.flat()) {
    const existing = artifactMap.get(artifact.path);
    if (!existing || artifact.generated >= existing.generated) {
      artifactMap.set(artifact.path, artifact);
    }
  }
  return normalizeArtifacts([...artifactMap.values()]);
}
function compareStateCompleteness(left, right) {
  return left.completedActivities.length - right.completedActivities.length || left.artifacts.length - right.artifacts.length || left.lastUpdated - right.lastUpdated;
}
function humanizeArtifactName(artifactPath) {
  return titleCase(
    basename(artifactPath).replace(/\.[^.]+$/, "").replace(/^[A-Z]+-\d+-/i, "").replace(/^\d+-/, "").replace(/[-_]+/g, " ")
  );
}
function titleCase(text) {
  return text.replace(/\b\w/g, (char) => char.toUpperCase());
}
function deriveRecoveredSystemName(source) {
  const cleaned = source.replace(/[#>*`|]/g, " ").replace(/\s+/g, " ").trim();
  return deriveSystemNameFromVision(cleaned || "Recovered UP Project");
}
function extractVisionSummary(content) {
  const match = content.match(/\*\*Vision Summary:\*\*\s*(.+)/i);
  if (match?.[1]?.trim()) return match[1].trim();
  const paragraph = content.split("\n").map((line) => line.trim()).find((line) => line && !line.startsWith("#") && !line.startsWith("|") && !line.startsWith("---"));
  return paragraph || null;
}
function extractCurrentIteration(content) {
  const match = content.match(/current iteration[^\d]*(\d+)/i);
  if (!match) return null;
  const iteration = Number(match[1]);
  return Number.isFinite(iteration) && iteration > 0 ? iteration : null;
}
function extractRecommendedNextCommand(content) {
  const match = content.match(/recommended next command:\*\*\s*([^\n]+)/i);
  if (match?.[1]?.trim()) return normalizeRecommendedNextCommand(match[1].trim());
  const fallback = content.match(/recommended next command:\s*([^\n]+)/i);
  if (fallback?.[1]?.trim()) return normalizeRecommendedNextCommand(fallback[1].trim());
  return null;
}
function extractRecommendedNextReason(content) {
  const match = content.match(/recommendation rationale:\*\*\s*([^\n]+)/i);
  if (match?.[1]?.trim()) return match[1].trim();
  const fallback = content.match(/recommendation rationale:\s*([^\n]+)/i);
  if (fallback?.[1]?.trim()) return fallback[1].trim();
  return null;
}
async function safeReadFile(path) {
  try {
    return await readFile(path, "utf8");
  } catch {
    return "";
  }
}
async function listFilesRecursive(root) {
  const dirents = await readdir(root, { withFileTypes: true });
  const files = [];
  for (const dirent of dirents) {
    const fullPath = join(root, dirent.name);
    if (dirent.isDirectory()) {
      files.push(...await listFilesRecursive(fullPath));
      continue;
    }
    if (dirent.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

// extensions/unified-process/src/auto-transition.ts
function formatRecommendedNextStatus(state) {
  if (!state) return "\u27A1\uFE0F no-process";
  const explicitNext = getRecommendedNextCommand(state);
  const effectiveNext = getEffectiveNextCommand(state);
  if (!effectiveNext) return "\u27A1\uFE0F DONE";
  return explicitNext ? `\u27A1\uFE0F ${explicitNext} \u2605` : `\u27A1\uFE0F ${effectiveNext}`;
}

// extensions/unified-process/src/command-text.ts
function buildStartFollowUp(state) {
  return [
    "Execute /skill:up-orchestrator to create or refresh the Unified Process master plan.",
    `Provisional system name candidate: "${state.systemName}"`,
    "MANDATORY FIRST STEP: read the COMPLETE system vision below, establish the canonical systemName for the project, and immediately persist it with up_update_state before generating or updating any artifact.",
    "MANDATORY ORCHESTRATION STEP: after deciding what should happen next, persist the exact recommendedNextCommand and recommendedNextReason with up_update_state before continuing.",
    "Use the COMPLETE system vision below as the authoritative baseline for scope, actors, requirements, constraints, and business rules.",
    "",
    "Complete system vision:",
    state.vision
  ].join("\n");
}
function buildResumeFollowUp(state, next) {
  const recommendedNext = getRecommendedNextCommand(state);
  const resumeCommand = recommendedNext ?? "/skill:up-orchestrator";
  return [
    `Resume the Unified Process by executing ${resumeCommand}.`,
    `Current systemName: "${state.systemName}"`,
    "Before proceeding, validate whether the current systemName still matches the authoritative vision. If a better canonical name is evident, persist it immediately with up_update_state.",
    "Persist the next explicit orchestration decision with recommendedNextCommand and recommendedNextReason before continuing, especially if refinement of an upstream stage is required.",
    `Current phase: ${state.currentPhase}`,
    `Next activity: ${next ?? "COMPLETED"}`,
    `Recommended next command: ${recommendedNext ?? "(none)"}`,
    ...state.recommendedNextReason ? [`Recommendation rationale: ${state.recommendedNextReason}`] : [],
    `Known artifacts: ${state.artifacts.length}`,
    "",
    "Authoritative system vision:",
    state.vision || "(vision not stored in state)"
  ].join("\n");
}
function getNoStateMessage() {
  return "No active or recoverable UP process found in this project. Use /up [system vision] to start one.";
}
function formatAutoMode(enabled) {
  return enabled ? "ON" : "OFF";
}
function formatStatusMessage(state, autoTransitionEnabled) {
  const next = getNextActivity(state);
  const artifacts = state.artifacts.length ? state.artifacts.map((artifact) => `  \u2022 ${artifact.path}: ${artifact.title}`).join("\n") : "  (no artifacts generated yet)";
  const recommendedNext = getRecommendedNextCommand(state);
  return [
    `\u{1F4CB} Unified Process: "${state.systemName}"`,
    `Auto-transition: ${formatAutoMode(autoTransitionEnabled)}`,
    `Phase: ${state.currentPhase} | Iteration: ${state.currentIteration}`,
    `Completed activities: ${state.completedActivities.join(", ") || "(none)"}`,
    `Next activity: ${next ?? "\u2705 COMPLETED"}`,
    `Recommended next command: ${recommendedNext ?? "(none)"}`,
    ...state.recommendedNextReason ? [`Recommendation rationale: ${state.recommendedNextReason}`] : [],
    `Generated artifacts (${state.artifacts.length}):`,
    artifacts
  ].join("\n");
}
function formatAuditLines(audit, mode) {
  const lines = [
    `\u{1F4CA} UP audit (${mode}) \u2014 passed: ${audit.passed ? "yes" : "no"}`,
    `Files: ${audit.totals.files}  Tests: ${audit.totals.tests}`,
    `Mediocre: ${audit.totals.mediocre}  Uncovered RF: ${audit.totals.uncoveredRf}  Uncovered RNF: ${audit.totals.uncoveredRnf}`,
    `Surface: ${audit.totals.surfaceItems} items  Uncovered surface: ${audit.totals.uncoveredSurface}  Exempted: ${audit.totals.exemptedSurface}`,
    `Test types: ${audit.surface.types.declared.join(", ") || "(none)"}`,
    ...audit.surface.types.shortfall.length ? [
      `Planned vs delivered: ${audit.surface.types.shortfall.map((s) => `${s.type} ${s.actual}/${s.planned}`).join(", ")}`
    ] : []
  ];
  if (audit.issues.length) {
    lines.push("Issues:");
    for (const i of audit.issues.slice(0, 30)) {
      lines.push(`  [${i.type}] ${i.file.split("/").slice(-2).join("/")}:${i.line}  ${i.testName} \u2014 ${i.message}`);
    }
  }
  if (audit.surface.uncovered.length) {
    lines.push("Uncovered surface:");
    for (const s of audit.surface.uncovered.slice(0, 30)) {
      lines.push(`  ${s.id} [${s.kind}] ${s.file.split("/").slice(-2).join("/")} \u2014 ${s.title}`);
    }
  }
  if (audit.surface.types.missingMandatory.length) {
    lines.push(`Missing mandatory test types: ${audit.surface.types.missingMandatory.join(", ")}`);
  }
  return lines;
}
function formatHandoffLines(result) {
  return [
    `\u{1F4E6} Handoff written: ${result.path}`,
    `Bytes: ${result.bytes}`,
    ...result.warnings.length ? ["Warnings:", ...result.warnings.map((w) => `  - ${w}`)] : []
  ];
}

// extensions/unified-process/src/test-quality/audit-tool.ts
import { mkdir as mkdir2, readFile as readFile2, readdir as readdir2, stat as stat2 } from "node:fs/promises";
import { isAbsolute, join as join2 } from "node:path";

// extensions/unified-process/src/test-quality/mediocre-detector.ts
var FRAMEWORK_VENDOR_NAMES = /* @__PURE__ */ new Set([
  "vitest",
  "jest",
  "mocha",
  "describe",
  "it",
  "test",
  "expect",
  "chai",
  "sinon",
  "typebox",
  "tslib",
  "tsx",
  "esbuild"
]);
var TRIVIAL_NAME_PATTERNS = [/^should\s+work$/i, /^works?$/i, /^basic\s+\w+$/i, /^smoke$/i];
var TEST_HEAD_REGEX = /(?<![.\w])(it|test)\s*\(\s*(['"`])/;
var JSDOC_RF = /@rf\s+(RF-\d+(?:\.\.\d+)?)/g;
var JSDOC_RNF = /@rnf\s+(RNF-\d+(?:\.\.\d+)?)/g;
var JSDOC_SURFACE = /@surface\s+([^*\n]+)/g;
var JSDOC_TYPE = /@type\s+([A-Za-z0-9-]+)/i;
function detectMediocrePatterns(source, filePath) {
  const issues = [];
  const blocks = extractTestBlocks(source);
  for (const block of blocks) issues.push(...checkPatterns(block, filePath));
  return issues;
}
function maskLiteralsAndComments(source) {
  const out = source.split("");
  const n = source.length;
  let i = 0;
  while (i < n) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === "/" && next === "/") {
      while (i < n && source[i] !== "\n") {
        out[i] = " ";
        i += 1;
      }
      continue;
    }
    if (ch === "/" && next === "*") {
      out[i] = " ";
      out[i + 1] = " ";
      i += 2;
      while (i < n && !(source[i] === "*" && source[i + 1] === "/")) {
        if (source[i] !== "\n") out[i] = " ";
        i += 1;
      }
      if (i < n) {
        out[i] = " ";
        out[i + 1] = " ";
        i += 2;
      }
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      i += 1;
      while (i < n) {
        const c = source[i];
        if (c === "\\") {
          out[i] = " ";
          if (i + 1 < n && source[i + 1] !== "\n") out[i + 1] = " ";
          i += 2;
          continue;
        }
        if (c === quote) break;
        if (c !== "\n") out[i] = " ";
        i += 1;
      }
      if (i < n) i += 1;
      continue;
    }
    i += 1;
  }
  return out.join("");
}
function extractTestBlocks(source) {
  const blocks = [];
  const lines = source.split(/\r?\n/);
  const maskedLines = maskLiteralsAndComments(source).split(/\r?\n/);
  for (let i = 0; i < maskedLines.length; i++) {
    const match = maskedLines[i]?.match(TEST_HEAD_REGEX);
    if (!match) continue;
    const quoteIndex = (match.index ?? 0) + match[0].length - 1;
    const name = readStringLiteral(lines[i] ?? "", quoteIndex);
    const startLine = i + 1;
    const annotations = captureAnnotations(lines, i);
    const body = sliceBody(lines, maskedLines, i);
    blocks.push({
      name,
      startLine,
      body,
      rf: annotations.rf,
      rnf: annotations.rnf,
      rfIds: annotations.rfIds,
      rnfIds: annotations.rnfIds,
      surface: annotations.surface,
      type: annotations.type
    });
  }
  return blocks;
}
function readStringLiteral(line, quoteIndex) {
  const quote = line[quoteIndex];
  if (!quote) return "";
  let out = "";
  for (let i = quoteIndex + 1; i < line.length; i++) {
    const ch = line[i];
    if (ch === "\\") {
      out += line[i + 1] ?? "";
      i += 1;
      continue;
    }
    if (ch === quote) break;
    out += ch;
  }
  return out;
}
function captureAnnotations(lines, headLineIndex) {
  const collected = [];
  for (let j = headLineIndex - 1; j >= Math.max(0, headLineIndex - 12); j--) {
    const trimmed = (lines[j] ?? "").trim();
    if (trimmed === "") {
      if (collected.length > 0) break;
      continue;
    }
    const isCommentish = trimmed.startsWith("//") || trimmed.startsWith("/*") || trimmed.startsWith("*") || trimmed.includes("*/");
    if (!isCommentish) break;
    collected.unshift(lines[j] ?? "");
  }
  if (collected.length === 0) return { rfIds: [], rnfIds: [], surface: [] };
  const text = collected.join("\n");
  const rfIds = expandIds([...text.matchAll(JSDOC_RF)].map((m) => m[1] ?? ""));
  const rnfIds = expandIds([...text.matchAll(JSDOC_RNF)].map((m) => m[1] ?? ""));
  const surface = [];
  for (const match of text.matchAll(JSDOC_SURFACE)) {
    for (const id of (match[1] ?? "").split(/[,\s]+/)) {
      const clean2 = id.trim().replace(/[.;]+$/, "");
      if (clean2.length > 0) surface.push(clean2);
    }
  }
  const typeMatch = text.match(JSDOC_TYPE);
  return {
    rf: rfIds[0],
    rnf: rnfIds[0],
    rfIds,
    rnfIds,
    surface,
    type: typeMatch?.[1]?.toUpperCase()
  };
}
function expandIds(rawIds) {
  const ids = [];
  for (const raw of rawIds) {
    const parsed = raw.match(/^([A-Z]+)-(\d+)(?:\.\.(\d+))?$/);
    if (!parsed) continue;
    const prefix = parsed[1] ?? "";
    const from = Number(parsed[2]);
    const to = parsed[3] ? Number(parsed[3]) : from;
    const width = (parsed[2] ?? "").length;
    for (let i = from; i <= to; i++) {
      const id = `${prefix}-${String(i).padStart(width, "0")}`;
      if (!ids.includes(id)) ids.push(id);
    }
  }
  return ids;
}
function sliceBody(lines, maskedLines, headLineIndex) {
  const maskedTail = maskedLines.slice(headLineIndex).join("\n");
  const openIdx = maskedTail.indexOf("{");
  if (openIdx < 0) return "";
  let depth = 0;
  for (let k = openIdx; k < maskedTail.length; k++) {
    const ch = maskedTail[k];
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        return maskedTail.slice(openIdx + 1, k);
      }
    }
  }
  return "";
}
function checkPatterns(block, filePath) {
  const issues = [];
  const body = block.body.trim();
  const traceRefs = { rf: block.rf, rnf: block.rnf };
  const assertionCount = (body.match(/\bassert\.\w+\(/g) ?? []).length + (body.match(/\bexpect\(/g) ?? []).length;
  const onlyOneAssertion = assertionCount === 1;
  const vendorMatch = body.match(/expect\(\s*([A-Za-z_$][\w$]*)\s*\)/);
  if (vendorMatch && FRAMEWORK_VENDOR_NAMES.has(vendorMatch[1] ?? "")) {
    issues.push({
      type: "stupid",
      severity: "error",
      file: filePath,
      line: block.startLine,
      testName: block.name,
      message: `Asserting on a framework/vendor symbol (${vendorMatch[1]}) validates the runner, not the system.`,
      ...traceRefs
    });
    return issues;
  }
  if (onlyOneAssertion && /^expect\([\s\S]*?\)\.toBeDefined\(\)\s*;?\s*$/.test(body)) {
    issues.push({
      type: "medicre",
      severity: "error",
      file: filePath,
      line: block.startLine,
      testName: block.name,
      message: "`.toBeDefined()` is the only assertion; the test verifies nothing about behavior.",
      ...traceRefs
    });
  }
  if (onlyOneAssertion && /^expect\([\s\S]*?\)\.toBeInstanceOf\((Function|Object)\)\s*;?\s*$/.test(body)) {
    issues.push({
      type: "medicre",
      severity: "error",
      file: filePath,
      line: block.startLine,
      testName: block.name,
      message: "Generic `toBeInstanceOf(Function|Object)` does not validate behavior.",
      ...traceRefs
    });
  }
  if (onlyOneAssertion && /^expect\([\s\S]*?\)\.toBe(Truthy|Falsy)\(\)\s*;?\s*$/.test(body)) {
    issues.push({
      type: "simplorio",
      severity: "error",
      file: filePath,
      line: block.startLine,
      testName: block.name,
      message: "`.toBeTruthy/Falsy()` as the only assertion provides no concrete acceptance criterion.",
      ...traceRefs
    });
  }
  const isTrivialName = TRIVIAL_NAME_PATTERNS.some((re) => re.test(block.name.trim()));
  if (isTrivialName && /toBeTruthy\(/.test(body)) {
    issues.push({
      type: "simple",
      severity: "error",
      file: filePath,
      line: block.startLine,
      testName: block.name,
      message: "Trivial name combined with `.toBeTruthy()` \u2014 rewrite with a behavior-focused name and concrete assertion.",
      ...traceRefs
    });
  }
  if (onlyOneAssertion && /expect\(\s*\(\s*\)\s*=>\s*import\(/.test(body) && /\.not\.toThrow\(\)/.test(body)) {
    issues.push({
      type: "smoke_empty",
      severity: "warning",
      file: filePath,
      line: block.startLine,
      testName: block.name,
      message: "`expect(() => import(...)).not.toThrow()` only validates module loading; tests nothing about behavior.",
      ...traceRefs
    });
  }
  const selfRef = body.match(/expect\((\w+)\)\.(toEqual|toBe)\(\s*\1\s*\)/);
  if (selfRef) {
    issues.push({
      type: "simplorio",
      severity: "error",
      file: filePath,
      line: block.startLine,
      testName: block.name,
      message: `Literal self-reference: expect(${selfRef[1]}).${selfRef[2]}(${selfRef[1]}) asserts nothing.`,
      ...traceRefs
    });
  }
  if (/toMatchSnapshot\(\s*\)/.test(body)) {
    issues.push({
      type: "snapshot_blind",
      severity: "warning",
      file: filePath,
      line: block.startLine,
      testName: block.name,
      message: "Blind `toMatchSnapshot()` \u2014 provide a named snapshot or an inline assertion to make intent explicit.",
      ...traceRefs
    });
  }
  return issues;
}

// extensions/unified-process/src/test-quality/surface-coverage.ts
var MANDATORY_TEST_TYPES = ["UNIT", "INTEGRATION", "E2E-T1", "E2E-T2"];
var NFR_TEST_TYPES = [
  "PERF",
  "LOAD",
  "STRESS",
  "SEC",
  "A11Y",
  "MUTATION",
  "PROPERTY"
];
var TYPE_LABELS = {
  unit: "UNIT",
  integration: "INTEGRATION",
  component: "COMPONENT",
  "frontend / ui": "UI",
  frontend: "UI",
  ui: "UI",
  "end-to-end (e2e)": "E2E",
  "end-to-end": "E2E",
  e2e: "E2E",
  performance: "PERF",
  load: "LOAD",
  stress: "STRESS",
  security: "SEC",
  accessibility: "A11Y",
  regression: "REG",
  smoke: "SMOKE",
  contract: "CONTRACT",
  mutation: "MUTATION",
  "property-based": "PROPERTY",
  "property based": "PROPERTY",
  snapshot: "SNAPSHOT"
};
var TYPE_GROUP_MEMBERS = {
  E2E: ["E2E-T1", "E2E-T2"]
};
var UC_ID_LINE = /^\s*>\s*\*\*ID:\*\*\s*(UC-\d+)/im;
var UC_HEADING = /^#\s*Use Case:\s*(.+)$/im;
var FLOW_HEADING = /^##\s+(Main\s+Flow|Variant\s+[0-9][0-9.a-zA-Z]*|Exception\s+[0-9][0-9.a-zA-Z]*)\s*(?:[:—–]\s*(.*))?$/im;
var CONTRACT_HEADING = /^#\s*Contract:\s*`?([A-Za-z_][\w]*)\s*\(/im;
var SECTION_HEADING = /^##\s+(.+)$/;
var clean = (value) => value.replace(/\[[^\]]*\]/g, "").replace(/[*`]/g, "").trim();
var slug = (value) => value.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-+|-+$/g, "");
function extractUseCaseSurface(content, filePath) {
  const lines = content.split(/\r?\n/);
  const items = [];
  const idMatch = content.match(UC_ID_LINE);
  const fileId = filePath.split(/[\\/]/).pop()?.match(/UC-\d+/)?.[0];
  const ucId = (idMatch?.[1] ?? fileId ?? "").toUpperCase();
  if (!ucId) return items;
  const headingIndex = lines.findIndex((line) => UC_HEADING.test(line));
  const heading = headingIndex >= 0 ? lines[headingIndex]?.match(UC_HEADING)?.[1] : void 0;
  items.push({
    id: ucId,
    kind: "use_case",
    title: clean(heading ?? "Use case"),
    file: filePath,
    line: headingIndex >= 0 ? headingIndex + 1 : 1
  });
  for (let i = 0; i < lines.length; i++) {
    const match = lines[i]?.match(FLOW_HEADING);
    if (!match) continue;
    const keyword = (match[1] ?? "").trim();
    const kind = /^main/i.test(keyword) ? "MAIN" : /^variant/i.test(keyword) ? "VARIANT" : "EXCEPTION";
    const label = keyword.replace(/^(Main\s+Flow|Variant|Exception)\s*/i, "").trim();
    const suffix = kind === "MAIN" ? "MAIN" : `${kind}-${slug(label)}`;
    const title = clean(match[2] ?? keyword);
    items.push({
      id: `${ucId}-${suffix}`,
      kind: "flow",
      title: title.length > 0 ? title : keyword,
      file: filePath,
      line: i + 1
    });
  }
  return items;
}
function extractContractSurface(content, filePath) {
  const lines = content.split(/\r?\n/);
  const items = [];
  const opName = content.match(CONTRACT_HEADING)?.[1];
  if (!opName) return items;
  const opId = `OP-${slug(opName)}`;
  let section = "";
  let pc = 0;
  let ex = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const heading = line.match(SECTION_HEADING);
    if (heading) section = (heading[1] ?? "").toLowerCase();
    if (section.startsWith("post-condition")) {
      const bullet = line.match(/^\s*[-*]\s+(.+)$/);
      if (bullet) {
        pc += 1;
        items.push({
          id: `${opId}-PC${pc}`,
          kind: "post_condition",
          title: clean(bullet[1] ?? ""),
          file: filePath,
          line: i + 1
        });
      }
      continue;
    }
    if (section.startsWith("exception")) {
      const row = line.match(/^\|\s*([^|]+?)\s*\|\s*([^|]*?)\s*\|\s*([^|]*?)\s*\|/);
      if (row && !/^condition$/i.test(row[1] ?? "") && !/^-+$/.test(row[1] ?? "")) {
        ex += 1;
        items.push({
          id: `${opId}-EX${ex}`,
          kind: "exception",
          title: clean(row[1] ?? ""),
          file: filePath,
          line: i + 1
        });
      }
    }
  }
  items.unshift({
    id: opId,
    kind: "operation",
    title: opName,
    file: filePath,
    line: 1
  });
  return items;
}
function extractOperationSurface(content, filePath) {
  const items = [];
  let inTable = false;
  for (let i = 0; i < content.split(/\r?\n/).length; i++) {
    const line = content.split(/\r?\n/)[i] ?? "";
    if (!line.trim().startsWith("|")) {
      inTable = false;
      continue;
    }
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (!inTable) {
      if (cells.some((c) => /^operation$/i.test(c))) inTable = true;
      continue;
    }
    if (cells.every((c) => /^-+$/.test(c) || c === "")) continue;
    const cell = cells.find((c) => /`?[A-Za-z_][\w]*\s*\(/.test(c));
    const name = cell?.match(/([A-Za-z_][\w]*)\s*\(/)?.[1];
    if (!name) continue;
    items.push({
      id: `OP-${slug(name)}`,
      kind: "operation",
      title: name,
      file: filePath,
      line: i + 1
    });
  }
  return items;
}
function extractPlannedTypes(content) {
  const planned = [];
  let inTable = false;
  for (const line of content.split(/\r?\n/)) {
    if (!line.trim().startsWith("|")) {
      inTable = false;
      continue;
    }
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (!inTable) {
      if (cells.some((c) => /^type$/i.test(c)) && cells.some((c) => /^count$/i.test(c))) inTable = true;
      continue;
    }
    if (cells.every((c) => /^-+$/.test(c) || c === "")) continue;
    const canonical = TYPE_LABELS[(cells[0] ?? "").toLowerCase()];
    if (!canonical) continue;
    const digits = (cells[1] ?? "").replace(/[^\d]/g, "");
    const count = digits.length > 0 ? Number(digits) : 0;
    planned.push({ type: canonical, count, enforceable: count > 0 });
  }
  return planned;
}
function extractExemptedSurfaceIds(content) {
  const exempted = [];
  let inTable = false;
  for (const line of content.split(/\r?\n/)) {
    if (!line.trim().startsWith("|")) {
      inTable = false;
      continue;
    }
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (!inTable) {
      if (cells.some((c) => /^gap$/i.test(c)) && cells.some((c) => /^decision$/i.test(c))) {
        inTable = true;
      }
      continue;
    }
    if (cells.every((c) => /^-+$/.test(c) || c === "")) continue;
    const decision = cells[cells.length - 1] ?? "";
    if (!/exclusion|not applicable|excluded/i.test(decision)) continue;
    for (const cell of cells) {
      for (const match of cell.matchAll(/\b(?:UC-\d+(?:-[A-Z0-9]+)*|OP-[A-Z0-9]+(?:-[A-Z0-9]+)*)\b/g)) {
        const id = match[0];
        if (!exempted.includes(id)) exempted.push(id);
      }
    }
  }
  return exempted;
}
function extractSurfaceRefs(content, filePath) {
  const blocks = extractTestBlocks(content);
  const mediocreLines = new Set(detectMediocrePatterns(content, filePath).map((issue) => issue.line));
  return blocks.map((block) => ({
    file: filePath,
    line: block.startLine,
    testName: block.name,
    surface: block.surface,
    type: block.type,
    mediocre: mediocreLines.has(block.startLine)
  }));
}
function computeSurfaceCoverage(items, refs) {
  const claimedBy = {};
  const effective = /* @__PURE__ */ new Set();
  for (const ref of refs) {
    for (const raw of ref.surface) {
      const id = raw.trim().toUpperCase();
      if (!id) continue;
      (claimedBy[id] ??= []).push(ref.testName);
      if (ref.mediocre) continue;
      effective.add(id);
      const parent = id.match(/^(.*)-(?:PC|EX)\d+$/)?.[1];
      if (parent) effective.add(parent);
    }
  }
  const covered = [];
  const uncovered = [];
  for (const item of items) {
    (effective.has(item.id.toUpperCase()) ? covered : uncovered).push(item);
  }
  return {
    items,
    covered,
    uncovered,
    claimedBy,
    expectedMinCases: items.length,
    actualCases: refs.length
  };
}
function computeTypeMatrix(refs, planned = []) {
  const declared = [
    ...new Set(refs.map((ref) => ref.type?.toUpperCase()).filter((t) => !!t))
  ].sort();
  const actualCounts = /* @__PURE__ */ new Map();
  for (const ref of refs) {
    const type = ref.type?.toUpperCase();
    if (!type) continue;
    actualCounts.set(type, (actualCounts.get(type) ?? 0) + 1);
  }
  if (planned.length === 0) {
    if (declared.length === 0) {
      return { declared, missingMandatory: [], satisfied: true, planned, shortfall: [] };
    }
    const missingMandatory2 = [];
    for (const required of MANDATORY_TEST_TYPES) {
      if (!declared.includes(required)) missingMandatory2.push(required);
    }
    if (!declared.some((type) => NFR_TEST_TYPES.includes(type))) {
      missingMandatory2.push(`NFR (one of ${NFR_TEST_TYPES.join("|")})`);
    }
    return { declared, missingMandatory: missingMandatory2, satisfied: missingMandatory2.length === 0, planned, shortfall: [] };
  }
  const missingMandatory = [];
  const shortfall = [];
  for (const entry of planned) {
    if (!entry.enforceable) continue;
    const members = TYPE_GROUP_MEMBERS[entry.type] ?? [entry.type];
    const actual = members.reduce((sum, member) => sum + (actualCounts.get(member) ?? 0), 0);
    if (!members.some((member) => declared.includes(member))) missingMandatory.push(entry.type);
    if (actual < entry.count) shortfall.push({ type: entry.type, planned: entry.count, actual });
  }
  return { declared, missingMandatory, satisfied: missingMandatory.length === 0, planned, shortfall };
}

// extensions/unified-process/src/test-quality/requirement-trace.ts
var BOLD_TITLE_REGEX = /^\s*[*-]\s+\*\*(RF|RNF)-(\d+)(?:\s*\([^)]+\))?\s*:?\s*([^*\n]+?)\*\*/;
var BOLD_ID_REGEX = /^\s*[*-]\s+\*\*(RF|RNF)-(\d+)\*\*\s*:?\s*(.+)$/;
var PLAIN_BULLET_REGEX = /^\s*[*-]\s+(RF|RNF)-(\d+)\s*:?\s+(.+)/;
var TABLE_SEPARATOR_REGEX = /^\s*\|[\s-]+\|/;
var TABLE_ROW_REGEX = /^\s*\|\s*(RF|RNF)-(\d+)\s*\|\s*([^|]+?)\s*\|/;
function extractRequirements(mdContent, sourcePath) {
  const requirements = [];
  const lines = mdContent.split(/\r?\n/);
  let inTable = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const boldId = line.match(BOLD_ID_REGEX);
    if (boldId) {
      requirements.push({
        id: `${boldId[1]}-${boldId[2]}`,
        type: boldId[1] ?? "RF",
        title: (boldId[3] ?? "").trim(),
        file: sourcePath,
        line: i + 1
      });
      continue;
    }
    const boldTitle = line.match(BOLD_TITLE_REGEX);
    if (boldTitle) {
      requirements.push({
        id: `${boldTitle[1]}-${boldTitle[2]}`,
        type: boldTitle[1] ?? "RF",
        title: (boldTitle[3] ?? "").trim(),
        file: sourcePath,
        line: i + 1
      });
      continue;
    }
    const plain = line.match(PLAIN_BULLET_REGEX);
    if (plain) {
      requirements.push({
        id: `${plain[1]}-${plain[2]}`,
        type: plain[1] ?? "RF",
        title: (plain[3] ?? "").trim(),
        file: sourcePath,
        line: i + 1
      });
      continue;
    }
    if (inTable) {
      const row = line.match(TABLE_ROW_REGEX);
      if (row) {
        requirements.push({
          id: `${row[1]}-${row[2]}`,
          type: row[1] ?? "RF",
          title: (row[3] ?? "").trim(),
          file: sourcePath,
          line: i + 1
        });
        continue;
      }
    }
    if (TABLE_SEPARATOR_REGEX.test(line)) {
      inTable = true;
      continue;
    }
    if (!line.includes("|")) {
      inTable = false;
    }
  }
  return requirements;
}
function extractTestTraceability(testContent, filePath) {
  const blocks = extractTestBlocks(testContent);
  return blocks.map((block) => ({
    file: filePath,
    line: block.startLine,
    testName: block.name,
    rf: block.rfIds,
    rnf: block.rnfIds
  }));
}
function computeCoverage(requirements, tests) {
  const coveredRfSet = /* @__PURE__ */ new Set();
  const coveredRnfSet = /* @__PURE__ */ new Set();
  for (const test of tests) {
    for (const rf of test.rf) coveredRfSet.add(rf);
    for (const rnf of test.rnf) coveredRnfSet.add(rnf);
  }
  const coveredRf = [];
  const coveredRnf = [];
  const uncoveredRf = [];
  const uncoveredRnf = [];
  for (const req of requirements) {
    const isCovered = req.type === "RF" ? coveredRfSet.has(req.id) : coveredRnfSet.has(req.id);
    if (req.type === "RF") {
      (isCovered ? coveredRf : uncoveredRf).push(req);
    } else {
      (isCovered ? coveredRnf : uncoveredRnf).push(req);
    }
  }
  return { requirements, tests, coveredRf, coveredRnf, uncoveredRf, uncoveredRnf };
}

// extensions/unified-process/src/test-quality/audit-tool.ts
var DEFAULT_REQUIREMENTS_FILE = "docs/up/02-requirements.md";
var TEST_FILE_REGEX = /\.test\.(ts|js|mjs|cjs)$/;
var SKIP_DIRS = /* @__PURE__ */ new Set(["node_modules", ".git", "dist", "coverage", ".next"]);
var SURFACE_ARTIFACT_DIRS = [
  { dir: "docs/up/03-use-cases", kind: "use_case" },
  { dir: "docs/up/06-contracts", kind: "contract" }
];
var EmptyRequirementsError = class extends Error {
  constructor(message) {
    super(message);
    this.name = "EmptyRequirementsError";
  }
};
async function runTestQualityAudit(input) {
  const reqRel = input.requirementsFile ?? DEFAULT_REQUIREMENTS_FILE;
  const reqAbs = isAbsolute(reqRel) ? reqRel : join2(input.cwd, reqRel);
  const requirements = await loadRequirements(reqAbs, input.cwd, reqRel, input.mode);
  const testFiles = await discoverTests(input.cwd, input.scope ?? "project");
  const allIssues = [];
  const allTests = [];
  const allRefs = [];
  for (const file of testFiles) {
    const content = await readFile2(file, "utf8");
    allIssues.push(...detectMediocrePatterns(content, file));
    allTests.push(...extractTestTraceability(content, file));
    allRefs.push(...extractSurfaceRefs(content, file));
  }
  const coverage = computeCoverage(requirements, allTests);
  const surfaceArtifacts = await collectSurfaceItems(input.cwd);
  const plan = await loadTddPlan(input.cwd);
  const rawCoverage = computeSurfaceCoverage(surfaceArtifacts.items, allRefs);
  const typeMatrix = computeTypeMatrix(allRefs, plan.planned);
  const exemptedIds = new Set(plan.exempted.map((id) => id.toUpperCase()));
  const exempted = rawCoverage.uncovered.filter((item) => exemptedIds.has(item.id.toUpperCase()));
  const uncovered = rawCoverage.uncovered.filter((item) => !exemptedIds.has(item.id.toUpperCase()));
  const surfaceCoverage = { ...rawCoverage, uncovered };
  const totals = {
    files: testFiles.length,
    tests: allTests.length,
    mediocre: allIssues.length,
    uncoveredRf: coverage.uncoveredRf.length,
    uncoveredRnf: coverage.uncoveredRnf.length,
    surfaceItems: surfaceCoverage.items.length,
    uncoveredSurface: surfaceCoverage.uncovered.length,
    exemptedSurface: exempted.length
  };
  const passed = input.mode === "strict" ? totals.mediocre === 0 && totals.uncoveredRf === 0 && totals.uncoveredRnf === 0 && totals.uncoveredSurface === 0 && typeMatrix.satisfied : true;
  return {
    mode: input.mode,
    cwd: input.cwd,
    requirementsFile: reqRel,
    totals,
    issues: allIssues,
    coverage,
    surface: { ...surfaceCoverage, types: typeMatrix, sources: surfaceArtifacts.sources, exempted },
    passed
  };
}
async function loadTddPlan(cwd) {
  let content;
  try {
    content = await readFile2(join2(cwd, "docs/up/10-tdd-plan.md"), "utf8");
  } catch {
    return { planned: [], exempted: [] };
  }
  return { planned: extractPlannedTypes(content), exempted: extractExemptedSurfaceIds(content) };
}
async function collectSurfaceItems(cwd) {
  const items = [];
  const sources = [];
  const seen = /* @__PURE__ */ new Set();
  const push = (derived) => {
    for (const item of derived) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      items.push(item);
    }
  };
  for (const { dir, kind } of SURFACE_ARTIFACT_DIRS) {
    let entries;
    try {
      entries = (await readdir2(join2(cwd, dir))).filter((f) => f.endsWith(".md")).sort();
    } catch {
      continue;
    }
    for (const entry of entries) {
      const relative2 = join2(dir, entry);
      const content = await readFile2(join2(cwd, relative2), "utf8");
      push(
        kind === "use_case" ? extractUseCaseSurface(content, relative2) : extractContractSurface(content, relative2)
      );
      sources.push(relative2);
    }
  }
  const operationsRel = "docs/up/04-system-operations.md";
  try {
    const content = await readFile2(join2(cwd, operationsRel), "utf8");
    push(extractOperationSurface(content, operationsRel));
    sources.push(operationsRel);
  } catch {
  }
  return { items, sources };
}
async function loadRequirements(absolutePath, cwd, relativeLabel, mode) {
  let content;
  try {
    content = await readFile2(absolutePath, "utf8");
  } catch (err) {
    if (mode === "strict") {
      throw new EmptyRequirementsError(
        `no requirements file at ${relativeLabel} (cwd=${cwd})`
      );
    }
    content = "";
  }
  const requirements = extractRequirements(content, absolutePath);
  if (mode === "strict" && requirements.length === 0) {
    throw new EmptyRequirementsError(
      `empty requirements: no RF/RNF parseable from ${relativeLabel}`
    );
  }
  return requirements;
}
async function discoverTests(cwd, scope = "project") {
  const out = [];
  await walk(scope === "extensions" ? join2(cwd, "extensions") : cwd, out);
  out.sort();
  return out;
}
async function walk(dir, out) {
  let entries;
  try {
    entries = await readdir2(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = join2(dir, entry.name);
    if (entry.isDirectory()) {
      await walk(full, out);
      continue;
    }
    if (entry.isFile() && TEST_FILE_REGEX.test(entry.name)) {
      out.push(full);
    }
  }
}

// extensions/unified-process/src/test-quality/handoff-tool.ts
import { mkdir as mkdir3, readFile as readFile3, writeFile as writeFile2 } from "node:fs/promises";
import { isAbsolute as isAbsolute2, join as join3 } from "node:path";

// extensions/unified-process/src/test-quality/handoff-generator.ts
var MAX_SMOKE_ENTRIES = 5;
var MAX_OUTPUT_BYTES = 32 * 1024;
function generateHandoffMarkdown(input) {
  const sections = [];
  sections.push(buildHeader(input));
  sections.push(buildSystemIdentity(input));
  sections.push(buildCompletionTable(input));
  sections.push(buildUncoveredSection(input.uncovered));
  sections.push(buildUncoveredSurfaceSection(input.uncoveredSurface));
  sections.push(buildSmokeSection(input.smokeLogEntries));
  sections.push(buildResumeInstructions(input));
  sections.push(buildRecoveryPointers(input.recoveryPointers));
  const md = sections.filter((s) => s.length > 0).join("\n\n");
  if (md.length > MAX_OUTPUT_BYTES) {
    return md.slice(0, MAX_OUTPUT_BYTES) + "\n\n\u2026(truncated to fit 32 KB)\u2026";
  }
  return md;
}
function buildHandoffFilename(iteration, isoTimestamp) {
  const safeStamp = isoTimestamp.replace(/:/g, "-");
  return `HANDOFF-iter-${iteration}-${safeStamp}.md`;
}
function buildHeader(input) {
  return `# Handoff \u2014 Iteration ${input.iteration} \u2192 ${input.iteration + 1}`;
}
function buildSystemIdentity(input) {
  const lines = [
    "## 1. System Identity",
    `- **name:** ${input.systemName}`,
    `- **phase:** ${input.phase}`,
    `- **last updated:** ${input.timestamp}`,
    `- **recommended next:** ${input.recommendedNext ?? "(none)"}`
  ];
  if (input.recommendedReason) {
    lines.push(`- **reason:** ${input.recommendedReason}`);
  }
  return lines.join("\n");
}
function buildCompletionTable(input) {
  const completed = new Set(input.completedActivities);
  const partial = input.partialActivities ?? {};
  const lines = [
    "## 2. Completion Status",
    "",
    "| Activity | Status | Artifact |",
    "| --- | --- | --- |"
  ];
  for (const activity of ACTIVITY_ORDER) {
    if (partial[activity]) {
      lines.push(`| ${activity} | \u26A0 partial | ${partial[activity]} |`);
    } else if (completed.has(activity)) {
      lines.push(`| ${activity} | \u2705 done | \u2014 |`);
    } else {
      lines.push(`| ${activity} | \u274C not started | \u2014 |`);
    }
  }
  return lines.join("\n");
}
function buildUncoveredSection(uncovered) {
  if (uncovered.length === 0) return "";
  const lines = [
    "## 3. Uncovered Requirements",
    `Total uncovered: ${uncovered.length}`,
    ""
  ];
  for (const req of uncovered) {
    lines.push(`- ${req.id} (${req.type}): ${req.title}`);
  }
  return lines.join("\n");
}
function buildUncoveredSurfaceSection(uncovered) {
  if (!uncovered || uncovered.length === 0) return "";
  const lines = [
    "## 3.1 Uncovered Test Surface",
    `Total uncovered surface items: ${uncovered.length}`,
    ""
  ];
  for (const item of uncovered) {
    lines.push(`- ${item.id} (${item.kind}): ${item.title}`);
  }
  return lines.join("\n");
}
function buildSmokeSection(entries) {
  if (entries.length === 0) return "";
  const recent = entries.slice(-MAX_SMOKE_ENTRIES);
  const lines = ["## 4. Last Integration Evidence"];
  for (const entry of recent) {
    lines.push(
      `- ${entry.timestamp} | exit_code: ${entry.exitCode} | ${entry.checkType ?? "smoke"} | \`${entry.command}\``
    );
  }
  return lines.join("\n");
}
function buildResumeInstructions(input) {
  const lines = [
    "## 6. Resume Instructions",
    `1. Open the project at the existing working directory.`,
    `2. Run \`/up\` \u2014 the orchestrator detects the incomplete state and proposes this same handoff.`,
    `3. Run \`up_test_quality_audit\` (strict mode) and resolve every flagged issue.`,
    `4. Run \`up_record_integration_check\` after each smoke run.`
  ];
  if (input.recommendedNext) {
    lines.push(`5. Execute \`${input.recommendedNext}\`.`);
  }
  return lines.join("\n");
}
function buildRecoveryPointers(pointers) {
  if (!pointers) return "";
  const lines = ["## 7. Recovery Pointers"];
  if (pointers.branch) lines.push(`- **branch:** ${pointers.branch}`);
  if (pointers.sessionId) lines.push(`- **session id:** ${pointers.sessionId}`);
  if (pointers.lastArtifactPath) lines.push(`- **last artifact:** ${pointers.lastArtifactPath}`);
  if (lines.length === 1) return "";
  return lines.join("\n");
}

// extensions/unified-process/src/test-quality/handoff-tool.ts
var DEFAULT_OUTPUT_DIR = "docs/up/15-handoff";
var SMOKE_LOG_REL = "docs/up/14-implementation/smoke.log";
var SMOKE_LOG_MAX_ENTRIES = 50;
async function writeHandoffDocument(input) {
  const warnings = [];
  const outputRel = input.outputDir ?? DEFAULT_OUTPUT_DIR;
  const outputAbs = isAbsolute2(outputRel) ? outputRel : join3(input.cwd, outputRel);
  await mkdir3(outputAbs, { recursive: true });
  const timestamp = input.timestamp ?? (/* @__PURE__ */ new Date()).toISOString();
  const filename = buildHandoffFilename(input.state.currentIteration, timestamp);
  const absPath = join3(outputAbs, filename);
  const smokeEntries = await loadSmokeLog(input.cwd, warnings);
  const handoffInput = composeHandoffInput(input, smokeEntries);
  const markdown = generateHandoffMarkdown(handoffInput);
  await writeFile2(absPath, markdown, "utf8");
  return {
    path: absPath,
    filename,
    bytes: Buffer.byteLength(markdown, "utf8"),
    warnings
  };
}
function composeHandoffInput(input, smokeLogEntries) {
  const a = input.auditReport;
  return {
    systemName: input.state.systemName,
    phase: input.state.currentPhase,
    iteration: input.state.currentIteration,
    completedActivities: input.state.completedActivities,
    recommendedNext: input.state.recommendedNextCommand,
    recommendedReason: input.state.recommendedNextReason,
    smokeLogEntries,
    audit: {
      total: a.totals.tests,
      mediocre: a.totals.mediocre,
      uncoveredRf: a.totals.uncoveredRf,
      uncoveredRnf: a.totals.uncoveredRnf,
      uncoveredSurface: a.totals.uncoveredSurface
    },
    uncovered: [
      ...a.coverage.uncoveredRf,
      ...a.coverage.uncoveredRnf
    ],
    uncoveredSurface: a.surface.uncovered.map((s) => ({
      id: s.id,
      kind: s.kind,
      title: s.title
    })),
    outputDir: input.outputDir ?? DEFAULT_OUTPUT_DIR,
    timestamp: input.timestamp ?? (/* @__PURE__ */ new Date()).toISOString(),
    recoveryPointers: input.recoveryPointers
  };
}
async function loadSmokeLog(cwd, warnings) {
  const absSmokeLog = join3(cwd, SMOKE_LOG_REL);
  let raw;
  try {
    raw = await readFile3(absSmokeLog, "utf8");
  } catch {
    warnings.push(`smoke.log not found at ${SMOKE_LOG_REL} (cwd=${cwd})`);
    return [];
  }
  const entries = [];
  for (const block of splitBlocks(raw)) {
    const entry = parseBlock(block);
    if (entry) entries.push(entry);
    if (entries.length >= SMOKE_LOG_MAX_ENTRIES) break;
  }
  return entries;
}
function splitBlocks(content) {
  return content.split(/\n\s*\n/).map((block) => block.trim()).filter((block) => block.length > 0);
}
function parseBlock(block) {
  const fields = /* @__PURE__ */ new Map();
  for (const line of block.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_]+)\s*:\s*(.*)$/);
    if (match && match[1] && match[2] !== void 0) {
      fields.set(match[1].trim().toLowerCase(), match[2].trim());
    }
  }
  const timestamp = fields.get("timestamp");
  const command = fields.get("command");
  const exitRaw = fields.get("exit_code");
  if (!timestamp || !command || exitRaw === void 0) return null;
  const exitCode = Number.parseInt(exitRaw, 10);
  if (Number.isNaN(exitCode)) return null;
  const checkType = fields.get("check_type");
  return checkType !== void 0 ? { timestamp, command, exitCode, checkType } : { timestamp, command, exitCode };
}

// extensions/unified-process/src/tool-validation.ts
var MAX_STATE_UPDATE_BYTES = 10 * 1024;

// extensions/unified-process/src/claude/host.ts
async function loadProjectState(cwd) {
  const state = await restoreStateForProject(cwd, []);
  if (state) await saveStateToProject(cwd, state);
  return state;
}

// extensions/unified-process/src/claude/session.ts
import { mkdir as mkdir4, readFile as readFile4, rename, writeFile as writeFile3 } from "node:fs/promises";
import { dirname as dirname2, join as join4 } from "node:path";
var CLAUDE_SESSION_RELATIVE_PATH = ".pi/unified-process/claude-session.json";
var MAX_TRACKED_SESSIONS = 10;
function resolveProjectDir(cwd) {
  if (typeof cwd === "string" && cwd) return cwd;
  return process.env.UP_PROJECT_DIR || process.env.CLAUDE_PROJECT_DIR || process.cwd();
}
async function readClaudeSession(cwd) {
  try {
    const raw = JSON.parse(await readFile4(join4(cwd, CLAUDE_SESSION_RELATIVE_PATH), "utf8"));
    return {
      autoTransition: raw?.autoTransition !== false,
      sessions: raw?.sessions && typeof raw.sessions === "object" ? raw.sessions : {}
    };
  } catch {
    return { autoTransition: true, sessions: {} };
  }
}
async function writeClaudeSession(cwd, data) {
  const sessions = Object.entries(data.sessions).sort(([, a], [, b]) => b.updated - a.updated).slice(0, MAX_TRACKED_SESSIONS);
  const path = join4(cwd, CLAUDE_SESSION_RELATIVE_PATH);
  await mkdir4(dirname2(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile3(tmp, `${JSON.stringify({ ...data, sessions: Object.fromEntries(sessions) }, null, 2)}
`, "utf8");
  await rename(tmp, path);
}
async function setAutoTransition(cwd, enabled) {
  const data = await readClaudeSession(cwd);
  await writeClaudeSession(cwd, { ...data, autoTransition: enabled });
}

// extensions/unified-process/src/claude/cli.ts
var USAGE = "Usage: up-cli <start|status|next|auto [on|off|toggle|status]|artifacts|audit [strict|report]|handoff|statusline>";
function claudeify(text) {
  return text.replace(/\/skill:up-([a-z0-9-]+)/gi, (_m, skill) => `unified-process:up-${skill.toLowerCase()}`);
}
var ok = (...lines) => ({ stdout: `${lines.join("\n")}
`, code: 0 });
var usage = (message = USAGE) => ({ stdout: `${message}
`, code: 2 });
async function runCli(argv, cwd, stdin = "") {
  const [sub, arg = ""] = argv;
  const mode = arg.trim().toLowerCase();
  switch (sub) {
    case "start": {
      const vision = normalizeVisionText(stdin || argv.slice(1).join(" "));
      if (vision) {
        const state2 = createInitialState(deriveSystemNameFromVision(vision), vision);
        await saveStateToProject(cwd, state2);
        return ok(`\u{1F504} UP process started: "${state2.systemName}"`, "", claudeify(buildStartFollowUp(state2)));
      }
      const state = await loadProjectState(cwd);
      if (!state) return ok("UP_NEEDS_VISION: no UP process exists in this project and no vision was given.");
      const next = getNextActivity(state);
      return ok(
        `\u{1F4D0} UP process resumed: "${state.systemName}"`,
        `Phase: ${state.currentPhase} | Iteration: ${state.currentIteration} | Next: ${next ?? "COMPLETED"} | Artifacts: ${state.artifacts.length}`,
        "",
        claudeify(buildResumeFollowUp(state, next))
      );
    }
    case "status": {
      const state = await loadProjectState(cwd);
      if (!state) return ok(getNoStateMessage());
      const { autoTransition } = await readClaudeSession(cwd);
      return ok(claudeify(formatStatusMessage(state, autoTransition)));
    }
    case "next": {
      const state = await loadProjectState(cwd);
      if (!state) return ok(getNoStateMessage());
      const recommended = getRecommendedNextCommand(state);
      let effective = getEffectiveNextCommand(state);
      if (recommended) {
        const cleared = clearRecommendedNextAction(state);
        await saveStateToProject(cwd, cleared);
        if (effective === "/up-next") effective = getEffectiveNextCommand(cleared);
      }
      if (!effective) return ok("\u2705 Unified Process completed! All artifacts have been generated.");
      return ok(
        `\u25B6\uFE0F Next UP activity: ${claudeify(effective)}`,
        `System: "${state.systemName}" | Phase: ${state.currentPhase}`,
        ...recommended ? [`Recommendation rationale: ${state.recommendedNextReason || "(not provided)"}`] : []
      );
    }
    case "auto": {
      const session = await readClaudeSession(cwd);
      if (!mode || mode === "toggle") {
        await setAutoTransition(cwd, !session.autoTransition);
        return ok(`\u{1F916} UP auto-transition: ${formatAutoMode(!session.autoTransition)}`);
      }
      if (mode === "status") return ok(`\u{1F916} UP auto-transition: ${formatAutoMode(session.autoTransition)}`);
      if (mode === "on" || mode === "off") {
        await setAutoTransition(cwd, mode === "on");
        return ok(`\u{1F916} UP auto-transition: ${formatAutoMode(mode === "on")}`);
      }
      return usage("Usage: /unified-process:up-auto [on|off|status]");
    }
    case "artifacts": {
      const state = await loadProjectState(cwd);
      if (!state?.artifacts.length) return ok("No UP artifacts generated yet. Use /unified-process:up or /unified-process:up-next to start the process.");
      return ok(
        ...state.artifacts.slice().sort((a, b) => a.generated - b.generated).map((a) => `docs/up/${a.path} \u2014 ${a.title} [${a.phase}]`)
      );
    }
    case "audit": {
      if (mode && mode !== "strict" && mode !== "report") return usage("Usage: /unified-process:up-audit [strict|report]");
      const auditMode = mode === "report" ? "report" : "strict";
      try {
        return ok(...formatAuditLines(await runTestQualityAudit({ cwd, mode: auditMode }), auditMode));
      } catch (error) {
        return ok(`\u{1F4CA} UP audit (${auditMode}) \u2014 BLOCKED: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    case "handoff": {
      const state = await loadProjectState(cwd);
      if (!state) return ok(getNoStateMessage());
      const auditReport = await runTestQualityAudit({ cwd, mode: "report" });
      return ok(...formatHandoffLines(await writeHandoffDocument({ cwd, state, auditReport })));
    }
    case "statusline": {
      let dir = cwd;
      try {
        dir = JSON.parse(stdin)?.workspace?.current_dir || cwd;
      } catch {
      }
      const state = await loadProjectState(dir);
      if (!state) return ok("");
      const { autoTransition } = await readClaudeSession(dir);
      return ok(`${getStatusSummary(state)} | ${claudeify(formatRecommendedNextStatus(state))} | \u{1F916} ${autoTransition ? "AUTO" : "MANUAL"}`);
    }
    default:
      return usage();
  }
}
async function readStdin() {
  if (process.stdin.isTTY) return "";
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}
async function main() {
  const argv = process.argv.slice(2);
  const stdin = ["start", "statusline"].includes(argv[0] ?? "") ? await readStdin() : "";
  const result = await runCli(argv, resolveProjectDir(), stdin);
  process.stdout.write(result.stdout);
  process.exitCode = result.code;
}

// extensions/unified-process/src/claude/cli-main.ts
await main();
