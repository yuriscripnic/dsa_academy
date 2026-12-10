import { useQuery } from "@tanstack/react-query";

import * as api from "../api/client";
import type {
  DashboardData,
  PatternSummary,
  ProblemSummary,
  Profile,
} from "../api/types";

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
