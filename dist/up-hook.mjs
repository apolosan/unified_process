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

// extensions/unified-process/src/agent-context.ts
var INTEGRATION_CHECKLIST_MARKER = "Integration Checklist";
var INTEGRATION_MATRIX_PATH = "12b-integration-matrix.md";
var IMPLEMENTATION_READY_ACTIVITIES = /* @__PURE__ */ new Set([
  "data-mapping",
  "implementation",
  "deploy",
  "documentation"
]);
function hasIntegrationMatrixArtifact(state) {
  return state.artifacts.some(
    (artifact) => artifact.path === INTEGRATION_MATRIX_PATH || artifact.path.endsWith(`/${INTEGRATION_MATRIX_PATH}`)
  );
}
function buildIntegrationChecklistBlock() {
  return [
    `## ${INTEGRATION_CHECKLIST_MARKER} (Mandatory before Implementation Done)`,
    "",
    "Before declaring implementation complete or deploy-ready, document and execute:",
    "",
    "1. [ ] **Stack up** \u2014 document the command to bring up the application stack (e.g. `docker compose up -d`) and run it",
    "2. [ ] **API health** \u2014 verify health endpoint returns success (e.g. `curl -fsS http://localhost:PORT/health`)",
    "3. [ ] **Smoke run** \u2014 run project smoke command (e.g. `npm run test:smoke`)",
    "4. [ ] **Tier 1 integrated e2e** \u2014 full stack, real endpoints (e.g. `npm run test:e2e:integrated`)",
    "5. [ ] **Evidence** \u2014 append commands, exit codes, and timestamps to `docs/up/14-implementation/smoke.log`",
    "",
    "**Evidence format (smoke.log):**",
    "```",
    "timestamp: <ISO-8601>",
    "command: <exact command>",
    "exit_code: <0 on success>",
    "```",
    "",
    "**Rules:**",
    "- Mock-only or contract-only green tests do **not** satisfy implementation done \u2014 Tier 1 integrated e2e is required for P0 flows.",
    "- D1\u2013D6 visual quality evaluation begins **only after** Tier 1 e2e passes.",
    "- Deploy readiness requires smoke.log with `exit_code: 0`.",
    "",
    `Maintain traceability in \`docs/up/${INTEGRATION_MATRIX_PATH}\` (UC \u2194 operation \u2194 endpoint \u2194 UI screen).`,
    ""
  ].join("\n");
}
function buildMatrixReminder(state) {
  const next = getNextActivity(state);
  const needsMatrix = !hasIntegrationMatrixArtifact(state) && (next === "implementation" || state.completedActivities.includes("implementation") || IMPLEMENTATION_READY_ACTIVITIES.has(next ?? ""));
  if (!needsMatrix) return "";
  return [
    "**Integration matrix:** `docs/up/12b-integration-matrix.md` is missing \u2014 create or update it before wiring UI to API.",
    ""
  ].join("\n");
}
var QUALITY_GATE_ACTIVITIES = /* @__PURE__ */ new Set(["tdd", "implementation", "use-cases", "contracts"]);
function buildQualityGateReminder(state) {
  const next = getNextActivity(state);
  if (!next || !QUALITY_GATE_ACTIVITIES.has(next)) return "";
  return [
    "",
    "--- Mandatory Quality Gate (RF-21) ---",
    "Before saving TDD plans (10-tdd-plan.md), test batteries (10-tests/*),",
    'or implementation artifacts, you MUST call up_test_quality_audit(mode="strict")',
    "and resolve every flagged P1/P2/coverage-gap violation.",
    "Acceptance: 0 mediocre tests, 0 uncovered RF, 0 uncovered RNF,",
    "0 uncovered surface items (every use case, flow, operation,",
    "post-condition and exception claimed via @surface by a non-mediocre test),",
    "and a complete @type matrix (UNIT, INTEGRATION, E2E-T1, E2E-T2 + one NFR type).",
    "If audit reports failures, rewrite the affected tests and re-audit",
    "before persisting any further artifact."
  ].join("\n");
}
function buildUPAgentContext(state, options) {
  const next = getNextActivity(state);
  const artifactsList = state.artifacts.length ? state.artifacts.map((artifact) => `- ${artifact.path}: ${artifact.title} [${artifact.phase}]`).join("\n") : "(no artifacts generated yet)";
  const explicitNext = getRecommendedNextCommand(state);
  return [
    "",
    "## Unified Process (UP) Context",
    `**System:** ${state.systemName}`,
    "**Authoritative system vision:**",
    state.vision || "(not provided)",
    "",
    `**Automatic transition mode:** ${options.autoTransitionEnabled ? "ENABLED \u2014 do not ask the user to invoke the next UP command manually when a stage is completed; the extension will continue the flow." : "DISABLED \u2014 recommend the next UP command to the user as usual."}`,
    `**Explicit recommended next command:** ${explicitNext ?? "(none)"}`,
    ...state.recommendedNextReason ? [`**Recommendation rationale:** ${state.recommendedNextReason}`] : [],
    `**Phase:** ${state.currentPhase} | **Iteration:** ${state.currentIteration}`,
    `**Next activity:** ${next ?? "\u2705 PROCESS COMPLETED"}`,
    `**Completed activities:** ${state.completedActivities.join(", ") || "(none)"}`,
    `**Generated artifacts (${state.artifacts.length}):**`,
    artifactsList,
    "",
    buildMatrixReminder(state),
    buildIntegrationChecklistBlock(),
    "**Available UP tools:** up_save_artifact, up_load_artifact, up_update_state, up_list_artifacts, up_record_integration_check, up_require_paths",
    "**Available UP skills:** /skill:up-orchestrator, /skill:up-5w2h (Step 0 for ALL activities),",
    "/skill:up-vision, /skill:up-requirements, /skill:up-use-cases, /skill:up-sequence-diagrams,",
    "/skill:up-conceptual-model, /skill:up-contracts,",
    "/skill:up-tech-stack (MANDATORY gate 1: stack locked after Contracts \u2014 detects requester tech level),",
    "/skill:up-tdd (MANDATORY gate 2: full test battery \u2014 uses tools from 11-tech-stack.md),",
    "/skill:up-design-patterns (gate 3: MCP design-patterns + internet research \u2014 patterns feed the DCD),",
    "/skill:up-object-design, /skill:up-interface-design,",
    "/skill:up-design-system (last design activity: shadcn/radix/flyonui MCPs \u2014 research + select + generate UI code),",
    "/skill:up-data-mapping,",
    "/skill:up-implementation (FINAL Construction: generate full application code in PROJECT_ROOT/src/; maintain 100% TDD green gate; Tier 1 integrated e2e before D1\u2013D6),",
    "/skill:up-deploy (FIRST Transition: deploy with smoke tests and rollback; requires smoke.log evidence),",
    "/skill:up-documentation (LAST Transition: generate full documentation set from UP artifacts, implementation, and deploy evidence using MCP/CLI tools such as mmdc),",
    "**IMPORTANT \u2014 System Naming Protocol:** when a process starts or resumes, read the authoritative vision first and persist the canonical systemName with up_update_state if the current name is provisional, truncated, or improvable.",
    "**IMPORTANT \u2014 Next Action Protocol:** when /skill:up-orchestrator decides what must happen next, it should persist `recommendedNextCommand` and `recommendedNextReason` with up_update_state before saving/updating the process plan. Use this explicit recommendation for refinement loops, upstream returns, and non-linear iteration.",
    "**IMPORTANT \u2014 Tech Stack:** collect tech signals throughout ALL phases (language/framework/infra mentions, team skills, domain constraints).",
    "**IMPORTANT \u2014 TDD Rules:** no implementation before the test battery is locked; tests are immutable unless a real artifact inconsistency is proven.",
    "**IMPORTANT \u2014 Iteration Protocol:** if implementation reveals a design gap, return to the appropriate upstream activity, regenerate downstream artifacts, then resume implementation.",
    "**IMPORTANT \u2014 Deployment Protocol:** never deploy to production without explicit requester approval. Default target is homologation. Do not declare deploy-ready without smoke.log exit_code 0.",
    "**IMPORTANT \u2014 Documentation Protocol:** final documentation should be generated from authoritative artifacts and real outputs; render Mermaid diagrams when possible.",
    "**IMPORTANT:** every activity must begin with a 5W2H analysis.",
    ""
  ].join("\n");
}

// extensions/unified-process/src/auto-transition.ts
function buildUPSkillCommand(skillName) {
  const normalized = skillName.trim().toLowerCase();
  if (!normalized) return null;
  if (isAutoChainSkill(normalized)) return `/skill:up-${normalized}`;
  return null;
}
function extractActivityFromUPCommand(command) {
  const match = command.match(/^\/skill:up-([a-z-]+)$/i);
  return match?.[1]?.toLowerCase() ?? null;
}
function isAutoChainSkill(skillName) {
  if (!skillName) return false;
  return skillName === "orchestrator" || ACTIVITY_ORDER.includes(skillName);
}
function decideNextTransition(state, completed) {
  if (!completed.progressDetected) {
    return {
      kind: "pause",
      message: `\u{1F916} UP auto-transition paused after ${completed.command}: no UP artifact/state update was detected in the last step.`
    };
  }
  if (!state) return null;
  const explicitNextCommand = getRecommendedNextCommand(state);
  if (explicitNextCommand) {
    if (explicitNextCommand === completed.command) {
      return {
        kind: "pause",
        message: `\u{1F916} UP auto-transition paused: explicit next command ${explicitNextCommand} matches the command that just ran, which could create a blind loop.`
      };
    }
    return {
      kind: "dispatch",
      command: explicitNextCommand,
      clearRecommendation: true,
      message: `UP auto-transition \u2192 explicit recommendation${state.recommendedNextReason ? ` (${state.recommendedNextReason})` : ""}`
    };
  }
  if (completed.skillName === "orchestrator") {
    const nextCommand = getEffectiveNextCommand(state);
    if (!nextCommand) return { kind: "done", message: "\u{1F916} UP auto-transition: process completed." };
    return { kind: "dispatch", command: nextCommand, clearRecommendation: false, message: `UP auto-transition \u2192 ${nextCommand}` };
  }
  return {
    kind: "dispatch",
    command: "/skill:up-orchestrator",
    clearRecommendation: false,
    message: "UP auto-transition \u2192 orchestrator"
  };
}
var CLAUDE_PLUGIN_NAME = "unified-process";
function toClaudeSkillRef(command) {
  const skill = extractActivityFromUPCommand(command.trim());
  return skill && isAutoChainSkill(skill) ? `${CLAUDE_PLUGIN_NAME}:up-${skill}` : null;
}
function fromClaudeSkillRef(text) {
  const match = text.trim().match(/^\/?(?:([a-z0-9-]+):)?up-([a-z0-9-]+)\b/i);
  if (!match || match[1] && match[1].toLowerCase() !== CLAUDE_PLUGIN_NAME) return null;
  return buildUPSkillCommand(match[2]);
}

// extensions/unified-process/src/tool-validation.ts
var MAX_STATE_UPDATE_BYTES = 10 * 1024;

// extensions/unified-process/src/test-quality/handoff-generator.ts
var MAX_OUTPUT_BYTES = 32 * 1024;

// extensions/unified-process/src/claude/host.ts
async function loadProjectState(cwd) {
  const state = await restoreStateForProject(cwd, []);
  if (state) await saveStateToProject(cwd, state);
  return state;
}

// extensions/unified-process/src/claude/session.ts
import { mkdir as mkdir2, readFile as readFile2, rename, writeFile as writeFile2 } from "node:fs/promises";
import { dirname as dirname2, join as join2 } from "node:path";
var CLAUDE_SESSION_RELATIVE_PATH = ".pi/unified-process/claude-session.json";
var MAX_TRACKED_SESSIONS = 10;
function resolveProjectDir(cwd) {
  if (typeof cwd === "string" && cwd) return cwd;
  return process.env.UP_PROJECT_DIR || process.env.CLAUDE_PROJECT_DIR || process.cwd();
}
async function readClaudeSession(cwd) {
  try {
    const raw = JSON.parse(await readFile2(join2(cwd, CLAUDE_SESSION_RELATIVE_PATH), "utf8"));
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
  const path = join2(cwd, CLAUDE_SESSION_RELATIVE_PATH);
  await mkdir2(dirname2(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile2(tmp, `${JSON.stringify({ ...data, sessions: Object.fromEntries(sessions) }, null, 2)}
`, "utf8");
  await rename(tmp, path);
}

// extensions/unified-process/src/claude/hooks.ts
var MAX_AUTO_CHAIN = 30;
var MCP_TOOL_PREFIX = "mcp__plugin_unified-process_up__";
var HARNESS_NOTE = [
  "## Unified Process plugin \u2014 Claude Code name mapping",
  "- UP skills written as `/skill:up-X` are the Claude Code skills `unified-process:up-X` (invoke with the Skill tool).",
  `- UP tools written as \`up_*\` (e.g. up_save_artifact) are the MCP tools \`${MCP_TOOL_PREFIX}up_*\`.`,
  "- `/up-next`, `/up-status`, `/up-auto` are the slash commands `/unified-process:up-next` etc.",
  "- External MCP servers named in skills (shadcn, radix, flyonui, design-patterns) appear as `mcp__<server>__<tool>` when configured."
].join("\n");
function contextOutput(hookEventName, additionalContext) {
  return { hookSpecificOutput: { hookEventName, additionalContext } };
}
function compactStatus(state, autoTransition) {
  return [
    `[Unified Process] ${getStatusSummary(state)} | next: ${getNextActivity(state) ?? "COMPLETED"} | auto-transition: ${autoTransition ? "ON" : "OFF"}`,
    "Full UP context: /unified-process:up-status."
  ].join("\n");
}
function fullContext(state, autoTransition) {
  return [HARNESS_NOTE, buildUPAgentContext(state, { autoTransitionEnabled: autoTransition })].join("\n");
}
function freshTurn(command, chain = 0) {
  return { command, progress: false, chain, updated: Date.now() };
}
function isToolError(response) {
  return Boolean(response && typeof response === "object" && (response.isError === true || response.is_error === true));
}
async function handleHook(event, input) {
  const cwd = resolveProjectDir(input.cwd);
  const sid = input.session_id || "default";
  if (event === "SessionStart") {
    const state = await loadProjectState(cwd);
    if (!state) return null;
    const { autoTransition } = await readClaudeSession(cwd);
    return contextOutput("SessionStart", fullContext(state, autoTransition) + buildQualityGateReminder(state));
  }
  if (event === "UserPromptSubmit") {
    const session = await readClaudeSession(cwd);
    const command = fromClaudeSkillRef(input.prompt ?? "");
    session.sessions[sid] = freshTurn(command);
    await writeClaudeSession(cwd, session);
    const state = await loadProjectState(cwd);
    if (!state) return null;
    const isUPInvocation = /^\s*\/unified-process:/i.test(input.prompt ?? "");
    const context = isUPInvocation ? fullContext(state, session.autoTransition) : compactStatus(state, session.autoTransition);
    return contextOutput("UserPromptSubmit", context + buildQualityGateReminder(state));
  }
  if (event === "PostToolUse") {
    const tool = input.tool_name ?? "";
    const session = await readClaudeSession(cwd);
    const turn = session.sessions[sid] ?? freshTurn(null);
    if (tool === "Skill") {
      const command = fromClaudeSkillRef(String(input.tool_input?.skill ?? ""));
      if (!command) return null;
      turn.command = command;
    } else if (/(^|__)up_(save_artifact|update_state)$/.test(tool)) {
      if (isToolError(input.tool_response)) return null;
      turn.progress = true;
    } else {
      return null;
    }
    session.sessions[sid] = { ...turn, updated: Date.now() };
    await writeClaudeSession(cwd, session);
    return null;
  }
  if (event === "Stop") {
    const session = await readClaudeSession(cwd);
    const turn = session.sessions[sid];
    if (!session.autoTransition || !turn?.command) return null;
    session.sessions[sid] = freshTurn(null, turn.chain);
    await writeClaudeSession(cwd, session);
    if (turn.chain >= MAX_AUTO_CHAIN) {
      return { systemMessage: `\u{1F916} UP auto-transition paused: ${MAX_AUTO_CHAIN} automatic steps in a row. Send any prompt or /unified-process:up-next to continue.` };
    }
    const state = turn.progress ? await loadProjectState(cwd) : null;
    const decision = decideNextTransition(state, {
      command: turn.command,
      skillName: extractActivityFromUPCommand(turn.command) ?? "",
      progressDetected: turn.progress
    });
    if (!decision) return null;
    if (decision.kind !== "dispatch") return { systemMessage: decision.message };
    let command = decision.command;
    if (decision.clearRecommendation && state) {
      const cleared = clearRecommendedNextAction(state);
      await saveStateToProject(cwd, cleared);
      if (command === "/up-next") command = getEffectiveNextCommand(cleared) ?? "";
    }
    const skill = toClaudeSkillRef(command);
    if (!skill) return { systemMessage: "\u{1F916} UP auto-transition: process completed." };
    session.sessions[sid] = freshTurn(command, turn.chain + 1);
    await writeClaudeSession(cwd, session);
    return {
      decision: "block",
      reason: `${decision.message}. Invoke the skill \`${skill}\` now with the Skill tool and complete that UP activity, persisting results with ${MCP_TOOL_PREFIX}up_save_artifact / up_update_state.`
    };
  }
  return null;
}
async function runHookCli(event, stdin2) {
  try {
    const input = JSON.parse(stdin2);
    if (!event || !input || typeof input !== "object") return "";
    const output = await handleHook(event, input);
    return output ? JSON.stringify(output) : "";
  } catch {
    return "";
  }
}

// extensions/unified-process/src/claude/hook-main.ts
var stdin = "";
try {
  for await (const chunk of process.stdin) stdin += chunk;
  process.stdout.write(await runHookCli(process.argv[2], stdin));
} catch {
}
process.exitCode = 0;
