import { useMemo } from "react";
import {
  Button,
  Drawer,
  Empty,
  Input,
  Segmented,
  Select,
  Table,
  Tag,
} from "antd";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import type { ArtifactContent, CaseEvidence, ReportCase } from "../types";
import RichDocument, { Definition } from "./RichDocument";
import { useViewState } from "../navigation";

export default function ReportExplorer({
  record,
  onOpen,
  onReference,
}: {
  record: ArtifactContent;
  onOpen: (id: string) => void;
  onReference: (url: string) => void;
}) {
  const [tab, setTab] = useViewState(`report:${record.id}:tab`, "summary");
  const [query, setQuery] = useViewState(`report:${record.id}:query`, "");
  const [status, setStatus] = useViewState(`report:${record.id}:status`, "all");
  const [page, setPage] = useViewState(`report:${record.id}:page`, 1);
  const [selected, setSelected] = useViewState<ReportCase | undefined>(
    `report:${record.id}:selected`,
    undefined,
  );
  const cases = record.report?.cases ?? [];
  const counts = useMemo(
    () =>
      cases.reduce<Record<string, number>>(
        (out, c) => ({ ...out, [c.status]: (out[c.status] ?? 0) + 1 }),
        {},
      ),
    [cases],
  );
  const filtered = cases.filter(
    (c) =>
      (status === "all" || c.status === status) &&
      (c.id + c.title + (c.module ?? "") + (c.result ?? c.reason ?? ""))
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const summary = record.content ?? "";
  const evidence = (items: CaseEvidence[]) => (
    <div className="case-evidence-list">
      {items.map((a, i) => (
        <Button
          type="link"
          key={a.name + i}
          title={a.originalName}
          onClick={() => (a.id ? onOpen(a.id) : onReference(a.name))}
        >
          {a.name} <ArrowRightOutlined />
        </Button>
      ))}
    </div>
  );
  return (
    <div className="report-explorer">
      <div className="report-metrics">
        <div>
          <strong>{cases.length}</strong>
          <span>全部用例</span>
        </div>
        {Object.entries(counts).map(([label, count]) => (
          <button
            key={label}
            onClick={() => {
              setStatus(label);
              setPage(1);
              setTab("cases");
            }}
          >
            <strong>{count}</strong>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <Segmented
        className="report-tabs"
        value={tab}
        onChange={setTab}
        options={[
          { label: "报告结论", value: "summary" },
          { label: `逐条结果 · ${cases.length}`, value: "cases" },
          {
            label: `附件证据 · ${record.attachments?.length ?? 0}`,
            value: "evidence",
          },
          { label: "完整原文", value: "full" },
        ]}
      />
      {tab === "summary" && (
        <RichDocument
          content={summary}
          onOpen={onOpen}
          onReference={onReference}
        />
      )}
      {tab === "full" && (
        <RichDocument
          content={record.content ?? ""}
          onOpen={onOpen}
          onReference={onReference}
        />
      )}
      {tab === "cases" && (
        <>
          <div className="case-filters">
            <Input
              prefix={<SearchOutlined />}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="搜索用例编号、标题或实际结果"
              allowClear
            />
            <Select
              aria-label="筛选用例状态"
              value={status}
              onChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
              options={[
                { label: "全部状态", value: "all" },
                ...Object.keys(counts).map((s) => ({ label: s, value: s })),
              ]}
            />
          </div>
          <Table<ReportCase>
            rowKey="id"
            dataSource={filtered}
            pagination={{
              defaultPageSize: 12,
              current: page,
              onChange: setPage,
              showSizeChanger: false,
              showTotal: (n) => `共 ${n} 条`,
            }}
            scroll={{ x: 650 }}
            onRow={(c) => ({
              onClick: () => setSelected(c),
              tabIndex: 0,
              onKeyDown: (e) => {
                if (e.key === "Enter") setSelected(c);
              },
            })}
            columns={[
              {
                title: "用例",
                dataIndex: "id",
                width: 125,
                render: (id: string) => <span className="mono">{id}</span>,
              },
              {
                title: "场景与预期",
                dataIndex: "title",
                render: (title: string, c) => (
                  <div className="case-row-title">
                    <strong>{title}</strong>
                    <small>{c.module}</small>
                  </div>
                ),
              },
              {
                title: "结果",
                dataIndex: "status",
                width: 100,
                render: (s: string) => (
                  <Tag
                    color={
                      s === "通过" ? "green" : s === "失败" ? "red" : "gold"
                    }
                  >
                    {s}
                  </Tag>
                ),
              },
              { title: "", width: 45, render: () => <ArrowRightOutlined /> },
            ]}
          />
        </>
      )}
      {tab === "evidence" &&
        (record.attachments?.length ? (
          evidence(record.attachments)
        ) : (
          <Empty description="此版本未附原始证据文件" />
        ))}
      <Drawer
        className="case-detail-drawer"
        size={680}
        title={selected?.id}
        open={!!selected}
        onClose={() => setSelected(undefined)}
        extra={
          <Button
            size="small"
            icon={<ArrowLeftOutlined />}
            onClick={() => setSelected(undefined)}
          >
            返回用例列表
          </Button>
        }
        destroyOnHidden
      >
        {selected && (
          <>
            <Tag color={selected.status === "通过" ? "green" : "gold"}>
              {selected.status}
            </Tag>
            <h2>{selected.title}</h2>
            <Definition label="前置条件">{selected.pre}</Definition>
            <Definition label="操作步骤">{selected.steps}</Definition>
            <Definition label="预期结果">{selected.expected}</Definition>
            <Definition label="实际结果">
              {selected.result ?? selected.actual ?? selected.reason}
            </Definition>
            <Definition label="验证方式">
              {selected.verification_method}
            </Definition>
            <Definition label="适用边界">
              {selected.verification_limit}
            </Definition>
            <Definition label="执行时间">{selected.execution_time}</Definition>
            <Definition label="关联附件">
              {evidence(selected.localEvidence ?? [])}
            </Definition>
          </>
        )}
      </Drawer>
    </div>
  );
}
