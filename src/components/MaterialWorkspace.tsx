import { useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Button,
  Drawer,
  Empty,
  Image,
  Input,
  Skeleton,
  Tag,
} from "antd";
import {
  ArrowDownOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  ExportOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import type { Artifact, ArtifactContent, Showcase } from "../types";
import RichDocument, { ReferenceDialog } from "./RichDocument";
import ReportExplorer from "./ReportExplorer";
import ArchivedExecution from "./ArchivedExecution";
import { PageStateContext, useViewState } from "../navigation";

const cache = new Map<string, ArtifactContent>();
function useDocument(id: string, version?: string) {
  const [record, setRecord] = useState<ArtifactContent>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setError("");
    const cached = cache.get(id);
    const current = !version || cached?.sha256 === version ? cached : undefined;
    setRecord(current);
    if (!id || current) return;
    const abort = new AbortController();
    fetch(`/api/artifacts/${encodeURIComponent(id)}/content`, {
      signal: abort.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error((await r.json()).detail ?? "材料读取失败");
        return r.json() as Promise<ArtifactContent>;
      })
      .then((data) => {
        cache.set(id, data);
        if (cache.size > 12) cache.delete(cache.keys().next().value!);
        setRecord(data);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => abort.abort();
  }, [id, retry, version]);
  return { record, error, retry: () => setRetry((v) => v + 1) };
}
function Body({
  record,
  onOpen,
  onReference,
}: {
  record: ArtifactContent;
  onOpen: (id: string) => void;
  onReference: (url: string) => void;
}) {
  if (record.executionView)
    return (
      <ArchivedExecution key={record.id} record={record} onOpen={onOpen} />
    );
  if (record.kind === "image")
    return (
      <div className="evidence-image">
        <Image
          src={record.downloadUrl + "?download=false"}
          alt={record.title}
        />
      </div>
    );
  if (record.kind === "json" || record.kind === "code") {
    let text = record.content ?? "";
    if (record.kind === "json") {
      try {
        text = JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        /* Keep a readable raw file if malformed. */
      }
    }
    return <pre className="raw-json native-raw">{text}</pre>;
  }
  if (record.kind === "pdf")
    return (
      <div className="legacy-document">
        <p>可点击下方链接下载原始 PDF 文件。</p>
        <a href={record.downloadUrl} download>
          下载原始 PDF
        </a>
      </div>
    );
  return record.report ? (
    <ReportExplorer
      key={record.id}
      record={record}
      onOpen={onOpen}
      onReference={onReference}
    />
  ) : (
    <RichDocument
      key={record.id}
      content={record.content ?? ""}
      onOpen={onOpen}
      onReference={onReference}
    />
  );
}
export function EvidenceInspector({
  id,
  onClose,
  onReference,
}: {
  id: string;
  onClose: () => void;
  onReference: (url: string) => void;
}) {
  const pageKey = useContext(PageStateContext);
  const [trail, setTrail] = useState<{ id: string; scroll: number }[]>([]);
  useEffect(() => {
    setTrail(id ? [{ id, scroll: 0 }] : []);
  }, [id]);
  const body = useRef<HTMLDivElement>(null);
  const activeTrail =
    trail[0]?.id === id ? trail : id ? [{ id, scroll: 0 }] : [];
  const active = activeTrail[activeTrail.length - 1];
  const loaded = useDocument(active?.id ?? "");
  const record = loaded.record?.id === active?.id ? loaded.record : undefined;
  const { error, retry } = loaded;
  const scrollElement = () =>
    body.current?.closest<HTMLElement>(".ant-drawer-body");
  const back = () =>
    activeTrail.length > 1 ? setTrail(activeTrail.slice(0, -1)) : onClose();
  const open = (next: string) => {
    if (next === active?.id) return;
    setTrail([
      ...activeTrail.map((entry, i) =>
        i === activeTrail.length - 1
          ? { ...entry, scroll: scrollElement()?.scrollTop ?? 0 }
          : entry,
      ),
      { id: next, scroll: 0 },
    ]);
  };
  useEffect(() => {
    if (record?.id === active?.id) {
      const el = scrollElement();
      el?.scrollTo({ top: active?.scroll ?? 0, behavior: "instant" });
    }
  }, [active?.id, record?.id]);
  return (
    <Drawer
      className="evidence-inspector"
      size={760}
      title={record?.title ?? "正在读取材料"}
      open={!!id}
      onClose={onClose}
      destroyOnHidden
      extra={
        <div className="evidence-inspector-actions">
          <Button size="small" onClick={back} icon={<ArrowLeftOutlined />}>
            {activeTrail.length > 1 ? "返回上一份材料" : "返回原页面"}
          </Button>
          {record && (
            <a href={record.downloadUrl} download>
              <ArrowDownOutlined /> 原件
            </a>
          )}
        </div>
      }
    >
      <PageStateContext.Provider
        value={`${pageKey}:evidence:${active?.id ?? ""}`}
      >
        <div ref={body}>
          {error ? (
            <Alert
              type="error"
              title={error}
              action={<Button onClick={retry}>重试</Button>}
            />
          ) : record ? (
            <Body record={record} onOpen={open} onReference={onReference} />
          ) : (
            <Skeleton active paragraph={{ rows: 8 }} />
          )}
        </div>
      </PageStateContext.Provider>
    </Drawer>
  );
}

export default function MaterialWorkspace({
  data,
  selectedId,
  onOpen,
  onManage,
  onDeliverables,
  onReturn,
  returnLabel,
  returnDisabled,
}: {
  data: Showcase;
  selectedId: string;
  onOpen: (id: string) => void;
  onManage: () => void;
  onDeliverables: () => void;
  onReturn: () => void;
  returnLabel: string;
  returnDisabled?: boolean;
}) {
  const [query, setQuery] = useViewState("workspace-query", "");
  const [inspectId, setInspectId] = useState("");
  const [reference, setReference] = useState("");
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const loaded = useDocument(
    selectedId,
    data.artifacts.find((a) => a.id === selectedId)?.sha256,
  );
  const record = loaded.record?.id === selectedId ? loaded.record : undefined;
  const { error, retry } = loaded;
  const top = useRef<HTMLElement>(null);
  const visible = useMemo(
    () =>
      data.artifacts.filter((a) =>
        query
          ? (
              a.title +
              (a.originalTitle ?? "") +
              (a.originalName ?? "") +
              (a.collection ?? "") +
              a.summary
            )
              .toLowerCase()
              .includes(query.toLowerCase())
          : !a.libraryHidden,
      ),
    [data.artifacts, query],
  );
  const groups = useMemo(
    () =>
      Array.from(
        new Set(visible.map((a) => a.collection ?? "工程交付与运行证据")),
      ),
    [visible],
  );
  const primary = data.artifacts.filter((a) => !a.libraryHidden);
  const currentIndex = primary.findIndex((a) => a.id === selectedId);
  useEffect(() => {
    setInspectId("");
    setDirectoryOpen(false);
  }, [selectedId]);
  const open = (id: string) => {
    const target = data.artifacts.find((a) => a.id === id);
    if (
      target &&
      (target.kind === "image" ||
        target.kind === "json" ||
        target.kind === "code")
    )
      setInspectId(id);
    else onOpen(id);
  };
  const name = (a: Artifact) => a.title;
  const directory = (
    <>
      <div className="material-directory-head">
        <span>资料目录</span>
        <small>{primary.length} 份内置示例</small>
      </div>
      <Input
        aria-label="搜索归档材料"
        placeholder="搜索文档、截图或回执"
        prefix={<SearchOutlined />}
        allowClear
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <nav className="material-directory" aria-label="完整材料目录">
        <button
          className={!selectedId ? "directory-home active" : "directory-home"}
          onClick={() => onOpen("")}
        >
          <FolderOpenOutlined /> 全部材料
        </button>
        {groups.map((group) => (
          <details
            key={group}
            open={
              !!query ||
              group === record?.collection ||
              group === "架构与设计规范" ||
              group === "运行回执与样本"
            }
          >
            <summary>
              {group}
              <small>
                {
                  visible.filter(
                    (a) => (a.collection ?? "工程交付与运行证据") === group,
                  ).length
                }
              </small>
            </summary>
            {visible
              .filter((a) => (a.collection ?? "工程交付与运行证据") === group)
              .map((a) => (
                <button
                  key={a.id}
                  className={selectedId === a.id ? "active" : ""}
                  title={a.title}
                  onClick={() => open(a.id)}
                >
                  <FileTextOutlined />
                  <span>{name(a)}</span>
                  {a.status.includes("规划") && <i />}
                </button>
              ))}
          </details>
        ))}
        {!visible.length && (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="没有匹配材料"
          />
        )}
      </nav>
    </>
  );
  return (
    <section className="material-workspace" ref={top}>
      <div className="material-workspace-toolbar">
        <div>
          <span className="page-kicker">MATERIALS / 知识与证据中心</span>
          <h1>文档阅读、回执下钻与附件管理</h1>
        </div>
        <div>
          <Button
            onClick={onReturn}
            disabled={returnDisabled}
            icon={<ArrowLeftOutlined />}
          >
            {returnLabel}
          </Button>
          <Button
            className="mobile-directory-trigger"
            onClick={() => setDirectoryOpen(true)}
          >
            资料目录
          </Button>
          <Button onClick={onDeliverables}>里程碑清单</Button>
          <Button onClick={onManage}>补充材料</Button>
        </div>
      </div>
      <div className="material-workspace-grid">
        <aside className="material-directory-panel">{directory}</aside>
        <article
          className="material-reading-pane"
          aria-busy={!!selectedId && !record}
        >
          {!selectedId ? (
            <>
              <div className="material-home-intro">
                <span className="label">Markdown · Mermaid · JSON 回执 · 图片预览</span>
                <h2>内置多格式阅读器与校验机制。</h2>
                <p>
                  支持目录自动解析、站内文档双向跳转、结构化测试报告筛选及只读文件 SHA-256 完整性校验。
                </p>
                <div className="material-archive-stats">
                  <span>
                    <strong>{data.materialArchive?.topLevelFiles ?? primary.length}</strong>{" "}
                    份内置示例产物
                  </span>
                  <span>
                    <strong>{data.materialArchive?.imageCount ?? 1}</strong>{" "}
                    张图片样本
                  </span>
                  <span>
                    <strong>{data.materialArchive?.attachmentCount ?? 2}</strong>{" "}
                    份关联附件
                  </span>
                </div>
              </div>
              <div className="material-featured-grid">
                {[
                  [
                    "门户技术架构说明",
                    "含 Mermaid 分层图与站内锚点跳转",
                    "arch-overview",
                  ],
                  [
                    "双主题视觉系统规范",
                    "浅色/深色令牌与动态背景设计解析",
                    "design-system",
                  ],
                  [
                    "模板自检报告示例",
                    "交互式状态指标、表格过滤与详情抽屉",
                    "verification-report",
                  ],
                  [
                    "三阶段路线图与计划",
                    "多章节文档目录切换演示",
                    "milestone-plan",
                  ],
                ].map(([title, description, id]) => (
                  <button key={title} onClick={() => id && onOpen(id)}>
                    <FileTextOutlined />
                    <strong>{title}</strong>
                    <p>{description}</p>
                    <ArrowRightOutlined />
                  </button>
                ))}
              </div>
              {groups.map((group) => (
                <section className="material-group-index" key={group}>
                  <h3>{group}</h3>
                  {visible
                    .filter(
                      (a) => (a.collection ?? "工程交付与运行证据") === group,
                    )
                    .map((a) => (
                      <button onClick={() => open(a.id)} key={a.id}>
                        <span>
                          <strong>{name(a)}</strong>
                          <small>{a.summary}</small>
                        </span>
                        <Tag>{a.status}</Tag>
                        <ArrowRightOutlined />
                      </button>
                    ))}
                </section>
              ))}
            </>
          ) : error ? (
            <Alert
              title={error}
              type="error"
              action={<Button onClick={retry}>重试</Button>}
            />
          ) : !record ? (
            <Skeleton active paragraph={{ rows: 14 }} />
          ) : (
            <>
              <div className="document-topline">
                <button onClick={() => onOpen("")}>
                  <ArrowLeftOutlined /> 材料目录
                </button>
                <span>{record.collection ?? record.track}</span>
                <Tag>{record.status}</Tag>
              </div>
              <header className="native-document-heading">
                <h2>{name(record)}</h2>
                <p>{record.summary}</p>
              </header>
              {record.contextNote && (
                <div className="document-context-note">
                  {record.contextNote}
                </div>
              )}
              <Body record={record} onOpen={open} onReference={setReference} />
              <details className="document-provenance">
                <summary>来源与文件校验</summary>
                <p>
                  {record.importedFrom ?? record.sourcePath ?? record.sourceUrl}
                </p>
                <code>SHA-256 · {record.originalSha256 ?? record.sha256}</code>
                {/^https?:\/\//.test(record.sourceUrl ?? "") && (
                  <a
                    href={record.sourceUrl!}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    示例来源链接 <ExportOutlined />
                  </a>
                )}
                <a href={record.downloadUrl} download>
                  <ArrowDownOutlined /> 下载原件 ·{" "}
                  {record.originalName ?? record.title}
                </a>
              </details>
              {currentIndex >= 0 && (
                <nav className="document-neighbors">
                  <Button
                    disabled={currentIndex === 0}
                    onClick={() => onOpen(primary[currentIndex - 1].id)}
                  >
                    <ArrowLeftOutlined /> 上一份
                  </Button>
                  <span>
                    {currentIndex + 1} / {primary.length}
                  </span>
                  <Button
                    disabled={currentIndex === primary.length - 1}
                    onClick={() => onOpen(primary[currentIndex + 1].id)}
                  >
                    下一份 <ArrowRightOutlined />
                  </Button>
                </nav>
              )}
            </>
          )}
        </article>
      </div>
      <Drawer
        className="mobile-material-directory"
        open={directoryOpen}
        onClose={() => setDirectoryOpen(false)}
        title="资料目录"
        placement="left"
      >
        {directory}
      </Drawer>
      <EvidenceInspector
        id={inspectId}
        onClose={() => setInspectId("")}
        onReference={setReference}
      />
      <ReferenceDialog url={reference} onClose={() => setReference("")} />
    </section>
  );
}
