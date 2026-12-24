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

export function OverviewPage() {
  const jobs = useJobs();
  const projects = useProjects();
  const credentials = useCredentials();
  const settings = useSettings();
  const requests = useRequestsPerMinute("demo");

  const issues: Issue[] = [];
  for (const job of jobs.data ?? []) {
    const state = jobState(job);
    if (state === "failing" || state === "stale")
      issues.push({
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
