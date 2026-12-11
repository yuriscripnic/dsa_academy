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
