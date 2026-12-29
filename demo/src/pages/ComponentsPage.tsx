import { useState } from "react";
import { Activity, ChartBar, CircleCheck, Hand, List } from "lucide-react";
import {
  Badge,
  BarList,
  Button,
  ChipList,
  CopyField,
  EmptyState,
  KpiRow,
  LineChart,
  LinesView,
  ListName,
  ListSoft,
  ListTable,
  ListTag,
  Modal,
  Notice,
  PageHeader,
  Panel,
  SearchField,
  SegmentedSwitch,
  StatTile,
  Tree,
  ValueList,
  formatBytes,
  formatCount,
  useConfirm,
  type ListColumn,
} from "@opusprojects/ui";
import { shortenSession } from "../api";
import { ICONS } from "../icons";

interface Volume {
  name: string;
  used: number;
  kind: string | null;
  // In milliseconds, as Date takes it.
  added: number;
}

const VOLUMES: Volume[] = Array.from({ length: 1023 }, (_, i) => ({
  name: `volume-${String(i + 1).padStart(4, "0")}`,
  used: ((i * 37) % 100) * 1_000_000_000,
  kind: ["Disk", "Tape", "Cloud", null][i % 4],
  added: Date.UTC(2026, 0, 1 + ((i * 11) % 300)),
}));

const COLUMNS: ListColumn<Volume>[] = [
  {
    key: "name",
    label: "Volume",
    role: "name",
    title: (v) => v.name,
    sort: (v) => v.name,
    filter: "text",
    render: (v) => (
      <ListName
        name={v.name}
        tag={
          v.used === 0 ? (
            <ListTag label="empty" hint="Nothing is stored in it" />
          ) : undefined
        }
      />
    ),
  },
  {
    key: "kind",
    label: "Kind",
    sort: (v) => v.kind,
    filter: "choice",
    render: (v) => v.kind ?? <ListSoft>None</ListSoft>,
  },
  {
    key: "added",
    label: "Added",
    sort: (v) => v.added,
    time: true,
    render: (v) => new Date(v.added).toISOString().slice(0, 10),
  },
  {
    key: "used",
    label: "Used",
    numeric: true,
    sort: (v) => v.used,
    render: (v) =>
      v.used === 0 ? <ListSoft>None</ListSoft> : formatBytes(v.used),
  },
];

const HOUR = Array.from({ length: 13 }, (_, i) => ({
  at: Date.UTC(2026, 0, 1, 9, i * 5),
  value: i === 6 ? null : 20 + ((i * 7) % 12),
}));

type View = "chart" | "names";
type Shown = "waiting" | "running" | "done";

// The pieces no page of the demo needs on its own, each in a panel.
export function ComponentsPage() {
  const ask = useConfirm();
  const [answer, setAnswer] = useState("Not asked yet");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("chart");
  const [shown, setShown] = useState<Shown>("waiting");
  const [search, setSearch] = useState("");
  return (
    <>
      <PageHeader
        icon={ICONS.components}
        title="Components"
        description="The pieces the other pages do not show."
        actions={
          <Button variant="primary" onClick={() => setOpen(true)}>
            Open a dialog
          </Button>
        }
      />
      {open && (
        <Modal
          title="A dialog"
          onClose={() => setOpen(false)}
          footer={<Button onClick={() => setOpen(false)}>Done</Button>}
        >
          <p>Escape, or a click outside, closes it.</p>
          <ListTable
            columns={COLUMNS}
            rows={VOLUMES.slice(0, 3)}
            rowKey={(v) => v.name}
            empty="No volumes."
            noun="volumes"
            name="few"
          />
        </Modal>
      )}
      <KpiRow>
        <StatTile
          label="Volumes"
          value={formatCount(VOLUMES.length)}
          hint="Every volume, the empty ones too."
        />
        <StatTile label="Failed" value="3" tone="failing" trend={[1, 2, 3]} />
      </KpiRow>
      <Panel title="Words">
        <p>
          <Badge tone="accent">Admin</Badge> <Badge>Restricted</Badge>{" "}
          <Badge tone="danger">Removed</Badge>
        </p>
        <ChipList items={["web", "db", "cache", "mail", "backup"]} limit={3} />
        <ValueList values={["one.example.net", "two.example.net"]} mono />
        <ValueList values={["Reception", "Loading bay", "Office", "Yard"]} />
      </Panel>
      <Panel title="Address">
        <CopyField
          label="Address"
          value="https://warehouse.example.net/api/events"
        />
      </Panel>
      <Panel title="URL">
        <CopyField label="URL" value="https://warehouse.example.net/docs" />
      </Panel>
      <Panel title="Asking first">
        <Button
          onClick={async () =>
            setAnswer(
              (await ask({
                title: "Remove it?",
                message: "It cannot be brought back.",
                confirmLabel: "Remove",
              }))
                ? "Removed"
                : "Kept",
            )
          }
        >
          Remove
        </Button>
        <p data-testid="answer">{answer}</p>
      </Panel>
      <Panel title="Session">
        <Button onClick={() => void shortenSession()}>
          End it in a minute
        </Button>
      </Panel>
      <Panel title="Tree">
        <Tree
          label="What feeds what"
          root={{
            key: "root",
            node: <b>office</b>,
            children: [
              { key: "a", node: <span>warehouse</span>, link: "ok" },
              { key: "b", node: <span>shop</span>, link: "failing" },
            ],
          }}
        />
      </Panel>
      <Panel
        title="Machines"
        aside={
          <SegmentedSwitch<View>
            label="View"
            options={[
              { value: "chart", label: "Chart", icon: <ChartBar /> },
              { value: "names", label: "Names", icon: <List /> },
            ]}
            value={view}
            onChange={setView}
          />
        }
      >
        {view === "chart" ? (
          <BarList
            label="Machines by site"
            bars={[
              { key: "north", label: "North", value: 42 },
              { key: "south", label: "South", value: 17 },
            ]}
            format={formatCount}
          />
        ) : (
          <LinesView label="Sites" lines={["North", "South"]} />
        )}
      </Panel>
      <Panel title="Requests">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-start",
            gap: 12,
          }}
        >
          <SegmentedSwitch<Shown>
            label="Which requests"
            size="regular"
            options={[
              { value: "waiting", label: "Waiting", icon: <Hand />, count: 3 },
              {
                value: "running",
                label: "Running",
                icon: <Activity />,
                count: 0,
              },
              {
                value: "done",
                label: "Done",
                icon: <CircleCheck />,
                count: "200+",
              },
            ]}
            value={shown}
            onChange={setShown}
          />
          <SearchField
            value={search}
            onChange={setSearch}
            label="Search requests"
            placeholder="Search by name"
          />
        </div>
      </Panel>
      <Panel title="Temperature">
        <LineChart
          label="Temperature"
          points={HOUR}
          format={(v) => `${v} °C`}
          gapLabel="Not measured"
        />
      </Panel>
      <Panel title="Volumes">
        <ListTable
          columns={COLUMNS}
          rows={VOLUMES}
          rowKey={(v) => v.name}
          empty="No volumes."
          noun="volumes"
        />
      </Panel>
      <Notice title="Something broke">This is how a failure reads.</Notice>
      <EmptyState title="Nothing here">
        This is how an empty list reads.
      </EmptyState>
    </>
  );
}
