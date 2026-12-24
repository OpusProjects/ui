import { Panel } from "@opusprojects/ui";
import {
  MetricsPage as Page,
  ProcessPanels,
  RouteTable,
  TrafficPanels,
} from "@opusprojects/console";
import { ICONS } from "../icons";

export function MetricsPage() {
  return (
    <Page
      icon={ICONS.metrics}
      description="The last 30 minutes, since you opened the app."
    >
      {(scrapes) => (
        <>
          <ProcessPanels scrapes={scrapes} />
          <TrafficPanels scrapes={scrapes} prefix="demo" />
          <Panel title="Routes" description="The busiest first.">
            <RouteTable samples={scrapes.at(-1)!.samples} prefix="demo" />
          </Panel>
        </>
      )}
    </Page>
  );
}
