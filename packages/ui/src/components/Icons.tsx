import {
  ChartLine,
  Database,
  FolderGit2,
  KeyRound,
  LayoutDashboard,
  Plug,
  SlidersHorizontal,
  Webhook,
} from "lucide-react";

// The icon of each section that more than one app has, once: the menu and the
// page titles show the same one, so a page is recognisable as the menu item
// it came from, in any app. An app adds its own sections' icons to these.
export const SECTION_ICONS = {
  overview: <LayoutDashboard />,
  sources: <Database />,
  connectors: <Plug />,
  projects: <FolderGit2 />,
  credentials: <KeyRound />,
  webhooks: <Webhook />,
  metrics: <ChartLine />,
  config: <SlidersHorizontal />,
};
