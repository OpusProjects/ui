import "@opusprojects/ui/style.css";
import "@opusprojects/console/style.css";
import { SiteSearch } from "@opusprojects/ui";
import { startApp } from "@opusprojects/console";
import { Route } from "react-router";
import { load, useMe, useVersion } from "./api";
import { ICONS } from "./icons";
import { ComponentsPage } from "./pages/ComponentsPage";
import { ConfigPage } from "./pages/ConfigPage";
import { CredentialsPage, CredentialPage } from "./pages/CredentialsPage";
import { JobPage } from "./pages/JobPage";
import { JobsPage } from "./pages/JobsPage";
import { MetricsPage } from "./pages/MetricsPage";
import { OverviewPage } from "./pages/OverviewPage";
import { ProjectPage, ProjectsPage } from "./pages/ProjectsPage";

startApp({
  product: "Demo",
  sections: [
    {
      path: "/",
      label: "Overview",
      icon: ICONS.overview,
      page: <OverviewPage />,
    },
    { path: "/jobs", label: "Jobs", icon: ICONS.jobs, page: <JobsPage /> },
    {
      path: "/projects",
      label: "Projects",
      icon: ICONS.projects,
      page: <ProjectsPage />,
    },
    {
      path: "/credentials",
      label: "Credentials",
      icon: ICONS.credentials,
      page: <CredentialsPage />,
      admin: true,
    },
    {
      path: "/metrics",
      label: "Metrics",
      icon: ICONS.metrics,
      page: <MetricsPage />,
    },
    {
      path: "/config",
      label: "Configuration",
      icon: ICONS.config,
      page: <ConfigPage />,
      admin: true,
    },
    {
      path: "/components",
      label: "Components",
      icon: ICONS.components,
      page: <ComponentsPage />,
    },
  ],
  routes: (
    <>
      <Route path="/jobs/:id" element={<JobPage />} />
      <Route path="/projects/:id" element={<ProjectPage />} />
      <Route path="/credentials/:id" element={<CredentialPage />} />
    </>
  ),
  search: (
    <SiteSearch
      sections={[
        { key: "jobs", label: "Job", load: load.jobs },
        { key: "projects", label: "Project", load: load.projects },
        { key: "credentials", label: "Credential", load: load.credentials },
      ]}
    />
  ),
  useVersion,
  useMe,
});
