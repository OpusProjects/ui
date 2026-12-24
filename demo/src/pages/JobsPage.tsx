import { Link } from "react-router";
import { LiveAge, RunButton, Schedule, formatEvery } from "@opusprojects/ui";
import {
  Fact,
  FreshnessMeter,
  ListPage,
  ResourceCard,
  RunAllButton,
  cachedHealth,
} from "@opusprojects/console";
import { runJob, useJobs, type Job } from "../api";
import { ICONS } from "../icons";

export const jobState = (job: Job) =>
  cachedHealth(job.cached, job.is_fresh, job.sync_health);

export const RunJob = ({ id }: { id: string }) => (
  <RunButton
    label="Run"
    busyLabel="Running…"
    invalidate={[["jobs"]]}
    run={async () =>
      (await runJob(id)).success
        ? { ok: true, message: "Done" }
        : { ok: false, message: "The run failed" }
    }
  />
);

export function JobsPage() {
  const jobs = useJobs();
  return (
    <ListPage
      query={jobs}
      header={{
        icon: ICONS.jobs,
        title: "Jobs",
        description: "Work that runs on its own and keeps what it brought.",
      }}
      noun={["job", "jobs"]}
      state={jobState}
      search={(job) => `${job.id} ${job.description}`}
      name={(job) => job.title}
      placeholder="Name or description"
      actions={(filter, items) => (
        <RunAllButton
          ids={filter.visible.map((job) => job.id)}
          filtered={filter.visible.length !== items.length}
          words={{
            verb: "Run",
            busy: "Running…",
            done: "run",
            noun: ["job", "jobs"],
          }}
          confirm={(count) => ({
            title: `Run ${count} jobs?`,
            message: "Each one starts now, whatever its schedule says.",
            confirmLabel: "Run",
          })}
          invalidate={[["jobs"]]}
          run={async (id) => (await runJob(id)).success}
        />
      )}
      empty="A real app says here where to declare one."
      card={(job) => (
        <ResourceCard
          key={job.id}
          title={job.title}
          description={job.description}
          state={jobState(job)}
          error={job.sync_health.last_error}
          titleLink={(title, className) => (
            <Link to={`/jobs/${job.id}`} className={className}>
              {title}
            </Link>
          )}
          footer={<RunJob id={job.id} />}
        >
          <Fact label="Runs">
            {job.schedule ? (
              <Schedule cron={job.schedule} />
            ) : (
              formatEvery(job.sync_interval_seconds)
            )}
          </Fact>
          <Fact label="Last run">
            <LiveAge
              seconds={job.sync_health.last_attempt_age_seconds}
              at={jobs.dataUpdatedAt}
            />
          </Fact>
          {job.age_seconds != null && (
            <Fact label="Freshness">
              <FreshnessMeter
                ageSeconds={job.age_seconds}
                ttlSeconds={job.ttl_seconds}
                state={jobState(job)}
                at={jobs.dataUpdatedAt}
              />
            </Fact>
          )}
        </ResourceCard>
      )}
    />
  );
}
