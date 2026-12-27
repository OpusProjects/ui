import type { ReactNode } from "react";
import { Link } from "react-router";
import { PageHeader } from "@opusprojects/ui";
import {
  AreaCard,
  AreaCardSkeleton,
  AreaGrid,
  CREDENTIAL_LABELS,
  Fact,
  InstancePanel,
  LiveSpan,
  NeedsAttention,
  OverviewColumns,
  PROJECT_LABELS,
  RequestsPanel,
  countStates,
  credentialState,
  perMinuteText,
  projectState,
  useRequestsPerMinute,
  type Issue,
} from "@opusprojects/console";
import { useCredentials, useJobs, useProjects, useSettings } from "../api";
import { ICONS } from "../icons";
import { jobState } from "./JobsPage";

const link = (to: string, content: ReactNode, className: string) => (
  <Link to={to} className={className}>
    {content}
  </Link>
);

// How many jobs are named before the rest is left to their own page.
const JOBS_NAMED = 5;

export function OverviewPage() {
  const jobs = useJobs();
  const projects = useProjects();
  const credentials = useCredentials();
  const settings = useSettings();
  const requests = useRequestsPerMinute("demo");

  const jobIssues: Issue[] = [];
  for (const job of jobs.data ?? []) {
    const state = jobState(job);
    if (state === "failing" || state === "stale")
      jobIssues.push({
        key: `job-${job.id}`,
        severity: state === "failing" ? 0 : 1,
        text: (
          <>
            Job <b>{job.id}</b> is {state}
          </>
        ),
        to: `/jobs/${job.id}`,
      });
  }
  // The worst jobs first, so what is left out is never worse than what is
  // named. The Jobs page lists them all, in the same order.
  const issues = jobIssues
    .sort((a, b) => a.severity - b.severity)
    .slice(0, JOBS_NAMED);
  const jobsLeftOut = jobIssues.length - issues.length;
  for (const project of projects.data ?? [])
    if (projectState(project) === "failing")
      issues.push({
        key: `project-${project.id}`,
        severity: 0,
        text: (
          <>
            Project <b>{project.id}</b> cannot be pulled
          </>
        ),
        to: `/projects/${project.id}`,
      });

  return (
    <>
      <PageHeader
        icon={ICONS.overview}
        title="Overview"
        description="What an app built from the two packages looks like. Everything here is invented."
      />
      <AreaGrid loading={!jobs.data || !projects.data || !credentials.data}>
        {jobs.data ? (
          <AreaCard
            to="/jobs"
            link={link}
            icon={ICONS.jobs}
            title="Jobs"
            counts={countStates(jobs.data, jobState)}
            labels={{}}
          />
        ) : (
          <AreaCardSkeleton />
        )}
        {projects.data ? (
          <AreaCard
            to="/projects"
            link={link}
            icon={ICONS.projects}
            title="Projects"
            counts={countStates(projects.data, projectState)}
            labels={PROJECT_LABELS}
          />
        ) : (
          <AreaCardSkeleton />
        )}
        {credentials.data ? (
          <AreaCard
            to="/credentials"
            link={link}
            icon={ICONS.credentials}
            title="Credentials"
            counts={countStates(credentials.data, (c) =>
              credentialState(c, c.users),
            )}
            labels={CREDENTIAL_LABELS}
          />
        ) : (
          <AreaCardSkeleton />
        )}
      </AreaGrid>
      <OverviewColumns>
        <NeedsAttention
          hint="What needs a person, worst first."
          issues={issues}
          link={link}
          failed={jobs.error?.message}
          loading={jobs.isPending || projects.isPending}
          total={issues.length + jobsLeftOut}
          more={
            jobIssues.length > JOBS_NAMED
              ? {
                  to: "/jobs",
                  text: `See all ${jobIssues.length} jobs that need attention`,
                }
              : undefined
          }
        />
        <InstancePanel>
          <Fact label="Requests">{perMinuteText(requests)}</Fact>
          {settings.data && (
            <Fact label="Running for">
              <LiveSpan
                seconds={settings.data.uptime_seconds}
                at={settings.dataUpdatedAt}
              />
            </Fact>
          )}
        </InstancePanel>
      </OverviewColumns>
      <RequestsPanel prefix="demo" />
    </>
  );
}
