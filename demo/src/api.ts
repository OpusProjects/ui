import { createApi, unwrap } from "@opusprojects/console";
import { useQuery } from "@tanstack/react-query";
import type {
  Credential,
  Job,
  JobDetail,
  Project,
  Settings,
} from "../service/data";

export type { Credential, Job, JobDetail, Project, Settings };

// The service's API, typed. A real app generates this from its service's
// OpenAPI document; the demo's service has none.
interface Answers<T> {
  responses: {
    200: { headers: object; content: { "application/json": T } };
  };
}
interface One<Method extends "get" | "post", T> {
  parameters: { path: { id: string } };
  get: Method extends "get"
    ? Answers<T> & { parameters: { path: { id: string } } }
    : never;
  post: Method extends "post"
    ? Answers<T> & { parameters: { path: { id: string } } }
    : never;
}
interface Paths {
  "/api/v1/": { get: Answers<{ version: string }> };
  "/api/v1/auth": { get: Answers<{ me: { role: string; method: string } }> };
  "/api/v1/settings": { get: Answers<Settings> };
  "/api/v1/jobs": { get: Answers<Job[]> };
  "/api/v1/projects": { get: Answers<Project[]> };
  "/api/v1/credentials": { get: Answers<Credential[]> };
  "/api/v1/jobs/{id}": One<"get", JobDetail>;
  "/api/v1/projects/{id}": One<"get", Project>;
  "/api/v1/credentials/{id}": One<"get", Credential>;
  // The demo's own: a session that ends in a minute, to see the warning.
  "/api/v1/session/shorten": {
    post: { responses: { 204: { headers: object; content?: never } } };
  };
  "/api/v1/jobs/{id}/run": One<"post", { success: boolean }>;
  "/api/v1/projects/{id}/pull": One<"post", { success: boolean }>;
}

const api = createApi<Paths>();

type List = "jobs" | "projects" | "credentials";

export const load = {
  jobs: async () => unwrap(await api.GET("/api/v1/jobs")),
  projects: async () => unwrap(await api.GET("/api/v1/projects")),
  credentials: async () => unwrap(await api.GET("/api/v1/credentials")),
} satisfies Record<List, () => Promise<unknown>>;

export const useJobs = () =>
  useQuery({ queryKey: ["jobs"], queryFn: load.jobs });
export const useProjects = () =>
  useQuery({ queryKey: ["projects"], queryFn: load.projects });
export const useCredentials = () =>
  useQuery({ queryKey: ["credentials"], queryFn: load.credentials });

export const useVersion = () =>
  useQuery({
    queryKey: ["index"],
    queryFn: async () => unwrap(await api.GET("/api/v1/")),
  }).data?.version;
export const useMe = () =>
  useQuery({
    queryKey: ["auth"],
    queryFn: async () => unwrap(await api.GET("/api/v1/auth")),
  }).data?.me;
export const useSettings = () =>
  useQuery({
    queryKey: ["settings"],
    queryFn: async () => unwrap(await api.GET("/api/v1/settings")),
  });

export const useJob = (id: string) =>
  useQuery({
    queryKey: ["jobs", id],
    queryFn: async () =>
      unwrap(await api.GET("/api/v1/jobs/{id}", { params: { path: { id } } })),
    retry: false,
  });
export const useProject = (id: string) =>
  useQuery({
    queryKey: ["projects", id],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/projects/{id}", { params: { path: { id } } }),
      ),
    retry: false,
  });
export const useCredential = (id: string) =>
  useQuery({
    queryKey: ["credentials", id],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/credentials/{id}", { params: { path: { id } } }),
      ),
    retry: false,
  });

export const runJob = async (id: string) =>
  unwrap(await api.POST("/api/v1/jobs/{id}/run", { params: { path: { id } } }));
export const pullProject = async (id: string) =>
  unwrap(
    await api.POST("/api/v1/projects/{id}/pull", { params: { path: { id } } }),
  );
export const shortenSession = () => api.POST("/api/v1/session/shorten");
