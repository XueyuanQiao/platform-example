export interface Source {
  id: string;
  title: string;
  url: string;
  kind: string;
  note: string;
  artifactId?: string;
}
export interface Evidence {
  id: string;
  title: string;
  category: string;
  status: string;
  summary: string;
  details: string[];
  sourceId: string;
  version?: string;
  build?: string;
  metrics: string[];
  artifactIds?: string[];
}
export interface Week {
  id: number;
  range: string;
  title: string;
  plan: string;
  result: string;
  deviation: string;
  sourceId: string;
}
export interface Phase {
  id: number;
  title: string;
  subtitle: string;
  range: string;
  status: string;
  goal: string;
  weeks: { title: string; range: string; description: string }[];
}
export interface Deliverable {
  id: string;
  category: string;
  title: string;
  date: string;
  status: string;
  note: string;
  evidenceId?: string;
  artifactIds?: string[];
}
export interface Artifact {
  originalTitle?: string;
  id: string;
  title: string;
  category: string;
  track: string;
  summary: string;
  months: number[];
  week?: number | null;
  status: string;
  kind: "markdown" | "pdf" | "json" | "code" | "image";
  sha256: string;
  bytes: number;
  sourceId?: string | null;
  sourceUrl?: string | null;
  sourceRevision?: string | null;
  sourceRepository?: string | null;
  sourcePath?: string | null;
  snapshotDate: string;
  evidenceIds: string[];
  deliverableIds: string[];
  previewUrl: string;
  downloadUrl: string;
  collection?: string;
  parentId?: string | null;
  importedFrom?: string;
  originalName?: string;
  originalSha256?: string;
  originalBytes?: number;
  contextNote?: string;
  libraryHidden?: boolean;
  caseCount?: number;
  executionView?: "suite" | "pipeline" | "sandbox";
  executionTitle?: string;
  externalLinks?: { label: string; url: string }[];
  relatedArtifactIds?: string[];
}
export interface CaseEvidence {
  originalName?: string;
  id?: string | null;
  name: string;
}
export interface ReportCase {
  id: string;
  title: string;
  status: string;
  module?: string;
  priority?: string;
  pre?: string;
  steps?: string;
  expected?: string;
  result?: string;
  actual?: string;
  reason?: string;
  issue?: string;
  verification_limit?: string;
  verification_method?: string;
  execution_time?: string;
  localEvidence?: CaseEvidence[];
}
export interface ArtifactContent extends Artifact {
  content: string | null;
  report?: {
    cases: ReportCase[];
    generated_at?: string;
    status_counts?: Record<string, number>;
  };
  attachments?: CaseEvidence[];
}
export interface SandboxRound {
  name: string;
  mode: string;
  fault: string;
  exit_code: number;
  execution: { passed: number; failed: number; not_run: number };
  readback: { created_ids: number[]; residual_ids: number[] };
  duration_seconds: number;
}
export interface ReportAlignment {
  standardArtifactId: string;
  planArtifactId: string;
  asOf: string;
  statusUpdatedAt?: string;
  mainGoals: {
    id: string;
    criterion: string;
    title: string;
    status: string;
    expected: string;
    work: string;
    progress: string;
    value: string;
    boundary: string;
    evidence: { id: string; label: string }[];
  }[];
  supportingCriteria: {
    id: string;
    criterion: string;
    standard: string;
    observation: string;
    boundary: string;
    status: string;
    evidence: { id: string; label: string }[];
  }[];
}
export interface AcceptanceState {
  requirement: string;
  completed: boolean;
  status?: "completed" | "in_progress" | "not_started";
  conclusion: string;
}
export interface AcceptanceItem extends AcceptanceState {
  id: string;
  number: number;
  plannedMonth: number;
  evidence: { id: string; label: string }[];
  stages: Record<string, AcceptanceState>;
}
export interface AcceptanceBoard {
  asOf: string;
  statusUpdatedAt?: string;
  reportAsOf: string;
  supportingEvidenceAsOf: string;
  currentMonth: number;
  standardArtifactId: string;
  planArtifactId: string;
  groups: {
    id: string;
    name: string;
    sections: { id: string; name: string; items: AcceptanceItem[] }[];
  }[];
}
export interface Showcase {
  acceptance: AcceptanceBoard;
  reportAlignment: ReportAlignment;
  materialArchive?: {
    topLevelFiles: number;
    markdownFiles: number;
    zipFiles: number;
    importedFiles: number;
    documentCount: number;
    imageCount: number;
    attachmentCount: number;
    sourceIds: Record<string, string>;
    fullReportId: string;
    latestReportId: string;
    summaryHtmlId: string;
    summaryPdfId: string;
  };
  projectContext?: {
    positioning: string;
    problems: { title: string; description: string }[];
    reuse: { system: string; role: string }[];
    decision: string;
  };
  artifacts: Artifact[];
  meta: {
    name: string;
    role: string;
    period: string;
    asOf: string;
    sourceReportDate: string;
  };
  sources: Source[];
  evidence: Evidence[];
  weeks: Week[];
  phases: Phase[];
  deliverables: Deliverable[];
  reference: {
    links: Record<string, string>;
    sandbox: { rounds: SandboxRound[] };
    records: Record<string, { title: string; source: string; data: unknown }>;
  };
}
