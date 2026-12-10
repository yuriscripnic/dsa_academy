import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import * as api from "../api/client";
import type {
  Config,
  DashboardData,
  Hint,
  InterviewDifficulty,
  InterviewSession,
  InterviewSessionSummary,
  PatternSummary,
  ProblemDetail,
  ProblemSummary,
  Profile,
  QuizQuestion,
  RunResponse,
} from "../api/types";

export function useConfig() {
  return useQuery({
    queryKey: ["config"],
    queryFn: () => api.apiGet<Config>("/api/config"),
  });
}

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: () => api.apiGet<Profile>("/api/profile"),
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api.apiGet<DashboardData>("/api/dashboard"),
  });
}

export function usePatterns() {
  return useQuery({
    queryKey: ["patterns"],
    queryFn: () => api.apiGet<PatternSummary[]>("/api/patterns"),
  });
}

export function useProblems(pattern?: string) {
  const suffix = pattern ? `?pattern=${encodeURIComponent(pattern)}` : "";
  return useQuery({
    queryKey: ["problems", pattern ?? "all"],
    queryFn: () => api.apiGet<ProblemSummary[]>(`/api/problems${suffix}`),
  });
}

export function useProblem(slug: string) {
  return useQuery({
    queryKey: ["problem", slug],
    queryFn: () => api.apiGet<ProblemDetail>(`/api/problems/${slug}`),
    enabled: Boolean(slug),
  });
}

export function useQuiz() {
  return useQuery({
    queryKey: ["quiz"],
    queryFn: () => api.apiGet<QuizQuestion[]>("/api/quiz"),
  });
}

export function useRevealHint(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (level: number) =>
      api.apiPost<Hint>(`/api/problems/${slug}/hints/${level}`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["problem", slug] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}

export function useRunProblem(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ code, mode }: { code: string; mode: "run" | "submit" }) =>
      api.apiPost<RunResponse>(`/api/problems/${slug}/run`, { code, mode }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["problem", slug] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      queryClient.invalidateQueries({ queryKey: ["patterns"] });
    },
  });
}

export function useAddMistake(slug: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      attemptId,
      type,
      note,
    }: {
      attemptId: number;
      type: string;
      note?: string;
    }) =>
      api.apiPost(`/api/problems/${slug}/mistakes`, {
        attempt_id: attemptId,
        type,
        note,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["problem", slug] });
    },
  });
}

export function useInterviewSessions() {
  return useQuery({
    queryKey: ["interview-sessions"],
    queryFn: () =>
      api.apiGet<InterviewSessionSummary[]>("/api/interview/sessions"),
  });
}

export function useInterviewSession(id: number | null) {
  return useQuery({
    queryKey: ["interview-session", id],
    queryFn: () =>
      api.apiGet<InterviewSession>(`/api/interview/sessions/${id}`),
    enabled: id !== null,
  });
}

export function useCreateInterviewSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (difficulty: InterviewDifficulty) =>
      api.apiPost<InterviewSession>("/api/interview/sessions", {
        difficulty,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["interview-sessions"] });
    },
  });
}
