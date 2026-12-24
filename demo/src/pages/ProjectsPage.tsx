import { useParams } from "react-router";
import {
  DetailTitle,
  Notice,
  PageHeader,
  SkeletonSummary,
} from "@opusprojects/ui";
import {
  OpenRepository,
  ProjectOverview,
  ProjectsPage as Page,
} from "@opusprojects/console";
import { pullProject, useProject, useProjects } from "../api";
import { ICONS } from "../icons";

export function ProjectsPage() {
  return (
    <Page
      query={useProjects()}
      view={(project) => project}
      pull={pullProject}
      icon={ICONS.projects}
      description="Git repositories the jobs come from."
      placeholder="Name or address"
      empty="A real app says here where to declare one."
    />
  );
}

export function ProjectPage() {
  const { id = "" } = useParams();
  const project = useProject(id);
  return (
    <>
      <PageHeader
        icon={ICONS.projects}
        title={
          <DetailTitle section="Projects" to="/projects">
            {id}
          </DetailTitle>
        }
        description={project.data?.description}
        actions={
          project.data && <OpenRepository gitUrl={project.data.git_url} />
        }
      />
      {project.isPending && <SkeletonSummary />}
      {project.isError && (
        <Notice title="Could not load the project">
          {project.error.message}
        </Notice>
      )}
      {project.data && (
        <ProjectOverview
          project={project.data}
          credential={project.data.credential}
          hints={{
            lastSuccess: "When a pull last worked.",
            pullInterval: "How often it is pulled.",
          }}
          at={project.dataUpdatedAt}
        />
      )}
    </>
  );
}
