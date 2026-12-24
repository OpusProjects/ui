import { useParams } from "react-router";
import {
  CodeView,
  CopyButton,
  DetailTitle,
  DiffView,
  FormatSwitch,
  Notice,
  PageHeader,
  Panel,
  SkeletonSummary,
  serialize,
  useFormat,
} from "@opusprojects/ui";
import { HealthPill, RunHistory } from "@opusprojects/console";
import { useJob } from "../api";
import { ICONS } from "../icons";
import { RunJob, jobState } from "./JobsPage";

export function JobPage() {
  const { id = "" } = useParams();
  const job = useJob(id);
  const [format, setFormat] = useFormat();
  return (
    <>
      <PageHeader
        icon={ICONS.jobs}
        title={
          <DetailTitle section="Jobs" to="/jobs">
            {id}
          </DetailTitle>
        }
        description={job.data?.description}
        actions={job.data && <RunJob id={id} />}
      />
      {job.isPending && <SkeletonSummary />}
      {job.isError && (
        <Notice title="Could not load the job">{job.error.message}</Notice>
      )}
      {job.data && (
        <>
          <Panel
            title="Settings"
            aside={
              <>
                <FormatSwitch value={format} onChange={setFormat} />
                <CopyButton text={serialize(job.data.settings, format)} />
              </>
            }
          >
            <CodeView
              value={job.data.settings}
              format={format}
              label="Settings"
            />
          </Panel>
          <Panel title="Last change">
            <DiffView
              before={job.data.previous}
              after={job.data.current}
              label="Last change of the settings"
            />
          </Panel>
          <Panel
            title="History"
            aside={<HealthPill state={jobState(job.data)} />}
          >
            <RunHistory
              runs={job.data.history}
              kind="sync"
              at={job.dataUpdatedAt}
            />
          </Panel>
        </>
      )}
    </>
  );
}
