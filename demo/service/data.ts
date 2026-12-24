import type {
  CredentialDetailLike,
  ProjectDetailLike,
  RunLike,
  LdapView,
  ApiKeyView,
} from "@opusprojects/console";

// What the invented service holds: every name and address is made up, and
// nothing in it ever changes, so a page always looks the same.

export interface Job {
  id: string;
  title: string;
  description: string;
  project: string;
  cached: boolean;
  is_fresh: boolean;
  age_seconds: number | null;
  ttl_seconds: number;
  schedule: string | null;
  sync_interval_seconds: number | null;
  sync_health: {
    last_attempt_age_seconds: number | null;
    last_success_age_seconds: number | null;
    last_error: string | null;
    consecutive_failures: number;
  };
}

export interface JobDetail extends Job {
  settings: Record<string, unknown>;
  previous: string;
  current: string;
  history: RunLike[];
}

export type Project = ProjectDetailLike & {
  id: string;
  title: string;
  description: string;
  credential: string | null;
};

export type Credential = CredentialDetailLike & {
  id: string;
  title: string;
  description: string;
  users: number;
};

export interface Settings {
  uptime_seconds: number;
  ldap: LdapView;
  api_keys: ApiKeyView[];
}

const HOUR = 3600;

const job = (
  id: string,
  description: string,
  more: Partial<Job> = {},
  error?: string,
): Job => ({
  id,
  title: id,
  description,
  project: "scripts",
  cached: true,
  is_fresh: true,
  age_seconds: 120,
  ttl_seconds: HOUR,
  schedule: null,
  sync_interval_seconds: 900,
  sync_health: {
    last_attempt_age_seconds: 120,
    last_success_age_seconds: error ? 2 * HOUR : 120,
    last_error: error ?? null,
    consecutive_failures: error ? 3 : 0,
  },
  ...more,
});

export const jobs: Job[] = [
  job("address-book", "People and teams, from the directory", {
    schedule: "15 4 * * *",
    sync_interval_seconds: null,
  }),
  job(
    "backup-report",
    "Last night's backups, one line per machine",
    {},
    "backup.example.net did not answer in 30s",
  ),
  job("certificates", "When each certificate runs out", {
    is_fresh: false,
    age_seconds: 2 * HOUR,
  }),
  job("disk-usage", "Free space on every volume", { ttl_seconds: 600 }),
  job("new-machines", "Machines seen for the first time", {
    cached: false,
    is_fresh: false,
    age_seconds: null,
    sync_health: {
      last_attempt_age_seconds: null,
      last_success_age_seconds: null,
      last_error: null,
      consecutive_failures: 0,
    },
  }),
];

// Twenty-four runs, enough to need a second page; every eighth one failed.
const history: RunLike[] = Array.from({ length: 24 }, (_, i) => ({
  started_at: 1_790_000_000 - i * 900,
  age_seconds: 120 + i * 900,
  duration_ms: 1200 + i * 10,
  trigger: i === 1 ? "manual" : "scheduled",
  by: i === 1 ? "ana" : null,
  scope: "full",
  error: i % 8 === 7 ? "The source did not answer in 30s" : null,
  hosts: 1023,
  groups: 12,
}));

export const jobDetail = (id: string): JobDetail | undefined => {
  const found = jobs.find((j) => j.id === id);
  return (
    found && {
      ...found,
      settings: {
        source: "https://inventory.example.net/v1",
        retries: 3,
        only: ["web", "db"],
        verify: true,
      },
      previous: "source: inventory\nretries: 2\nverify: true\n",
      current: "source: inventory\nretries: 3\nverify: true\n",
      history: found.cached ? history : [],
    }
  );
};

const project = (
  id: string,
  description: string,
  more: Partial<Project> = {},
): Project => ({
  id,
  title: id,
  description,
  credential: null,
  git_url: `https://git.example.net/demo/${id}.git`,
  branch: "main",
  revision: "4f2a9c1e7b3d5f60718293a4b5c6d7e8f9012345",
  schedule: null,
  sync_interval_seconds: 300,
  sync_on_boot: true,
  timeout_seconds: 60,
  checkout_present: true,
  sync_health: {
    last_attempt_age_seconds: 60,
    last_success_age_seconds: 60,
    last_error: null,
    consecutive_failures: 0,
  },
  ...more,
});

export const projects: Project[] = [
  // A token in the address: no page may ever show it.
  project("scripts", "What the jobs run", {
    git_url: "https://robot:s3cret@git.example.net/demo/scripts.git",
    credential: "git-token",
  }),
  project("templates", "Texts of the mails", {
    revision: null,
    checkout_present: false,
    sync_health: {
      last_attempt_age_seconds: 60,
      last_success_age_seconds: null,
      last_error: "repository not found",
      consecutive_failures: 2,
    },
  }),
];

const credential = (
  id: string,
  description: string,
  more: Partial<Credential>,
): Credential => ({
  id,
  title: id,
  description,
  type: "token",
  backend: "env",
  resolves: true,
  error: null,
  env_vars: [],
  secret_file: null,
  secret_keys: ["token"],
  file_keys: [],
  used_by: { ldap: false },
  users: 1,
  ...more,
});

export const credentials: Credential[] = [
  credential("directory", "Looks people up", {
    type: "password",
    env_vars: ["DIRECTORY_USER", "DIRECTORY_PASSWORD"],
    secret_keys: ["username", "password"],
    used_by: { ldap: true },
  }),
  credential("git-token", "Reads the repositories", {
    backend: "file",
    secret_file: "/run/secrets/git.json",
  }),
  credential("old-token", "Nothing names it any more", {
    env_vars: ["OLD_TOKEN"],
    users: 0,
  }),
  credential("reports", "Sends the reports", {
    env_vars: ["REPORTS_TOKEN"],
    resolves: false,
    error: "REPORTS_TOKEN is not set",
  }),
  credential("vault", "Where the secrets of production are", {
    type: "vault",
    backend: "vault",
    env_vars: ["VAULT_TOKEN"],
    vault_connection: {
      address: "https://vault.example.net",
      mount: "secret",
      auth: "token",
      token_env: "VAULT_TOKEN",
      timeout_seconds: 10,
      cache_ttl_seconds: 60,
    },
  }),
];

export const settings: Settings = {
  uptime_seconds: 3 * 24 * HOUR + 4 * HOUR,
  ldap: {
    url: "ldaps://directory.example.net",
    starttls: false,
    ca_file: null,
    bind_credential: "directory",
    search_base: "dc=example,dc=net",
    access: [
      {
        name: "operators",
        role: "admin",
        groups: ["ops"],
        users: [],
        scope: [],
      },
      {
        name: "readers",
        role: "restricted",
        groups: ["support", "sales", "finance", "legal"],
        users: ["ana"],
        scope: ["disk-usage"],
      },
    ],
  },
  api_keys: [
    { name: "automation", role: "admin", scope: [] },
    { name: "dashboard", role: "restricted", scope: ["disk-usage"] },
  ],
};

const ROUTES: [string, string, number][] = [
  ["GET", "/api/v1/jobs", 12],
  ["GET", "/api/v1/jobs/{id}", 5],
  ["POST", "/api/v1/jobs/{id}/run", 1],
];

// The Prometheus text of a service up for `minutes`: counters grow with the
// time that passes, as a busy one's do.
export function metrics(minutes: number): string {
  const lines = [
    `process_resident_memory_bytes ${48_000_000 + Math.round(Math.sin(minutes) * 2_000_000)}`,
    `process_cpu_seconds_total ${(minutes * 1.5).toFixed(3)}`,
  ];
  for (const [method, path, perMinute] of ROUTES) {
    const n = 100 + Math.floor(minutes * perMinute);
    const labels = `method="${method}",path="${path}"`;
    lines.push(
      `demo_http_requests_total{${labels},status="200"} ${n}`,
      `demo_http_request_duration_seconds_bucket{${labels},le="0.005"} ${Math.floor(n * 0.5)}`,
      `demo_http_request_duration_seconds_bucket{${labels},le="0.05"} ${n}`,
      `demo_http_request_duration_seconds_bucket{${labels},le="+Inf"} ${n}`,
      `demo_http_request_duration_seconds_sum{${labels}} ${(n * 0.012).toFixed(3)}`,
      `demo_http_request_duration_seconds_count{${labels}} ${n}`,
    );
  }
  return `${lines.join("\n")}\n`;
}
