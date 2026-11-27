import { useEffect, useMemo, useState } from "react";
import { Button, Empty, Pagination, Segmented, Select, Space, Tag } from "antd";
import {
  ArrowDownOutlined,
  CodeOutlined,
  FileTextOutlined,
  LinkOutlined,
} from "@ant-design/icons";
import type { Artifact } from "../types";

export default function ArtifactLibrary({
  artifacts,
  query,
  month,
  onMonthChange,
  onOpen,
}: {
  artifacts: Artifact[];
  query: string;
  month: string;
  onMonthChange: (month: string) => void;
  onOpen: (id: string) => void;
}) {
  const [track, setTrack] = useState("all");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const filtered = useMemo(
    () =>
      artifacts.filter(
        (a) =>
          (month === "all" || a.months.includes(Number(month))) &&
          (track === "all" || a.track === track) &&
          (category === "all" || a.category === category) &&
          (a.title + a.summary + a.track + a.category + a.status)
            .toLowerCase()
            .includes(query.toLowerCase()),
      ),
    [artifacts, query, month, track, category],
  );
  useEffect(() => setPage(1), [query, month, track, category]);
  return (
    <>
      <div className="artifact-filters">
        <Segmented
          value={month}
          onChange={(v) => onMonthChange(String(v))}
          options={[
            { label: "全部阶段", value: "all" },
            { label: "第一阶段", value: "1" },
            { label: "第二阶段", value: "2" },
            { label: "第三阶段", value: "3" },
          ]}
        />
        <Space wrap>
          <Select
            aria-label="按目标筛选产物"
            value={track}
            onChange={setTrack}
            options={[
              { label: "全部分类", value: "all" },
              ...Array.from(new Set(artifacts.map((a) => a.track))).map(
                (t) => ({ label: t, value: t }),
              ),
            ]}
          />
          <Select
            aria-label="按类型筛选产物"
            value={category}
            onChange={setCategory}
            options={[
              { label: "全部类型", value: "all" },
              ...Array.from(new Set(artifacts.map((a) => a.category))).map(
                (t) => ({ label: t, value: t }),
              ),
            ]}
          />
        </Space>
      </div>
      <div className="artifact-catalog-caption">
        <span>{filtered.length} 份产物 · 正文、样例与运行回执均可站内查阅</span>
        <span>固定快照 · 保留版本校验</span>
      </div>
      {filtered.length ? (
        <div className="artifact-grid">
          {filtered.slice((page - 1) * 9, page * 9).map((a) => (
            <article className="panel artifact-card" key={a.id}>
              <div className="artifact-card-top">
                <span className="artifact-type">
                  {a.kind === "json" || a.kind === "code" ? (
                    <CodeOutlined />
                  ) : (
                    <FileTextOutlined />
                  )}
                  {a.kind.toUpperCase()}
                </span>
                <Tag>{a.category}</Tag>
              </div>
              <h3>
                <button onClick={() => onOpen(a.id)}>{a.title}</button>
              </h3>
              <p>{a.summary}</p>
              <div className="artifact-tags">
                <Tag>{a.track}</Tag>
                <span>
                  {a.week
                    ? `第 ${a.week} 周`
                    : a.months.map((m) => `第 ${m} 阶段`).join(" / ")}
                </span>
                <span>{a.status}</span>
              </div>
              <div className="panel-foot">
                <Button type="link" size="small" onClick={() => onOpen(a.id)}>
                  站内查阅
                </Button>
                <a href={a.downloadUrl} download>
                  <ArrowDownOutlined /> 下载
                </a>
                {a.sourceUrl && (
                  <a href={a.sourceUrl} target="_blank" rel="noreferrer">
                    <LinkOutlined /> 来源
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <Empty description="没有符合条件的产物" />
      )}
      <Pagination
        current={page}
        total={filtered.length}
        pageSize={9}
        showSizeChanger={false}
        onChange={setPage}
        hideOnSinglePage
        className="artifact-pagination"
      />
    </>
  );
}
