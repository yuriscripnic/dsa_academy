export interface Profile {
  total_xp: number;
  level: number;
  xp_into_level: number;
  xp_for_next: number;
  current_streak: number;
  longest_streak: number;
  solved_count: number;
  mastered_count: number;
}

export interface Config {
  tutor_enabled: boolean;
  tutor_provider: string;
  tutor_model: string;
  app_version: string;
}

export interface PatternSummary {
  slug: string;
  title: string;
  description: string;
  notes: string[];
  recognition_signals: string[];
  use_when: string[];
  avoid_when: string[];
  typical_complexity: string;
  common_mistakes: string[];
  order: number;
  total_problems: number;
  mastered: number;
  solved_with_hints: number;
  in_progress: number;
  average_hint_level: number;
}

export interface ProblemSummary {
  slug: string;
  title: string;
  pattern: string;
  difficulty: string;
  estimated_minutes: number;
  mastery_state: string;
}

export type QuizOptionKind = "wrong" | "brute" | "interview";

export interface QuizOption {
  kind: QuizOptionKind;
  text: string;
}

export interface QuizQuestion {
  id: string;
  pattern: string;
  prompt: string;
  options: QuizOption[];
  explanation: string;
}

export interface RecentAttempt {
  id: number;
  problem_slug: string;
  problem_title: string;
  mode: string;
  status: string;
  passed: number;
  total: number;
  created_at: string;
}

export interface LastAttempt {
  id: number;
  mode: "run" | "submit";
  status: string;
  passed: number;
  total: number;
  created_at: string;
  code: string;
}

export interface DashboardData {
  profile: Profile;
  patterns: PatternSummary[];
  recent_attempts: RecentAttempt[];
  continue_problem: string | null;
  weakest_pattern: string | null;
}

export interface Parameter {
  name: string;
  type: string;
}

export interface Example {
  args: unknown[];
  expected: unknown;
}

export interface Hint {
  level: number;
  text: string;
}

export interface ProblemDetail {
  slug: string;
  title: string;
  pattern: string;
  difficulty: string;
  estimated_minutes: number;
  function_name: string;
  parameters: Parameter[];
  return_type: string;
  time_complexity: string;
  space_complexity: string;
  tags: string[];
  statement: string;
  examples: Example[];
  starter_code: string;
  hints: Hint[];
  reference_revealed: boolean;
  reference_code: string | null;
  mastery_state: string;
  max_hint_level: number;
  last_attempt: LastAttempt | null;
}

export interface CaseResult {
  name: string;
  visible: boolean;
  passed: boolean;
  duration_ms: number;
  error_type: string | null;
  error_message: string | null;
  expected: unknown;
  actual: unknown;
  traceback?: string | null;
}

export interface RunSummary {
  total: number;
  passed: number;
  failed: number;
  duration_ms: number;
}

export interface Progress {
  problem_slug: string;
  mastery_state: string;
  best_solve_hint_level: number | null;
  max_hint_level: number;
  solve_count: number;
  first_solved_at: string | null;
}

export interface RunError {
  type: string;
  message: string;
  traceback?: string | null;
}

export interface RunResponse {
  attempt_id: number;
  status: string;
  cases: CaseResult[];
  summary: RunSummary;
  xp_awarded: number;
  mistake_type: string | null;
  profile: Profile;
  progress: Progress;
  error: RunError | null;
}

export type InterviewDifficulty = "senior" | "senior_plus" | "staff";

export interface InterviewProblem {
  slug: string;
  title: string;
  difficulty: string;
  estimated_minutes: number;
  function_name: string;
  parameters: { name: string; type: string }[];
  return_type: string;
  statement: string;
  examples: { args: unknown[]; expected: unknown }[];
  starter_code: string;
}

export interface InterviewMessage {
  id: number;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface InterviewSessionSummary {
  id: number;
  problem_title: string;
  difficulty: InterviewDifficulty;
  status: string;
  started_at: string;
  finished_at: string | null;
  verdict: string | null;
}

export interface InterviewSession {
  id: number;
  difficulty: InterviewDifficulty;
  time_limit_s: number;
  started_at: string;
  finished_at: string | null;
  status: string;
  problem: InterviewProblem;
  messages: InterviewMessage[];
  report: string | null;
  verdict: string | null;
}

export interface PlaygroundStageProgress {
  completed: boolean;
  completed_at: string | null;
  independent_completed: boolean;
  max_hint_level: number;
  reference_revealed: boolean;
}

export interface PlaygroundStageSummary {
  slug: string;
  title: string;
  order: number;
  progress: PlaygroundStageProgress;
}

export interface PlaygroundProjectSummary {
  slug: string;
  title: string;
  domain: string;
  short_description: string;
  difficulty: string;
  estimated_minutes: number;
  related_patterns: string[];
  algorithms: string[];
  stages_total: number;
  stages_completed: number;
  started: boolean;
  completed: boolean;
  resume_stage_slug: string | null;
}

export interface PlaygroundProjectDetail extends PlaygroundProjectSummary {
  objectives: string[];
  prerequisites: string[];
  overview: string;
  stages: PlaygroundStageSummary[];
}

export interface PlaygroundProgressProject {
  slug: string;
  title: string;
  stages_total: number;
  stages_completed: number;
  started: boolean;
  completed: boolean;
}

export interface PlaygroundProgress {
  projects_started: number;
  projects_completed: number;
  stages_completed: number;
  stages_total: number;
  independent_completions: number;
  experiments_executed: number;
  comparisons_performed: number;
  hints_used: number;
  reference_views: number;
  total_attempts: number;
  projects: PlaygroundProgressProject[];
}

export interface PlaygroundScenario {
  id: string;
  title: string;
  description: string;
  args: unknown[];
}

export interface PlaygroundComparisonApproach {
  id: string;
  title: string;
  time_complexity: string;
  space_complexity: string;
}

export interface PlaygroundApproachResult extends PlaygroundComparisonApproach {
  status: "ok" | "error" | "timeout";
  runs: number;
  median_ms: number;
  median_events: number;
  median_visited: number;
  median_memory_kb: number;
  result: unknown;
  truncated: boolean;
}

export interface PlaygroundComparisonResult {
  dataset_id: string;
  dataset_title: string;
  dataset_args: unknown[];
  approaches: PlaygroundApproachResult[];
  note: string;
}

export interface PlaygroundStageDetail {
  project_slug: string;
  project_title: string;
  slug: string;
  title: string;
  order: number;
  objective: string;
  statement: string;
  constraints: string[];
  exploration_questions: string[];
  completion_criteria: string[];
  function_name: string;
  parameters: Parameter[];
  return_type: string;
  time_complexity: string;
  space_complexity: string;
  visualization:
    | "graph"
    | "tree"
    | "heap"
    | "list"
    | "stack"
    | "queue"
    | "dp_table"
    | "backtracking"
    | null;
  starter_code: string;
  examples: Example[];
  hints: Hint[];
  reference_revealed: boolean;
  reference_code: string | null;
  progress: PlaygroundStageProgress;
  last_code: string | null;
  scenarios: PlaygroundScenario[];
  comparison: PlaygroundComparisonApproach[];
  prev_stage_slug: string | null;
  next_stage_slug: string | null;
}

export interface TraceEvent {
  step: number;
  type: string;
  ids: string[];
  changes: Record<string, unknown>;
  state: Record<string, unknown>;
  explanation: string;
}

export interface PlaygroundGraph {
  nodes: string[];
  edges: string[][];
  weights?: Record<string, Record<string, number>>;
}

export type PlaygroundTreeEdge = [parent: string, child: string, label?: string];

export interface PlaygroundTree {
  nodes: [id: string, label: string][];
  edges: PlaygroundTreeEdge[];
}

export interface PlaygroundListItem {
  id: string;
  label: string;
}

export interface PlaygroundVisualization {
  type: string;
  graph: PlaygroundGraph | null;
  tree: PlaygroundTree | null;
  items: PlaygroundListItem[] | null;
}

export interface PlaygroundRunResponse {
  status: string;
  cases: CaseResult[];
  summary: RunSummary;
  error: RunError | null;
  progress: PlaygroundStageProgress;
}

export interface PlaygroundTraceResponse {
  status: "ok" | "error" | "timeout";
  result: unknown;
  error: RunError | null;
  events: TraceEvent[];
  truncated: boolean;
  event_limit: number;
  visualization: PlaygroundVisualization | null;
  progress: PlaygroundStageProgress;
}
