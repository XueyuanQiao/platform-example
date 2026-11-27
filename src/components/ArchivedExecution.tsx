import { useContext, useMemo } from "react";
import { Alert, Button, Descriptions, Input, Table, Tabs, Tag } from "antd";
import {
  ArrowRightOutlined,
  ExportOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import type { ArtifactContent } from "../types";
import { useViewState } from "../navigation";
import { MaterialTitlesContext } from "../materialTitles";

type Counts = {
  passed?: number;
  failed?: number;
  errors?: number;
  skipped?: number;
  not_run?: number;
  notExecuted?: number;
  total?: number;
};
type Phase = { phase: string; outcome: string; duration_seconds?: number };
type Case = {
  nodeid: string;
  instance_id: string;
  outcome: string;
  phases: Phase[];
};
type Round = {
  name: string;
  mode: string;
  fault: string;
  exit_code: number;
  execution: Counts;
  duration_seconds?: number;
  readback: {
    created_ids: number[];
    residual_ids: number[];
    baseline_missing_ids?: number[];
    baseline_changed_ids?: number[];
  };
};
type Observation = {
  caseId: string;
  observations: { path: string; http: number; ret: number }[];
  readback: { residual_keys: string[]; source_session_unchanged: boolean };
};
type Receipt = {
  code_version?: string;
  commit?: string;
  started_at?: string;
  recorded_at?: string;
  finished_at?: string;
  environment?: string | null;
  exit_code?: number;
  run_id?: string;
  execution?: Counts;
  collection?: { selected?: number; complete?: boolean };
  cases?: Case[];
  rounds?: Round[];
  baseline_count?: number;
  work_item?: string;
  cache_keys_created?: number;
  cache_residual_keys?: number;
  pipeline_duration_seconds?: number;
  scope?: { revision: number };
  business_observations?: Observation[];
  run?: {
    id: string;
    commit: string;
    environment: string;
    status: string;
    summary: Counts;
    gate: { status: string; reason: string };
    caseResults: { caseId: string; status: string }[];
  };
};
const stateNames: Record<string, string> = {
  passed: "通过",
  failed: "失败",
  skipped: "跳过",
  error: "异常",
  succeeded: "执行成功",
};
function State({ value }: { value?: string }) {
  return (
    <Tag
      color={
        value === "passed" || value === "succeeded"
          ? "success"
          : value === "failed" || value === "error"
            ? "error"
            : "default"
      }
    >
      {value ? (stateNames[value] ?? value) : "未记录"}
    </Tag>
  );
}
function time(value?: string) {
  if (!value) return "未记录";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(parsed) + "（北京时间）";
}
function present(value: unknown) {
  return value === undefined || value === null ? "未记录" : String(value);
}

export default function ArchivedExecution({
  record,
  onOpen,
}: {
  record: ArtifactContent;
  onOpen: (id: string) => void;
}) {
  const relatedNames = useContext(MaterialTitlesContext);
  const [query, setQuery] = useViewState(`execution:${record.id}:query`, "");
  const [tab, setTab] = useViewState(`execution:${record.id}:tab`, "overview");
  const [page, setPage] = useViewState(`execution:${record.id}:page`, 1);
  const [expandedRows, setExpandedRows] = useViewState<string[]>(
    `execution:${record.id}:expanded`,
    [],
  );
  const receipt = useMemo(() => {
    try {
      return JSON.parse(record.content ?? "") as Receipt;
    } catch {
      return undefined;
    }
  }, [record.content]);
  if (!receipt)
    return <pre className="raw-json native-raw">{record.content}</pre>;
  const kind = record.executionView;
  const counts = kind === "pipeline" ? receipt.run?.summary : receipt.execution;
  const rounds = receipt.rounds ?? [];
  const normal = rounds.filter((r) => !r.fault);
  const faults = rounds.filter((r) => r.fault);
  const knownRoundCount = (field: "passed" | "failed") =>
    normal.every((r) => r.execution[field] !== undefined)
      ? normal.reduce((n, r) => n + r.execution[field]!, 0)
      : undefined;
  const stats =
    kind === "sandbox"
      ? [
          ["正常执行通过", knownRoundCount("passed")],
          ["正常执行失败", knownRoundCount("failed")],
          ["受控故障轮次", faults.length],
          [
            "累计创建资源",
            rounds.reduce((n, r) => n + r.readback.created_ids.length, 0),
          ],
          [
            "回读残留",
            rounds.reduce((n, r) => n + r.readback.residual_ids.length, 0),
          ],
        ]
      : [
          ["通过", counts?.passed],
          ["失败", counts?.failed],
          ...(kind === "pipeline" ? [["异常", counts?.errors]] : []),
          ["跳过", counts?.skipped],
          ["未执行", counts?.not_run ?? counts?.notExecuted],
        ];
  const cases = (receipt.cases ?? []).filter((c) =>
    (c.nodeid + c.outcome + (stateNames[c.outcome] ?? ""))
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const code = receipt.run?.commit ?? receipt.code_version ?? receipt.commit;
  const overview = (
    <>
      <Descriptions
        bordered
        column={1}
        size="small"
        items={[
          {
            key: "code",
            label: "固定执行版本",
            children: <code>{present(code)}</code>,
          },
          {
            key: "time",
            label: kind === "pipeline" ? "记录时间" : "执行开始",
            children: time(receipt.recorded_at ?? receipt.started_at),
          },
          {
            key: "env",
            label: "运行环境",
            children:
              receipt.run?.environment ??
              receipt.environment ??
              "原始回执未记录",
          },
          ...(kind === "suite"
            ? [
                {
                  key: "exit",
                  label: "进程退出码",
                  children: present(receipt.exit_code),
                },
                {
                  key: "selected",
                  label: "实际收集用例",
                  children: `${present(receipt.collection?.selected)} 条；收集${receipt.collection?.complete === true ? "完整" : receipt.collection?.complete === false ? "不完整" : "状态未记录"}`,
                },
              ]
            : []),
          ...(kind === "pipeline"
            ? [
                {
                  key: "work",
                  label: "工作项 / 版本",
                  children: `${present(receipt.work_item)} / ${receipt.scope?.revision === undefined ? "版本未记录" : `r${receipt.scope.revision}`}`,
                },
                {
                  key: "duration",
                  label: "流水线构建耗时",
                  children:
                    receipt.pipeline_duration_seconds === undefined
                      ? "未记录"
                      : `${receipt.pipeline_duration_seconds} 秒`,
                },
                {
                  key: "cache",
                  label: "专用缓存回读",
                  children: `创建 ${present(receipt.cache_keys_created)} 个，残留 ${present(receipt.cache_residual_keys)} 个`,
                },
              ]
            : []),
          ...(kind === "sandbox"
            ? [
                {
                  key: "scope",
                  label: "正常与故障范围",
                  children: `${normal.length} 轮正常执行，${faults.length} 轮受控故障；正常通过数分别统计`,
                },
                {
                  key: "baseline",
                  label: "基线记录数",
                  children: `${present(receipt.baseline_count)} 条；逐轮回读见执行明细`,
                },
                {
                  key: "finished",
                  label: "执行结束",
                  children: time(receipt.finished_at),
                },
              ]
            : []),
        ]}
      />
      {kind === "pipeline" && (
        <Alert
          type={receipt.run?.gate?.status === "passed" ? "success" : "warning"}
          showIcon
          title={`门禁判定：${receipt.run?.gate?.status ?? "未记录"}`}
          description={
            receipt.run?.gate?.reason ??
            "原回执未记录门禁判定；执行通过不作为自动放行依据。"
          }
        />
      )}
      <div className="archived-execution-related">
        <h3>关联归档</h3>
        {record.relatedArtifactIds?.map((id) => (
          <Button key={id} onClick={() => onOpen(id)}>
            {relatedNames[id] ?? id} <ArrowRightOutlined />
          </Button>
        ))}
      </div>
    </>
  );
  const details =
    kind === "suite" ? (
      <>
        <Input
          aria-label="搜索回归用例"
          placeholder="搜索用例路径、名称或原始状态"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
          prefix={<SearchOutlined />}
          allowClear
        />
        <Table<Case>
          size="small"
          rowKey="instance_id"
          dataSource={cases}
          pagination={{
            current: page,
            onChange: setPage,
            pageSize: 12,
            showSizeChanger: false,
            showTotal: (total) => `${total} 条归档结果`,
          }}
          scroll={{ x: 540 }}
          columns={[
            {
              title: "用例",
              dataIndex: "nodeid",
              render: (v: string) => (
                <span className="execution-case-name">{v}</span>
              ),
            },
            {
              title: "实际结果",
              width: 90,
              render: (_, r) => <State value={r.outcome} />,
            },
          ]}
          expandable={{
            expandedRowKeys: expandedRows,
            onExpandedRowsChange: (keys) => setExpandedRows(keys.map(String)),
            expandedRowRender: (row) => (
              <Table<Phase>
                size="small"
                rowKey="phase"
                pagination={false}
                dataSource={row.phases}
                columns={[
                  { title: "阶段", dataIndex: "phase" },
                  {
                    title: "结果",
                    render: (_, r) => <State value={r.outcome} />,
                  },
                  {
                    title: "阶段耗时（秒）",
                    render: (_, r) => present(r.duration_seconds),
                  },
                ]}
              />
            ),
          }}
        />
      </>
    ) : kind === "pipeline" ? (
      <Table
        size="small"
        rowKey="caseId"
        dataSource={receipt.run?.caseResults}
        pagination={false}
        scroll={{ x: 550 }}
        columns={[
          { title: "节点", dataIndex: "caseId", width: 110 },
          {
            title: "执行结果",
            render: (_, r) => <State value={r.status} />,
            width: 100,
          },
          {
            title: "实际观测与回读",
            render: (_, r) => {
              const proof = receipt.business_observations?.find(
                (o) => o.caseId === r.caseId,
              );
              return proof ? (
                <div className="execution-observations">
                  {proof.observations.map((o, i) => (
                    <p key={i}>
                      <code>{o.path}</code> · HTTP {o.http} · ret={o.ret}
                    </p>
                  ))}
                  <p>
                    缓存残留 {proof.readback.residual_keys.length}；原会话{" "}
                    {proof.readback.source_session_unchanged
                      ? "未变"
                      : "发生变化"}
                  </p>
                </div>
              ) : (
                "原回执未提供逐条观测"
              );
            },
          },
        ]}
      />
    ) : (
      <Table<Round>
        size="small"
        rowKey="name"
        dataSource={rounds}
        pagination={false}
        scroll={{ x: 680 }}
        columns={[
          { title: "运行轮次", dataIndex: "name" },
          {
            title: "范围",
            render: (_, r) =>
              r.fault ? (
                <Tag color="warning">受控故障 · {r.fault}</Tag>
              ) : r.mode === "baseline" ? (
                "隔离关闭"
              ) : (
                "隔离开启"
              ),
          },
          {
            title: "通过 / 失败 / 未执行",
            render: (_, r) =>
              `${present(r.execution.passed)} / ${present(r.execution.failed)} / ${present(r.execution.not_run)}`,
          },
          {
            title: "创建 / 残留",
            render: (_, r) =>
              `${r.readback.created_ids.length} / ${r.readback.residual_ids.length}`,
          },
          {
            title: "基线缺失 / 变化",
            render: (_, r) =>
              `${r.readback.baseline_missing_ids?.length ?? "未记录"} / ${r.readback.baseline_changed_ids?.length ?? "未记录"}`,
          },
          { title: "退出码", dataIndex: "exit_code" },
        ]}
      />
    );
  return (
    <section className="archived-execution">
      <header>
        <div>
          <Tag>站内执行归档</Tag>
          <h3>{record.executionTitle}</h3>
        </div>
        <span>固定快照 · {record.snapshotDate}</span>
      </header>
      <div className="archived-execution-stats">
        {stats.map(([label, value]) => (
          <div key={String(label)}>
            <span>{label}</span>
            <strong>{present(value)}</strong>
          </div>
        ))}
      </div>
      <Tabs
        activeKey={tab}
        onChange={setTab}
        items={[
          { key: "overview", label: "构建概览", children: overview },
          {
            key: "details",
            label:
              kind === "sandbox" ? `${rounds.length} 轮执行明细` : "逐条执行明细",
            children: details,
          },
          {
            key: "raw",
            label: "完整原始 JSON",
            children: (
              <pre className="raw-json native-raw">{record.content}</pre>
            ),
          },
        ]}
      />
      <details className="execution-original-system">
        <summary>外部关联链接（可选）</summary>
        <p>
          本页展示已归档的执行记录快照。需要核对控制台输出或在线任务配置时，可另开对应外部链接。
        </p>
        {record.externalLinks?.map((link) => (
          <a
            key={link.url}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            {link.label} <ExportOutlined />
          </a>
        ))}
      </details>
    </section>
  );
}
