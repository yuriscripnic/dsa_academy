import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import * as api from "../api/client";
import type {
  Hint,
  PlaygroundComparisonResult,
  PlaygroundProgress,
  PlaygroundProjectDetail,
  PlaygroundProjectSummary,
  PlaygroundRunResponse,
  PlaygroundStageDetail,
  PlaygroundTraceResponse,
} from "../api/types";

function useInvalidatePlaygroundStage(projectSlug: string, stageSlug: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({
      queryKey: ["playground-stage", projectSlug, stageSlug],
    });
    queryClient.invalidateQueries({
      queryKey: ["playground-project", projectSlug],
    });
    queryClient.invalidateQueries({ queryKey: ["playground-projects"] });
    queryClient.invalidateQueries({ queryKey: ["playground-progress"] });
  };
}

export function usePlaygroundProgress() {
  return useQuery({
    queryKey: ["playground-progress"],
    queryFn: () =>
      api.apiGet<PlaygroundProgress>("/api/playground/progress"),
  });
}

export function usePlaygroundProjects() {
  return useQuery({
    queryKey: ["playground-projects"],
    queryFn: () =>
      api.apiGet<PlaygroundProjectSummary[]>("/api/playground/projects"),
  });
}

export function usePlaygroundProject(slug: string) {
  return useQuery({
    queryKey: ["playground-project", slug],
    queryFn: () =>
      api.apiGet<PlaygroundProjectDetail>(`/api/playground/projects/${slug}`),
    enabled: Boolean(slug),
  });
}

export function usePlaygroundStage(projectSlug: string, stageSlug: string) {
  return useQuery({
    queryKey: ["playground-stage", projectSlug, stageSlug],
    queryFn: () =>
      api.apiGet<PlaygroundStageDetail>(
        `/api/playground/projects/${projectSlug}/stages/${stageSlug}`,
      ),
    enabled: Boolean(projectSlug && stageSlug),
  });
}

export function useRevealPlaygroundHint(
  projectSlug: string,
  stageSlug: string,
) {
  const invalidate = useInvalidatePlaygroundStage(projectSlug, stageSlug);
  return useMutation({
    mutationFn: (level: number) =>
      api.apiPost<Hint>(
        `/api/playground/projects/${projectSlug}/stages/${stageSlug}/hints/${level}`,
        {},
      ),
    onSuccess: invalidate,
  });
}

export function useRunPlaygroundStage(
  projectSlug: string,
  stageSlug: string,
) {
  const invalidate = useInvalidatePlaygroundStage(projectSlug, stageSlug);
  return useMutation({
    mutationFn: ({ code, mode }: { code: string; mode: "run" | "submit" }) =>
      api.apiPost<PlaygroundRunResponse>(
        `/api/playground/projects/${projectSlug}/stages/${stageSlug}/run`,
        { code, mode },
      ),
    onSuccess: invalidate,
  });
}

export function useTracePlaygroundStage(
  projectSlug: string,
  stageSlug: string,
) {
  const invalidate = useInvalidatePlaygroundStage(projectSlug, stageSlug);
  return useMutation({
    mutationFn: ({
      code,
      scenarioId,
      args,
      eventLimit,
    }: {
      code: string;
      scenarioId?: string | null;
      args?: unknown[] | null;
      eventLimit?: number | null;
    }) =>
      api.apiPost<PlaygroundTraceResponse>(
        `/api/playground/projects/${projectSlug}/stages/${stageSlug}/trace`,
        {
          code,
          scenario_id: scenarioId ?? null,
          args: args ?? null,
          event_limit: eventLimit ?? null,
        },
      ),
    onSuccess: invalidate,
  });
}

export function useComparePlaygroundStage(
  projectSlug: string,
  stageSlug: string,
) {
  const invalidate = useInvalidatePlaygroundStage(projectSlug, stageSlug);
  return useMutation({
    mutationFn: ({
      approachA,
      approachB,
      datasetId,
      runs,
    }: {
      approachA: string;
      approachB: string;
      datasetId: string;
      runs: number;
    }) =>
      api.apiPost<PlaygroundComparisonResult>(
        `/api/playground/projects/${projectSlug}/stages/${stageSlug}/compare`,
        {
          approach_a: approachA,
          approach_b: approachB,
          dataset_id: datasetId,
          runs,
        },
      ),
    onSuccess: invalidate,
  });
}
