import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Overview from "./components/Overview";
import ArtifactLibrary from "./components/ArtifactLibrary";
import MaterialWorkspace from "./components/MaterialWorkspace";
import ManagementSummary from "./components/ManagementSummary";
import AcceptanceDashboard from "./components/AcceptanceDashboard";
import FollowUpPage from "./components/FollowUpPage";
import MonthlyMeetingPage from "./components/MonthlyMeetingPage";
import { PageStateContext, usePageNavigation } from "./navigation";
import { MaterialTitlesContext } from "./materialTitles";
import { ReferenceDialog } from "./components/RichDocument";
import TechBackdrop from "./components/TechBackdrop";
import CountUp from "./components/CountUp";
import { ThemeSwitch, useTheme } from "./theme";
import {
  Alert,
  Button,
  Drawer,
  Empty,
  Form,
  Input,
  Modal,
  Result,
  Segmented,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Upload,
  message,
} from "antd";
import type { UploadFile } from "antd";
import {
  ArrowDownOutlined,
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleOutlined,
  DownOutlined,
  CloseOutlined,
  CodeOutlined,
  ExpandOutlined,
  FileTextOutlined,
  FlagOutlined,
  ExportOutlined,
  FolderOpenOutlined,
  LinkOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  RightOutlined,
  SearchOutlined,
  AppstoreOutlined,
  CalendarOutlined,
} from "@ant-design/icons";
import type {
  Deliverable,
  Evidence,
  SandboxRound,
  Showcase,
  Source,
  Week,
} from "./types";

const chapters = [
  ["goals", "阶段目标", "架构底座与核心串联"],
  ["alignment", "指标对齐", "两条主线与能力矩阵"],
  ["framework", "基准对照", "回归验证与隔离对比"],
  ["sandbox", "多轮演练", "隔离清理与受控故障"],
  ["governance", "规则与拓扑", "准入检查与资产关联"],
  ["pipeline", "全链路回放", "6 节点步进与结果回收"],
  ["closing", "阶段复盘", "模板边界与演进方向"],
];
const routes = [
  "overview",
  ...chapters.map((c) => "m1/" + c[0]),
  ...[1, 2, 3].flatMap((month) => [`m${month}/meeting`, `m${month}/follow-up`]),
  "m2/goals",
  "m2/weeks",
  "m3/goals",
  "m3/weeks",
  "weeks",
  "materials",
];
const readRoute = () => {
  const path = location.hash.slice(1);
  return routes.includes(path) || /^materials\/[a-z0-9-]+$/.test(path)
    ? path
    : "overview";
};
const tone = (s: string) => {
  if (/blocked|拦截/.test(s)) return "red";
  if (s === "当前阶段") return "green";
  return /待|计划|阶段|失败|退回|未执行|unknown/.test(s) ? "gold" : "green";
};
function Badge({ children }: { children: string }) {
  return (
    <Tag color={tone(children)} variant="filled">
      {children}
    </Tag>
  );
}
function Panel({
  title,
  extra,
  children,
  className = "",
}: {
  title?: string;
  extra?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={"panel " + className}>
      {title && (
        <div className="panel-heading">
          <h2>{title}</h2>
          {extra}
        </div>
      )}
      {children}
    </section>
  );
}
function Heading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="section-heading">
      <div className="eyebrow">{eyebrow}</div>
      <h1>{title}</h1>
      {description && <p className="lead">{description}</p>}
    </div>
  );
}
function Note({
  title,
  children,
  amber = false,
}: {
  title: string;
  children: ReactNode;
  amber?: boolean;
}) {
  return (
    <div className={"note " + (amber ? "amber" : "")}>
      <strong>{title}</strong>
      <div>{children}</div>
    </div>
  );
}
interface Material {
  id: string;
  title: string;
  month: number;
  week?: number;
  track: string;
  summary: string;
  url?: string;
  file_url?: string;
  file_name?: string;
  created_at: string;
}

type ReviewWeek = Week & { status: "recorded" | "planned" };

export default function App() {
  const [data, setData] = useState<Showcase>();
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [route, setRoute] = useState(readRoute);
  const [evidence, setEvidence] = useState<Evidence>();
  const [rawKey, setRawKey] = useState("");
  const [referenceUrl, setReferenceUrl] = useState("");
  const artifactId = route.startsWith("materials/") ? route.slice(10) : "";
  const [pdf, setPdf] = useState<Source>();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [present, setPresent] = useState(false);
  const [slide, setSlide] = useState(0);
  const [focused, setFocused] = useState(false);
  const [step, setStep] = useState(0);
  const [sandboxGroup, setSandboxGroup] = useState("baseline");
  const [admission, setAdmission] = useState("合格样例");
  const [week, setWeek] = useState("1");
  const [libraryTab, setLibraryTab] = useState("artifacts");
  const [filter, setFilter] = useState("all");
  const [libraryQuery, setLibraryQuery] = useState("");
  const [materials, setMaterials] = useState<Material[]>([]);
  const [materialError, setMaterialError] = useState("");
  const [editing, setEditing] = useState<Material | null>();
  const [saving, setSaving] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([]);
  const [form] = Form.useForm();
  const [msg, contextHolder] = message.useMessage();
  const { theme, palette } = useTheme();
  const navigation = usePageNavigation(
    route,
    () => ({
      present,
      slide,
      focused,
      step,
      sandboxGroup,
      admission,
      week,
      libraryTab,
      filter,
      libraryQuery,
      query,
      searchOpen,
      evidenceId: evidence?.id,
      rawKey,
      pdfId: pdf?.id,
    }),
    (saved) => {
      setPresent(saved.present);
      setSlide(saved.slide);
      setFocused(saved.focused);
      setStep(saved.step);
      setSandboxGroup(saved.sandboxGroup);
      setAdmission(saved.admission);
      setWeek(saved.week);
      setLibraryTab(saved.libraryTab);
      setFilter(saved.filter);
      setLibraryQuery(saved.libraryQuery);
      setQuery(saved.query);
      setSearchOpen(saved.searchOpen);
      setRawKey(saved.rawKey);
      setEvidence(data?.evidence.find((item) => item.id === saved.evidenceId));
      setPdf(data?.sources.find((item) => item.id === saved.pdfId));
    },
    setRoute,
  );
  useEffect(() => {
    // 卡片聚光：记录指针在卡片内的位置，供 CSS 渲染跟随光斑。
    const selector =
      ".panel, .stat-item, .roadmap-card, .metric, .evidence-row, .week-selector > button, .chain-steps > button, .asset-grid > button, .next-grid > article, .capability-chain > button, .archive-list > button";
    const onMove = (e: PointerEvent) => {
      const el = (e.target as HTMLElement | null)?.closest?.(
        selector,
      ) as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    setError("");
    fetch("/api/showcase", { signal: abort.signal })
      .then((r) => {
        if (!r.ok) throw Error("门户数据暂时无法读取");
        return r.json();
      })
      .then(setData)
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => abort.abort();
  }, [reload]);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
      if (
        e.key === "Escape" &&
        !evidence &&
        !rawKey &&
        !artifactId &&
        !pdf &&
        !searchOpen &&
        editing === undefined
      ) {
        setPresent(false);
        setFocused(false);
      }
      if (
        !present ||
        evidence ||
        rawKey ||
        artifactId ||
        pdf ||
        searchOpen ||
        editing !== undefined ||
        (e.target as HTMLElement).closest("input,textarea,select")
      )
        return;
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        setSlide((s) => Math.min(6, s + 1));
      }
      if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        setSlide((s) => Math.max(0, s - 1));
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [present, evidence, rawKey, artifactId, pdf, searchOpen, editing]);
  useEffect(() => {
    document.body.style.overflow = present ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [present]);
  function navigate(next: string, force = false) {
    const chapterIndex = chapters.findIndex((c) => next === "m1/" + c[0]);
    if (present && chapterIndex >= 0) {
      setSlide(chapterIndex);
    } else {
      setPresent(false);
      setFocused(false);
    }
    navigation.navigate(next, force);
  }
  function loadMaterials() {
    setMaterialError("");
    fetch("/api/materials")
      .then((r) => {
        if (!r.ok) throw Error("补充材料读取失败");
        return r.json();
      })
      .then(setMaterials)
      .catch((e) => setMaterialError(e.message));
  }
  useEffect(loadMaterials, [reload]);
  useEffect(() => {
    if (!import.meta.hot) return;
    const onUpdate = () => setReload((v) => v + 1);
    import.meta.hot.on("platform:backend-updated", onUpdate);
    return () => {
      import.meta.hot?.off("platform:backend-updated", onUpdate);
    };
  }, []);
  function openMaterial(item?: Material) {
    setEditing(item ?? null);
    setUploadFiles([]);
    form.resetFields();
    form.setFieldsValue(
      item ?? {
        month: data?.acceptance.currentMonth ?? 1,
        track: "阶段复盘",
      },
    );
  }
  async function saveMaterial() {
    try {
      const values = await form.validateFields();
      setSaving(true);
      let response: Response;
      if (editing) {
        response = await fetch("/api/materials/" + editing.id, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
      } else {
        const body = new FormData();
        Object.entries(values).forEach(([k, v]) => {
          if (v !== undefined && v !== null) body.append(k, String(v));
        });
        if (uploadFiles[0]?.originFileObj)
          body.append("file", uploadFiles[0].originFileObj);
        response = await fetch("/api/materials", { method: "POST", body });
      }
      if (!response.ok) {
        const body = await response.json();
        throw Error(
          typeof body.detail === "string"
            ? body.detail
            : "请检查材料内容后重试",
        );
      }
      setEditing(undefined);
      loadMaterials();
      msg.success("材料已保存到本地材料库");
    } catch (e) {
      if (e instanceof Error) msg.error(e.message);
    } finally {
      setSaving(false);
    }
  }
  if (error)
    return (
      <div className="state-screen">
        <TechBackdrop theme={theme} palette={palette} />
        <Result
          status="error"
          title="门户数据加载失败"
          subTitle={error}
          extra={
            <Button onClick={() => setReload((v) => v + 1)}>重新加载</Button>
          }
        />
      </div>
    );
  if (!data)
    return (
      <div className="state-screen">
        <TechBackdrop theme={theme} palette={palette} />
        <div className="loading">
          <span className="loading-mark" />
          <p>正在载入模板数据…</p>
        </div>
      </div>
    );
  const d = data;
  const recordedWeeks = new Map(d.weeks.map((item) => [item.id, item]));
  const reviewWeeks: ReviewWeek[] = d.phases.flatMap((phase) =>
    phase.weeks.map((item, index) => {
      const id = (phase.id - 1) * 4 + index + 1;
      const recorded = recordedWeeks.get(id);
      if (recorded) return { ...recorded, status: "recorded" as const };
      return {
        id,
        range: item.range,
        title: item.title,
        plan: item.description,
        result: "本周尚未开始，执行结果待补充。",
        deviation: "当前为阶段计划；进入该周后补充实际偏差与处理。",
        sourceId: "plan",
        status: "planned" as const,
      };
    }),
  );
  function setArtifactId(id: string) {
    setLibraryTab("artifacts");
    setEvidence(undefined);
    setPdf(undefined);
    setSearchOpen(false);
    navigate(id ? "materials/" + id : "materials");
  }
  const showEvidence = (id: string) => {
    setRawKey("");
    setEvidence(d.evidence.find((e) => e.id === id));
  };
  function sourceLink(id: string, label?: string) {
    const s = d.sources.find((s) => s.id === id);
    return s ? (
      <button
        className="text-link"
        onClick={() =>
          s.artifactId
            ? setArtifactId(s.artifactId)
            : s.kind === "PDF"
              ? setPdf(s)
              : setReferenceUrl(s.url)
        }
      >
        {label ?? s.title} <LinkOutlined />
      </button>
    ) : null;
  }
  function proofLink(key: string, label: string) {
    const bundled: Record<string, string> = {
      pass: "sample-pass",
      blocked: "run-sandbox",
      sandbox: "run-sandbox",
      assets: "arch-overview",
      framework: "run-suite",
      chain: "run-pipeline",
      report: "verification-report",
      design: "design-system",
      plan: "milestone-plan",
    };
    if (bundled[key])
      return (
        <button
          className="text-link"
          onClick={() => setArtifactId(bundled[key])}
        >
          {label} <FileTextOutlined />
        </button>
      );
    const url = d.reference.links[key];
    if (/^https?:\/\//.test(url ?? ""))
      return (
        <a
          className="text-link"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          title="外部链接 · 新标签页"
        >
          {label} <ExportOutlined />
        </a>
      );
    return (
      <button
        className="text-link"
        onClick={() => setReferenceUrl(d.reference.links[key] ?? "")}
      >
        {label} <LinkOutlined />
      </button>
    );
  }
  function proofButton(id: string, label = "查看证据") {
    return (
      <Button type="link" size="small" onClick={() => showEvidence(id)}>
        {label} <ArrowRightOutlined />
      </Button>
    );
  }
  const evList = (ids: string[]) => (
    <div className="evidence-list">
      {ids.map((id) => {
        const e = d.evidence.find((x) => x.id === id);
        if (!e) return null;
        return (
          <button
            key={id}
            className="evidence-row"
            onClick={() => showEvidence(id)}
          >
            <span className="evidence-symbol">
              <FileTextOutlined />
            </span>
            <span>
              <strong>{e.title}</strong>
              <small>{e.summary}</small>
            </span>
            <ArrowRightOutlined />
          </button>
        );
      })}
    </div>
  );
  function metrics(
    items: {
      label: string;
      value: string;
      unit?: string;
      note: string;
      id: string;
    }[],
  ) {
    return (
      <div className="metric-grid">
        {items.map((m) => (
          <button
            className="metric"
            key={m.label}
            onClick={() => showEvidence(m.id)}
          >
            <span>
              {m.label}
              <ArrowRightOutlined />
            </span>
            <strong>
              <CountUp value={m.value} />
              <small>{m.unit}</small>
            </strong>
            <p>{m.note}</p>
          </button>
        ))}
      </div>
    );
  }
  function goals() {
    return (
      <>
        <AcceptanceDashboard data={d.acceptance} month={1} />
        <details className="acceptance-supporting" open>
          <summary>展开阶段目标说明、架构复用与周度安排</summary>
          <div className="acceptance-supporting-content">
            <div className="goal-grid">
              <Panel className="goal">
                <span className="label">主线一 · 核心架构</span>
                <h2>建立双主题与动态背景底座</h2>
                <p>
                  基于 React 19、Ant Design 6 与 CSS Token，沉淀可直接复用的门户交互外壳与状态恢复机制。
                </p>
                <ul className="checks">
                  <li>浅色「云母松烟」与深色「曜石流金」双令牌</li>
                  <li>Canvas 3D 点阵波浪与全局指针聚光</li>
                  <li>Hash 路由快照与滚动/折叠状态回溯</li>
                </ul>
                <div className="panel-foot">
                  <Badge>第一阶段已验证</Badge>
                  {proofButton("regression")}
                </div>
              </Panel>
              <Panel className="goal">
                <span className="label">主线二 · 交互工作流</span>
                <h2>打通文档阅读与回执追溯</h2>
                <p>
                  在同一工作台内完成路线展示、分章文档阅读、结构化测试结果下钻及本地材料归档。
                </p>
                <div className="mini-flow">
                  {[
                    "指标核对",
                    "对照演练",
                    "规则准入",
                    "链路步进",
                    "归档导出",
                  ].map((t, i) => (
                    <span key={t}>
                      {i > 0 && <b>›</b>}
                      <em>{t}</em>
                    </span>
                  ))}
                </div>
                <div className="panel-foot">
                  <Badge>端到端链路可用</Badge>
                  {proofButton("pipeline")}
                </div>
              </Panel>
            </div>
            {d.projectContext && (
              <Panel title="模板定位与能力复用" className="project-context">
                <p className="project-positioning">
                  {d.projectContext.positioning}
                </p>
                <div className="context-problems">
                  {d.projectContext.problems.map((p, i) => (
                    <article key={p.title}>
                      <span>0{i + 1}</span>
                      <h3>{p.title}</h3>
                      <p>{p.description}</p>
                    </article>
                  ))}
                </div>
                <Table
                  pagination={false}
                  rowKey="system"
                  columns={[
                    { title: "模块", dataIndex: "system", width: 180 },
                    { title: "职责与复用方式", dataIndex: "role" },
                  ]}
                  dataSource={d.projectContext.reuse}
                />
                <p className="small muted">{d.projectContext.decision}</p>
                <div className="panel-foot">
                  <Button
                    type="link"
                    onClick={() => setArtifactId("arch-overview")}
                  >
                    阅读门户技术架构说明
                  </Button>
                  <Button
                    type="link"
                    onClick={() => setArtifactId("design-system")}
                  >
                    阅读视觉设计规范
                  </Button>
                </div>
              </Panel>
            )}
            <div className="timeline">
              {d.weeks.map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    setWeek(String(w.id));
                    navigate("weeks");
                  }}
                >
                  <strong>
                    第 {w.id} 周 · {w.title}
                  </strong>
                  <span>{w.range}</span>
                </button>
              ))}
            </div>
            <Note title="阶段演进边界">
              第一阶段门户骨架已完成，第二阶段围绕自动化流水线与团队试用持续扩充；未闭环事项可在“遗留事项”页签跟踪。
              <button
                className="text-link"
                onClick={() => navigate("m1/follow-up")}
              >
                查看遗留事项与关闭计划 <ArrowRightOutlined />
              </button>
            </Note>
          </div>
        </details>
      </>
    );
  }
  function overview() {
    return (
      <Overview
        data={d}
        materialsCount={materials.length}
        navigate={navigate}
        showEvidence={showEvidence}
        startPresentation={() => {
          setSlide(0);
          setPresent(true);
        }}
        addMaterial={() => openMaterial()}
        openReport={() =>
          setArtifactId(d.materialArchive?.summaryHtmlId ?? "arch-overview")
        }
        openArtifact={setArtifactId}
        openDeliverables={() => {
          setLibraryTab("deliverables");
          navigate("materials");
        }}
      />
    );
  }
  function alignment() {
    return (
      <>
        <AcceptanceDashboard data={d.acceptance} month={1} />
        <details className="acceptance-supporting" open>
          <summary>展开主线进展与能力矩阵说明</summary>
          <ManagementSummary
            compact
            onOpen={setArtifactId}
            onDetail={() => navigate("m1/closing")}
            reportId={d.materialArchive?.summaryHtmlId ?? "arch-overview"}
            formalId={d.materialArchive?.summaryPdfId}
            alignment={d.reportAlignment}
          />
        </details>
      </>
    );
  }
  function framework() {
    return (
      <>
        {metrics([
          {
            label: "基准套件回归",
            value: "120",
            unit: "项通过",
            note: "Build #12 · 14.2 秒",
            id: "regression",
          },
          {
            label: "隔离模式对照",
            value: "9 / 9",
            unit: "两组均通过",
            note: "隔离关闭与开启各三轮",
            id: "query",
          },
          {
            label: "主题与安全核验",
            value: "6 / 6",
            unit: "通过",
            note: "双主题对比度与安全头检查",
            id: "login",
          },
        ])}
        <Panel title="同版本基准对照 · 收益可追溯" extra={<Tag>v1.0.0</Tag>}>
          <Table
            pagination={false}
            rowKey="name"
            scroll={{ x: 550 }}
            columns={[
              { title: "对照项", dataIndex: "name" },
              { title: "隔离关闭", dataIndex: "before" },
              { title: "隔离开启", dataIndex: "after" },
            ]}
            dataSource={[
              {
                name: "核心功能验证",
                before: "3 轮 · 9/9",
                after: "3 轮 · 9/9",
              },
              {
                name: "专用缓存资源",
                before: "不创建独立命名空间",
                after: "9 个临时键 · 残留 0",
              },
              {
                name: "基线会话状态",
                before: "三轮均未变化",
                after: "三轮均未变化",
              },
              {
                name: "准备 / 执行 / 清理均值",
                before: "0.08 / 0.15 / 0.01 秒",
                after: "0.21 / 0.17 / 0.23 秒",
              },
            ]}
          />
          <div className="panel-foot">
            <span className="muted small">
              展示对照表格与证据抽屉联动模式；数据为模板示例值。
            </span>
            {proofButton("query")}
          </div>
        </Panel>
        <Note title="对照口径说明">
          两组通过率一致，差异体现在资源归属隔离与清理可追溯性，便于在工程报告中客观呈现引入治理后的开销与收益。
        </Note>
        {evList(["fault", "login", "admission"])}
      </>
    );
  }
  function sandboxPage() {
    const rounds = d.reference.sandbox.rounds.filter((r) =>
      sandboxGroup === "fault" ? r.fault : r.mode === sandboxGroup && !r.fault,
    );
    return (
      <>
        {metrics([
          {
            label: "正常六轮执行",
            value: "24 / 24",
            unit: "通过",
            note: "基线 / 隔离各三轮，每轮 4 条",
            id: "sandbox",
          },
          {
            label: "演练临时资源",
            value: "27",
            unit: "条全部清理",
            note: "正常 24 条 + 故障 3 条",
            id: "sandbox",
          },
          {
            label: "基线数据记录",
            value: "8",
            unit: "条保持不变",
            note: "执行前后独立回读核对",
            id: "sandbox",
          },
        ])}
        <Panel
          title="逐轮演练记录"
          extra={proofLink("sandbox", "演练回执 · 站内归档")}
        >
          <Segmented
            value={sandboxGroup}
            onChange={(v) => setSandboxGroup(String(v))}
            options={[
              { label: "基线三轮", value: "baseline" },
              { label: "隔离三轮", value: "isolation" },
              { label: "受控故障", value: "fault" },
            ]}
          />
          <Table
            rowKey="name"
            className="round-table"
            pagination={false}
            scroll={{ x: 550 }}
            dataSource={rounds}
            columns={[
              {
                title: "运行场景",
                render: (_, r: SandboxRound) =>
                  r.fault
                    ? ({
                        setup: "初始化中断",
                        assertion: "业务断言失败",
                        readback: "框架回读异常",
                      }[r.fault] ?? r.fault)
                    : ["正序 · 第一轮", "倒序 · 第二轮", "正序 · 第三轮"][
                        Number(r.name.slice(-1)) - 1
                      ],
              },
              {
                title: "实际结果",
                render: (_, r: SandboxRound) => (
                  <Badge>
                    {r.fault
                      ? "预期失败 · 退出 1"
                      : `${r.execution.passed} / 4 通过`}
                  </Badge>
                ),
              },
              {
                title: "创建 / 残留",
                render: (_, r: SandboxRound) =>
                  `${r.readback.created_ids.length} / ${r.readback.residual_ids.length}`,
              },
              {
                title: "记录",
                render: (_, r: SandboxRound) => (
                  <Button
                    type="link"
                    size="small"
                    onClick={() => setRawKey("sandbox-" + r.name)}
                  >
                    查看摘录 <CodeOutlined />
                  </Button>
                ),
              },
            ]}
          />
          <p className="boundary-line">
            {sandboxGroup === "fault"
              ? "三类受控故障按预期保留失败退出状态，不混入正常通过率统计。"
              : "每轮独立隔离与清理，残留数为 0，基线数据保持不变。"}
          </p>
        </Panel>
        <div className="split-grid">
          <Note title="资源隔离与清理原则">
            仅清理当前演练批次创建的临时 ID，并在清理后执行一次独立回读确认。
          </Note>
          <Note title="模板交互提示" amber>
            点击表格右侧“查看摘录”可弹出只读 JSON 数据模态框；点击顶部标签可切换不同分组。
          </Note>
        </div>
      </>
    );
  }
  function governancePage() {
    const content =
      admission === "合格样例"
        ? [
            "静态与规范检查放行",
            "accepted · 退出 0",
            "自动项通过；具体业务契约与边界断言仍需人工复核。",
            "pass",
          ]
        : admission === "缺断言样例"
          ? [
              "缺少关键校验，拦截执行",
              "blocked · 退出 1",
              "在准入阶段直接拦截，不进入后续执行队列，并保留检查记录。",
              "blocked",
            ]
          : [
              "静态通过，语义复核退回",
              "原稿未执行",
              "发现边界条件配置与目标环境不一致，退回修订并保留原因记录。",
              "chain",
            ];
    return (
      <div className="split-grid">
        <Panel title="准入检查与状态切换">
          <div className="rule-list">
            {[
              "语法 / 空占位",
              "依赖规范",
              "校验断言",
              "凭据 / 清理风险",
              "元信息完整度",
            ].map((x) => (
              <span key={x}>{x}</span>
            ))}
          </div>
          <Tabs
            activeKey={admission}
            onChange={setAdmission}
            items={["合格样例", "缺断言样例", "语义退回"].map((x) => ({
              key: x,
              label: x,
            }))}
          />
          <div className="admission-state">
            <Badge>{content[1]}</Badge>
            <h3>{content[0]}</h3>
            <p>{content[2]}</p>
            {proofLink(content[3], "查看样例文件")}
            {proofButton("ai", "查看复核说明")}
          </div>
        </Panel>
        <Panel title="六类工程资产 · 同一批次绑定" extra={proofButton("assets")}>
          <div className="asset-grid">
            {[
              ["需求规格", "PLAT-101 · r12"],
              ["核对用例", "CASE-001 / 002 / 003"],
              ["配置快照", "3 份当前版本"],
              ["业务模块", "portal-core"],
              ["代码版本", "a1b2c3d4e"],
              ["执行批次", "Run #12"],
            ].map(([t, v]) => (
              <button key={t} onClick={() => showEvidence("assets")}>
                <span>{t}</span>
                <strong>{v}</strong>
              </button>
            ))}
          </div>
          <Note title="上游变更自动失效机制">
            当需求版本或代码哈希发生变更时，旧批次绑定自动标记待复核并拒绝误触发。
          </Note>
        </Panel>
        <div className="full-width">
          <Note title="自动化检查与人工复核边界">
            自动化检查负责拦截语法、凭据泄露和显式缺失问题；语义准确性与发布风险评估仍由人工复核签收。
          </Note>
        </div>
      </div>
    );
  }
  const stages = [
    [
      "需求与规格",
      "r12",
      "锁定确认版本的输入范围",
      "通过唯一版本号关联需求规格与核对条目，确保全链路输入一致。",
      "assets",
    ],
    [
      "范围评估",
      "3 / 3",
      "识别可自动化覆盖的节点",
      "基于规则与能力清单评估可执行范围，保留需人工核对的边界项。",
      "report",
    ],
    [
      "配置生成",
      "3 份",
      "生成标准化的执行描述",
      "按模板约束生成配置并保留修订历史，便于对比变更前后的差异。",
      "pass",
    ],
    [
      "准入绑定",
      "3 / 3",
      "静态检查与版本号绑定",
      "校验无凭据风险与结构完整后，绑定至当前仓库提交哈希。",
      "pass",
    ],
    [
      "调度执行",
      "#12",
      "触发独立沙盒执行批次",
      "在隔离环境下完成全部节点执行，耗时 42.6 秒，记录完整控制台摘要。",
      "chain",
    ],
    [
      "结果回收",
      "3 通过",
      "回收状态、报告与清理证明",
      "失败、异常与残留均归零，最终汇总为结构化报告并在门户内可查。",
      "chain",
    ],
  ];
  function pipeline() {
    return (
      <>
        <Panel
          title="全链路交互回放 · 6 节点步进器"
          extra={
            <Tag color="green" variant="filled">
              已验证的示例快照
            </Tag>
          }
        >
          <div className="chain-meta">
            <span>PLAT-101 · r12</span>
            <span>a1b2c3d4e</span>
            <span>staging-example</span>
            <span>只读回放</span>
          </div>
          <div className="chain-steps">
            {stages.map(([label, value], i) => (
              <button
                key={label}
                aria-pressed={i === step}
                onClick={() => setStep(i)}
              >
                <span>
                  0{i + 1} <CheckCircleOutlined />
                </span>
                <p>{label}</p>
                <strong>{value}</strong>
              </button>
            ))}
          </div>
          <div className="stage-detail" key={step}>
            <span className="eyebrow">
              STAGE 0{step + 1} / {stages[step][0]}
            </span>
            <h3>{stages[step][2]}</h3>
            <p>{stages[step][3]}</p>
            <div className="stage-actions">
              {proofLink(stages[step][4], "查看关联产物")}
              <Button size="small" onClick={() => setStep((step + 1) % 6)}>
                下一节点 <ArrowRightOutlined />
              </Button>
            </div>
          </div>
          <div className="execution-result">
            <span>
              <i /> SUCCESS
            </span>
            <div>
              通过 <b>3</b>
            </div>
            <div>
              失败 <b>0</b>
            </div>
            <div>
              异常 <b>0</b>
            </div>
            <div>
              跳过 <b>0</b>
            </div>
            <div>
              未执行 <b>0</b>
            </div>
            <Button type="link" onClick={() => setRawKey("chain")}>
              批次 JSON <CodeOutlined />
            </Button>
          </div>
        </Panel>
        <div className="split-grid">
          <Note title="步进器交互设计">
            点击上方任意阶段卡片可高亮流光边框并平滑切换详情面板；“批次 JSON”支持只读弹窗查看完整数据结构。
          </Note>
          <Note title="扩展建议" amber>
            在实际项目中可将 `stages` 与 `/api/showcase` 数据源绑定，实现真实流水线节点状态的实时渲染。
          </Note>
        </div>
        {evList(["assets", "ai"])}
      </>
    );
  }
  function closing() {
    return (
      <>
        <div className="conclusion">
          <span className="eyebrow">SUMMARY / 阶段结论模板</span>
          <h2>
            架构底座已就绪，
            <br />
            可持续扩展业务模块。
          </h2>
          <p>
            本模板完整保留了双主题设计系统、Canvas 动态背景、状态保持路由、7 章演示模式与材料工作区。
            <br />
            只需替换 `backend/data/*.json` 与 `backend/artifacts/` 内的快照内容，即可快速上线面向团队的工程展示门户。
          </p>
          <div className="inline-links">
            <button
              className="text-link"
              onClick={() => navigate("m1/follow-up")}
            >
              遗留事项与行动计划 <ArrowRightOutlined />
            </button>
            {sourceLink("arch", "阅读门户技术架构说明")}
            {proofLink("report", "查看自检报告示例")}
          </div>
        </div>
        <div className="next-grid">
          {[
            [
              "替换数据源",
              "编辑 backend/data/showcase.json 与 acceptance.json，即可定制路线图、指标与核对清单。",
            ],
            [
              "定制视觉主题",
              "调整 src/styles.css 顶部的浅色/深色 CSS Token 与 ParticleField 调色板数组。",
            ],
            [
              "部署与归档",
              "使用 Dockerfile 与 compose.yaml 一键部署，搭配 materials_transfer.py 备份本地材料库。",
            ],
          ].map(([t, v]) => (
            <article key={t}>
              <span className="label">{t}</span>
              <p>{v}</p>
            </article>
          ))}
        </div>
        <h3>支撑材料与示例</h3>
        <p className="muted small">
          点击下方任意证据卡片可打开右侧滑出抽屉，查看详细指标与关联文档。
        </p>
        {evList(["regression", "metrics", "ai"])}
      </>
    );
  }
  function weeksPage() {
    const w = reviewWeeks.find((x) => String(x.id) === week) ?? reviewWeeks[0];
    return (
      <>
        <Heading
          eyebrow="WEEKLY REVIEW / 周度推进目录"
          title="12 周迭代节点与复盘记录"
          description="按三个阶段拆分周度目录；第 1–4 周为已归档示例，第 5–12 周保留阶段计划模板。"
        />
        <div className="week-directory">
          {d.phases.map((phase) => {
            const weeks = reviewWeeks.filter(
              (item) => item.id > (phase.id - 1) * 4 && item.id <= phase.id * 4,
            );
            return (
              <section className="week-directory-group" key={phase.id}>
                <div className="week-directory-heading">
                  <div className="week-directory-title">
                    <span className="week-directory-index">0{phase.id}</span>
                    <div>
                      <strong>
                        第 {phase.id} 阶段 · {phase.title}
                      </strong>
                      <small>{phase.range}</small>
                    </div>
                  </div>
                  <em
                    className={
                      "week-directory-status " +
                      (phase.status === "当前阶段"
                        ? "current"
                        : phase.status === "已完成"
                          ? "completed"
                          : "planned")
                    }
                  >
                    {phase.status === "当前阶段"
                      ? "进行中"
                      : phase.status === "已完成"
                        ? "已完成"
                        : "阶段计划"}
                  </em>
                </div>
                <div className="week-selector">
                  {weeks.map((w) => (
                    <button
                      key={w.id}
                      className={week === String(w.id) ? "active" : ""}
                      onClick={() => setWeek(String(w.id))}
                    >
                      <span>WEEK {String(w.id).padStart(2, "0")}</span>
                      <strong>{w.title}</strong>
                      <small>{w.range}</small>
                      <em className={`week-state ${w.status}`}>
                        {w.status === "recorded" ? "已归档" : "阶段计划"}
                      </em>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
        <Panel
          title={`第 ${w.id} 周 · ${w.title}`}
          extra={sourceLink(w.sourceId, "查看关联文档")}
        >
          <div className="week-detail">
            <div>
              <span className="label">原计划</span>
              <p>{w.plan}</p>
            </div>
            <div>
              <span className="label">阶段落实</span>
              <p>{w.result}</p>
            </div>
            <div>
              <span className="label">偏差与优化</span>
              <p>{w.deviation}</p>
            </div>
          </div>
        </Panel>
      </>
    );
  }
  function phasePage(id: number, showWeeks: boolean) {
    const p = d.phases[id - 1];
    return (
      <>
        <Heading
          eyebrow={`PHASE 0${id} / ${p.status === "当前阶段" ? "当前阶段进行中" : "后续阶段计划"}`}
          title={`第 ${id} 阶段 · 指标完成情况`}
          description={
            showWeeks ? p.goal : "先核对本阶段约定指标，再展开周度安排。"
          }
        />
        {p.status === "当前阶段" && (
          <div className="review-entry">
            <div>
              <strong>上一阶段遗留已转入本阶段跟踪</strong>
              <p>包含欠项闭环、团队演示、流水线三态演练与双入口契约对齐。</p>
            </div>
            <button
              className="text-link"
              onClick={() => navigate("m1/follow-up")}
            >
              查看关闭计划 <ArrowRightOutlined />
            </button>
          </div>
        )}
        {!showWeeks && <AcceptanceDashboard data={d.acceptance} month={id} />}
        <details
          className="acceptance-supporting"
          open={showWeeks}
          key={`${id}-${showWeeks}`}
        >
          <summary>展开阶段目标与周度计划</summary>
          <div className="acceptance-supporting-content">
            <Note
              title={
                p.status === "当前阶段"
                  ? "阶段进行中 · 按实际产出补充"
                  : "规划阶段 · 尚未计入已完成成果"
              }
            >
              本页保留三阶段路线图中的目标与周度占位。进入对应周次后，可直接点击卡片底部按钮为该周补充材料。
            </Note>
            {!showWeeks && (
              <div className="phase-goal-block">
                <span>0{id}</span>
                <div>
                  <h2>{p.subtitle}</h2>
                  <p>{p.range}</p>
                  {sourceLink("plan", "查看完整路线图")}
                </div>
              </div>
            )}
            <div className="plan-weeks">
              {p.weeks.map((w, i) => (
                <Panel key={w.range}>
                  <span className="plan-week-number">
                    W{String((id - 1) * 4 + i + 1).padStart(2, "0")}
                  </span>
                  <span className="label">{w.range}</span>
                  <h2>{w.title}</h2>
                  <p>{w.description}</p>
                  <Button
                    size="small"
                    icon={<PlusOutlined />}
                    onClick={() => {
                      openMaterial();
                      form.setFieldsValue({
                        month: id,
                        week: (id - 1) * 4 + i + 1,
                        track: id === 2 ? "研发效能" : "阶段复盘",
                      });
                    }}
                  >
                    补充本周材料
                  </Button>
                </Panel>
              ))}
            </div>
            <div className="panel-foot">
              <Button
                onClick={() => {
                  setFilter(String(id));
                  navigate("materials");
                }}
              >
                查看本阶段材料 <ArrowRightOutlined />
              </Button>
              <span className="muted">按实际进展持续补充文档与回执。</span>
            </div>
          </div>
        </details>
      </>
    );
  }
  function materialsPage() {
    if (libraryTab === "artifacts" || route.startsWith("materials/"))
      return (
        <MaterialWorkspace
          data={d}
          selectedId={artifactId}
          onOpen={setArtifactId}
          onReturn={
            navigation.canGoBack ? navigation.back : () => navigate("materials")
          }
          returnLabel={navigation.canGoBack ? "返回上一页" : "返回材料目录"}
          returnDisabled={!navigation.canGoBack && !artifactId}
          onManage={() => {
            setLibraryTab("materials");
            navigate("materials", true);
          }}
          onDeliverables={() => {
            setLibraryTab("deliverables");
            navigate("materials", true);
          }}
        />
      );
    const q = libraryQuery.toLowerCase();
    const filtered = materials.filter(
      (m) =>
        (filter === "all" || m.month === Number(filter)) &&
        (m.title + " " + m.summary + " " + m.track).toLowerCase().includes(q),
    );
    const sources = d.sources.filter((s) =>
      (s.title + s.note + s.kind).toLowerCase().includes(q),
    );
    const deliverables = d.deliverables.filter((x) =>
      (x.title + x.category + x.status).toLowerCase().includes(q),
    );
    return (
      <>
        <Heading
          eyebrow="KNOWLEDGE & EVIDENCE / 持续归档"
          title="材料资产库与增量归档"
          description="集中浏览内置示例产物、本地 SQLite 新增材料及里程碑交付清单。"
        />
        <div className="library-toolbar">
          <Input
            prefix={<SearchOutlined />}
            placeholder="搜索标题、分类或说明"
            value={libraryQuery}
            onChange={(e) => setLibraryQuery(e.target.value)}
            allowClear
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => openMaterial()}
          >
            添加材料
          </Button>
        </div>
        <Tabs
          activeKey={libraryTab}
          onChange={(value) => {
            setLibraryTab(value);
            navigate("materials", true);
          }}
          items={[
            {
              key: "artifacts",
              label: `内置产物 · ${(d.artifacts ?? []).length}`,
              children: (
                <ArtifactLibrary
                  artifacts={d.artifacts ?? []}
                  query={libraryQuery}
                  month={filter}
                  onMonthChange={setFilter}
                  onOpen={setArtifactId}
                />
              ),
            },
            {
              key: "materials",
              label: `补充材料 · ${materials.length}`,
              children: (
                <>
                  <div className="material-filters">
                    <Segmented
                      value={filter}
                      onChange={(v) => setFilter(String(v))}
                      options={[
                        { label: "全部阶段", value: "all" },
                        { label: "第一阶段", value: "1" },
                        { label: "第二阶段", value: "2" },
                        { label: "第三阶段", value: "3" },
                      ]}
                    />
                  </div>
                  {materialError ? (
                    <Alert
                      type="error"
                      title={materialError}
                      action={<Button onClick={loadMaterials}>重试</Button>}
                    />
                  ) : filtered.length ? (
                    <div className="material-grid">
                      {filtered.map((m) => (
                        <Panel key={m.id}>
                          <div className="material-card-head">
                            <Tag>PHASE 0{m.month}</Tag>
                            <span className="small muted">
                              {m.week ? `第 ${m.week} 周` : m.track}
                            </span>
                          </div>
                          <h3>{m.title}</h3>
                          <p>{m.summary || "暂无补充说明"}</p>
                          <div className="panel-foot">
                            {m.url && (
                              <button
                                className="text-link"
                                onClick={() => setReferenceUrl(m.url!)}
                              >
                                查看链接 <LinkOutlined />
                              </button>
                            )}
                            {m.file_url && (
                              <a href={m.file_url} download title={m.file_name}>
                                下载附件 <ArrowDownOutlined />
                              </a>
                            )}
                            <Button
                              type="link"
                              size="small"
                              onClick={() => openMaterial(m)}
                            >
                              编辑归档
                            </Button>
                          </div>
                        </Panel>
                      ))}
                    </div>
                  ) : (
                    <Panel>
                      <Empty
                        description={
                          materials.length
                            ? "没有符合条件的材料"
                            : "从这里补充下一份阶段材料"
                        }
                      >
                        <Button onClick={() => openMaterial()}>
                          添加链接、说明或附件
                        </Button>
                      </Empty>
                    </Panel>
                  )}
                </>
              ),
            },
            {
              key: "sources",
              label: `参考索引 · ${d.sources.length}`,
              children: (
                <div className="sources-list">
                  {sources.map((s) => (
                    <Panel key={s.id}>
                      <div className="source-row">
                        <span className="evidence-symbol">
                          <FileTextOutlined />
                        </span>
                        <div>
                          <h3>{s.title}</h3>
                          <p>{s.note}</p>
                        </div>
                        <Tag>{s.kind}</Tag>
                        {sourceLink(s.id, "打开")}
                      </div>
                    </Panel>
                  ))}
                </div>
              ),
            },
            {
              key: "deliverables",
              label: `里程碑清单 · ${deliverables.length} 项`,
              children: (
                <>
                  <AcceptanceDashboard data={d.acceptance} />
                  <details className="acceptance-supporting" open>
                    <summary>工程交付物归档台账 · {deliverables.length} 项</summary>
                    <Panel>
                      <Table
                        rowKey="id"
                        pagination={false}
                        scroll={{ x: 1050 }}
                        dataSource={deliverables}
                        columns={[
                          { title: "模块", dataIndex: "category", width: 110 },
                          {
                            title: "交付物名称",
                            dataIndex: "title",
                            render: (t: string, r: Deliverable) => (
                              <div>
                                <strong>{t}</strong>
                                <p className="small muted">{r.note}</p>
                              </div>
                            ),
                          },
                          {
                            title: "归档状态",
                            dataIndex: "status",
                            width: 120,
                            render: (s: string) => <Badge>{s}</Badge>,
                          },
                          { title: "计划节点", dataIndex: "date", width: 180 },
                          {
                            title: "关联证据",
                            width: 260,
                            render: (_, r: Deliverable) => (
                              <Space
                                direction="vertical"
                                size={2}
                                className="deliverable-artifact-links"
                              >
                                {r.evidenceId &&
                                  proofButton(r.evidenceId, "验证记录")}
                                {(r.artifactIds ?? []).map((id) => (
                                  <Button
                                    key={id}
                                    type="link"
                                    size="small"
                                    onClick={() => setArtifactId(id)}
                                  >
                                    {(d.artifacts ?? []).find(
                                      (a) => a.id === id,
                                    )?.title ?? id}
                                  </Button>
                                ))}
                                {!r.evidenceId && !r.artifactIds?.length && (
                                  <span className="muted">待补充</span>
                                )}
                              </Space>
                            ),
                          },
                        ]}
                      />
                    </Panel>
                  </details>
                </>
              ),
            },
          ]}
        />
      </>
    );
  }
  function RelatedArtifacts() {
    const chapterEvidence: Record<string, string[]> = {
      "m1/goals": ["regression", "pipeline"],
      "m1/alignment": ["regression", "pipeline"],
      "m1/framework": ["query", "login"],
      "m1/sandbox": ["sandbox", "fault"],
      "m1/governance": ["admission", "assets"],
      "m1/pipeline": ["pipeline", "ai"],
      "m1/closing": ["regression", "pipeline"],
    };
    const selected = (d.artifacts ?? [])
      .filter((a) =>
        route === "weeks"
          ? a.week === Number(week)
          : route.startsWith("m2") || route.startsWith("m3")
            ? a.id === "milestone-plan"
            : a.evidenceIds.some((id) =>
                (chapterEvidence[route] ?? []).includes(id),
              ) && a.kind === "markdown",
      )
      .slice(0, 4);
    return selected.length ? (
      <Panel
        className="related-artifacts"
        title="关联示例产物"
        extra={
          <Button
            type="link"
            onClick={() => {
              setLibraryTab("artifacts");
              navigate("materials");
            }}
          >
            全部产物 <ArrowRightOutlined />
          </Button>
        }
      >
        <div className="related-artifact-list">
          {selected.map((a) => (
            <button key={a.id} onClick={() => setArtifactId(a.id)}>
              <FileTextOutlined />
              <span>
                <strong>{a.title}</strong>
                <small>
                  {a.status} · {a.sourceRevision?.slice(0, 12) ?? a.snapshotDate}
                </small>
              </span>
              <ArrowRightOutlined />
            </button>
          ))}
        </div>
      </Panel>
    ) : null;
  }
  const sectionViews: Record<string, () => ReactNode> = {
    goals,
    alignment,
    framework,
    sandbox: sandboxPage,
    governance: governancePage,
    pipeline,
    closing,
  };
  const chapter = chapters.find((c) => route === "m1/" + c[0]);
  const meetingMatch = /^m([123])\/(meeting|follow-up)$/.exec(route);
  const meetingMonth = meetingMatch ? Number(meetingMatch[1]) : undefined;
  const meetingSection =
    meetingMatch?.[2] === "meeting" ? "summary" : "follow-up";
  const currentPhase =
    d.phases.find((p) => p.status === "当前阶段") ?? d.phases[0];
  const phaseStatusLabel = (status: string) =>
    status === "当前阶段" ? "进行中" : status;
  const title =
    route === "overview"
      ? "门户总览"
      : chapter
        ? chapter[1]
        : meetingMonth
          ? `第 ${meetingMonth} 阶段 / ${meetingSection === "summary" ? "会议总结" : "遗留事项"}`
          : route.startsWith("m2")
            ? "第二阶段"
            : route.startsWith("m3")
              ? "第三阶段"
              : route === "weeks"
                ? "周度推进"
                : "材料与证据";
  const activeRoute = present ? "m1/" + chapters[slide][0] : route;
  const sidebar = (
    <>
      <button
        className="brand"
        onClick={() => navigate("overview")}
        aria-label="返回门户总览"
      >
        <span className="brand-mark">
          <span />
          <span />
          <span />
        </span>
        <span className="brand-copy">
          <strong>
            PLATFORM<span> / </span>
          </strong>
          <small>工程门户模板</small>
        </span>
      </button>
      <div className="sidebar-scroll">
        <div className="nav-label">
          工作空间 <span>WORKSPACE</span>
        </div>
        <button
          className={"nav-root " + (activeRoute === "overview" ? "active" : "")}
          onClick={() => navigate("overview")}
          aria-label="门户总览"
          aria-current={activeRoute === "overview" ? "page" : undefined}
        >
          <AppstoreOutlined />
          <span>门户总览</span>
          <span className="nav-overview-dot" />
        </button>
        <div className="nav-label route-label">
          阶段路线 <span>ROADMAP</span>
        </div>
        {d.phases.map((p) => {
          const active = activeRoute.startsWith(`m${p.id}/`);
          return (
            <div className={"nav-phase phase-" + p.id} key={p.id}>
              <button
                className={"phase-nav-root " + (active ? "active" : "")}
                onClick={() => navigate(`m${p.id}/goals`)}
                aria-label={`第${p.id}阶段：${p.title}，${phaseStatusLabel(p.status)}`}
                aria-current={
                  activeRoute === `m${p.id}/goals` ? "page" : undefined
                }
              >
                <span className="nav-month-number">0{p.id}</span>
                <span className="nav-month-copy">
                  <strong>第 {["一", "二", "三"][p.id - 1]} 阶段</strong>
                  <small>{p.title}</small>
                  <em
                    className={`nav-phase-status phase-status-${p.status === "已完成" ? "done" : p.status === "当前阶段" ? "current" : "plan"}`}
                  >
                    {phaseStatusLabel(p.status)}
                  </em>
                </span>
                {p.status === "当前阶段" && <i className="nav-live-dot" />}
                {active ? (
                  <DownOutlined className="nav-phase-chevron" />
                ) : (
                  <RightOutlined className="nav-phase-chevron" />
                )}
              </button>
              {active && (
                <nav
                  className="nav-month-children"
                  aria-label={`第${p.id}阶段二级导航`}
                >
                  {[
                    {
                      key: "meeting",
                      label: "会议总结",
                      icon: <FileTextOutlined />,
                    },
                    {
                      key: "follow-up",
                      label: "遗留事项",
                      icon: <FlagOutlined />,
                    },
                  ].map((item) => {
                    const childRoute = `m${p.id}/${item.key}`;
                    return (
                      <button
                        key={item.key}
                        className={activeRoute === childRoute ? "active" : ""}
                        onClick={() => navigate(childRoute)}
                        aria-label={`第${p.id}阶段：${item.label}`}
                        aria-current={
                          activeRoute === childRoute ? "page" : undefined
                        }
                        title={`第 ${p.id} 阶段 · ${item.label}`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>
              )}
            </div>
          );
        })}
        <div className="nav-divider" />
        <button
          className={"nav-root " + (activeRoute === "weeks" ? "active" : "")}
          onClick={() => navigate("weeks")}
          aria-label="周度复盘"
        >
          <CalendarOutlined />
          <span>周度复盘</span>
        </button>
        <button
          className={
            "nav-root " + (activeRoute.startsWith("materials") ? "active" : "")
          }
          onClick={() => {
            setLibraryTab("artifacts");
            navigate("materials");
          }}
          aria-label="材料资产库"
        >
          <FolderOpenOutlined />
          <span>材料资产库</span>
          <small className="nav-count">
            {(d.artifacts ?? []).filter((a) => !a.libraryHidden).length +
              materials.length}
          </small>
        </button>
      </div>
      <div className="sidebar-bottom">
        <button
          className="sidebar-add"
          onClick={() => openMaterial()}
          aria-label="添加材料"
        >
          <PlusOutlined />
          <span>添加阶段材料</span>
        </button>
        <div className="sidebar-foot">
          <span className="avatar">P</span>
          <div>
            <strong>{d.meta.name}</strong>
            <p>{d.meta.role}</p>
          </div>
          <span className="profile-dot" />
        </div>
      </div>
    </>
  );
  function main() {
    if (route === "overview") return overview();
    if (meetingMonth && route !== "m1/follow-up")
      return (
        <MonthlyMeetingPage
          phase={d.phases[meetingMonth - 1]}
          section={meetingSection}
          navigate={navigate}
          openArtifact={setArtifactId}
          reportId={d.materialArchive?.summaryHtmlId ?? "arch-overview"}
        />
      );
    if (route === "m1/follow-up")
      return (
        <FollowUpPage
          navigate={navigate}
          acceptance={d.acceptance}
          openArtifact={setArtifactId}
          progressMaterials={materials}
          openProgress={(materialTitle) => {
            setLibraryTab("materials");
            setLibraryQuery(materialTitle);
            setFilter("all");
            navigate("materials");
          }}
          addProgress={(id, itemTitle) => {
            openMaterial();
            const templates: Record<string, string> = {
              "01": "对应清单项：\n实际处理与复验：\n评审人及结论：\n证据、版本与日期：\n关闭状态及下一步：",
              "02": "演示日期与参与人：\n示例场景与版本：\n操作卡验证结果：\n问题与反馈：",
              "03": "流水线 / 版本 / 环境：\n触发节点与 run_id：\n三态演练结果：\n门禁确认结论：",
              "04": "任务版本及 task_id：\nWeb -> CLI 触发验证：\nCLI -> Web 回执验证：\n幂等与越权拦截结果：",
              "05": "访谈角色与人数：\n对照任务范围：\n引入前后总耗时对比：\n反馈与优化建议：",
            };
            form.setFieldsValue({
              month: 2,
              track: "阶段复盘",
              title: `遗留项 ${id} · ${itemTitle}`,
              summary: templates[id],
            });
          }}
        />
      );
    if (chapter)
      return (
        <>
          <Heading
            eyebrow={`PHASE 01 / ${String(chapters.indexOf(chapter) + 1).padStart(2, "0")} · ${chapter[1]}`}
            title={
              {
                goals: "第一阶段 · 架构目标与能力底座",
                alignment: "两条主线与能力矩阵逐项核对",
                framework: "基准回归与隔离模式对照",
                sandbox: "多轮沙盒演练与受控故障保留",
                governance: "准入规则检查与资产版本绑定",
                pipeline: "六节点全链路步进与结果回收",
                closing: "第一阶段复盘与模板使用指引",
              }[chapter[0]]!
            }
            description={chapter[2]}
          />
          {sectionViews[chapter[0]]()}
        </>
      );
    if (route.startsWith("m2")) return phasePage(2, route.endsWith("weeks"));
    if (route.startsWith("m3")) return phasePage(3, route.endsWith("weeks"));
    if (route === "weeks") return weeksPage();
    return materialsPage();
  }
  const raw = d.reference.records[rawKey];
  const matchedArtifacts = (d.artifacts ?? []).filter(
    (a) =>
      (!a.libraryHidden || query.length > 1) &&
      (
        a.title +
        (a.originalTitle ?? "") +
        (a.originalName ?? "") +
        a.summary +
        a.track
      )
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const matchedEvidence = d.evidence.filter((e) =>
    (e.title + e.summary + e.category)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const matchedMaterials = materials.filter((m) =>
    (m.title + m.summary).toLowerCase().includes(query.toLowerCase()),
  );
  const matchedFollowUp =
    "第一阶段 遗留事项 关闭计划 团队演示 发布流水 Web CLI 对比"
      .toLowerCase()
      .includes(query.toLowerCase());
  const matchedMeetingSummary =
    "第一阶段 会议总结 评审结论 后续安排"
      .toLowerCase()
      .includes(query.toLowerCase());
  return (
    <PageStateContext.Provider value={navigation.key}>
      <MaterialTitlesContext.Provider
        value={Object.fromEntries(
          d.artifacts.map((item) => [item.id, item.title]),
        )}
      >
        {contextHolder}
        <ReferenceDialog
          url={referenceUrl}
          onClose={() => setReferenceUrl("")}
        />
        <TechBackdrop theme={theme} palette={palette} />
        <a
          className="skip-link"
          href="#main-content"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById("main-content")?.focus();
          }}
        >
          跳到正文
        </a>
        <aside className="sidebar">{sidebar}</aside>
        <div className="workspace">
          <header className="toolbar">
            <div className="breadcrumb">
              <button
                className="global-back"
                onClick={navigation.back}
                disabled={!navigation.canGoBack}
                aria-label="返回上一页"
              >
                <ArrowLeftOutlined />
                <span>返回</span>
              </button>
              <span className="breadcrumb-brand">PLATFORM</span>
              <b>/</b>
              <strong>{title}</strong>
              <span className="toolbar-phase">
                第 {["一", "二", "三"][currentPhase.id - 1]} 阶段 ·{" "}
                {phaseStatusLabel(currentPhase.status)}
              </span>
            </div>
            <Space>
              <button
                className="search-trigger"
                aria-label="搜索材料与证据"
                onClick={() => setSearchOpen(true)}
              >
                <SearchOutlined />
                <span>搜索材料与证据</span>
                <kbd>⌘ K</kbd>
              </button>
              <ThemeSwitch />
              <Button
                icon={<FileTextOutlined />}
                className="pdf-trigger"
                aria-label="查看架构文档"
                onClick={() =>
                  setArtifactId(d.materialArchive?.summaryHtmlId ?? "arch-overview")
                }
              >
                架构文档
              </Button>
              <Button
                type="primary"
                icon={<PlayCircleOutlined />}
                aria-label="开始七章演示"
                onClick={() => {
                  setSlide(chapter ? chapters.indexOf(chapter) : 0);
                  setPresent(true);
                }}
              >
                演示
              </Button>
            </Space>
          </header>
          <main
            id="main-content"
            tabIndex={-1}
            className={
              "main " + (route.startsWith("materials") ? "materials-main" : "")
            }
            key={route.startsWith("materials") ? "materials" : route}
          >
            <div className="page-content">
              {(chapter || meetingMonth === 1) && (
                <nav className="chapter-tabs" aria-label="核心专题">
                  {(meetingMonth ? [["goals", "阶段成果"]] : chapters)
                    .concat([
                      ["meeting", "会议总结"],
                      ["follow-up", "遗留事项"],
                    ])
                    .map((c) => (
                      <button
                        key={c[0]}
                        className={route === "m1/" + c[0] ? "active" : ""}
                        onClick={() => navigate("m1/" + c[0])}
                      >
                        {c[1]}
                      </button>
                    ))}
                </nav>
              )}
              {(route.startsWith("m2/") || route.startsWith("m3/")) && (
                <nav className="chapter-tabs" aria-label="阶段导航">
                  {[
                    {
                      key: route.slice(0, 2) + "/goals",
                      label: "阶段目标与交付",
                    },
                    {
                      key: route.slice(0, 2) + "/weeks",
                      label: route.startsWith("m2")
                        ? "第 5–8 周计划"
                        : "第 9–12 周计划",
                    },
                    {
                      key: route.slice(0, 2) + "/meeting",
                      label: "会议总结",
                    },
                    {
                      key: route.slice(0, 2) + "/follow-up",
                      label: "遗留事项",
                    },
                  ].map((item) => (
                    <button
                      key={item.key}
                      className={route === item.key ? "active" : ""}
                      onClick={() => navigate(item.key)}
                    >
                      {item.label}
                    </button>
                  ))}
                </nav>
              )}
              {main()}
              {route !== "overview" && !route.startsWith("materials") && (
                <RelatedArtifacts />
              )}
              <footer className="page-footer">
                <span>Platform Studio · 可复用工程门户模板</span>
                <span>
                  示例快照 {d.meta.asOf} ·{" "}
                  <button
                    onClick={() =>
                      setArtifactId(
                        d.materialArchive?.summaryHtmlId ?? "arch-overview",
                      )
                    }
                  >
                    架构说明
                  </button>
                </span>
              </footer>
            </div>
          </main>
        </div>
        <Drawer
          title="证据详情"
          extra={
            <Button
              size="small"
              icon={<ArrowLeftOutlined />}
              onClick={() => setEvidence(undefined)}
            >
              返回原页面
            </Button>
          }
          open={!!evidence}
          onClose={() => setEvidence(undefined)}
          size={620}
        >
          <div className="proof-drawer">
            {evidence && (
              <>
                <div className="eyebrow">
                  {evidence.category} / {evidence.id.toUpperCase()}
                </div>
                <h2>{evidence.title}</h2>
                <div className="proof-tags">
                  <Badge>{evidence.status}</Badge>
                  {evidence.version && <Tag>{evidence.version}</Tag>}
                  {evidence.build && <Tag>{evidence.build}</Tag>}
                </div>
                <p className="proof-summary">{evidence.summary}</p>
                <div className="proof-metrics">
                  {evidence.metrics.map((m) => (
                    <span key={m}>{m}</span>
                  ))}
                </div>
                <ol className="proof-details">
                  {evidence.details.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ol>
                <div className="panel-foot">
                  {sourceLink(evidence.sourceId, "查看关联文档")}
                  {["regression", "assets", "pipeline"].includes(
                    evidence.id,
                  ) && (
                    <Button
                      onClick={() =>
                        setRawKey(
                          {
                            regression: "framework",
                            assets: "assets",
                            pipeline: "chain",
                          }[evidence.id]!,
                        )
                      }
                      icon={<CodeOutlined />}
                    >
                      原始摘录
                    </Button>
                  )}
                </div>
                {!!evidence.artifactIds?.length && (
                  <div className="proof-artifacts">
                    <span className="label">关联产物 · 可站内查阅</span>
                    {evidence.artifactIds.map((id) => (
                      <Button
                        key={id}
                        type="link"
                        onClick={() => setArtifactId(id)}
                      >
                        {(d.artifacts ?? []).find((a) => a.id === id)?.title ??
                          id}
                      </Button>
                    ))}
                  </div>
                )}
                <Note title="数据说明">
                  本抽屉展示基于 `/api/showcase` 快照的交互细节，实际接入业务时可直接替换为实时或归档证据源。
                </Note>
              </>
            )}
          </div>
        </Drawer>
        <Modal
          open={!!raw}
          onCancel={() => setRawKey("")}
          title={raw?.title}
          width={850}
          footer={
            <Space>
              <Button onClick={() => setRawKey("")}>返回原页面</Button>
              {raw && (
                <a href={raw.source} target="_blank" rel="noreferrer">
                  示例外部地址 <LinkOutlined />
                </a>
              )}
            </Space>
          }
        >
          <p className="small muted">只读 JSON 数据摘录示例</p>
          <pre className="raw-json">
            {raw && JSON.stringify(raw.data, null, 2)}
          </pre>
        </Modal>
        <Modal
          title={pdf?.title}
          open={!!pdf}
          onCancel={() => setPdf(undefined)}
          width={1100}
          footer={
            <Space>
              <Button onClick={() => setPdf(undefined)}>返回原页面</Button>
              {pdf && (
                <a href={pdf.url} target="_blank" rel="noreferrer">
                  在新窗口打开 <LinkOutlined />
                </a>
              )}
            </Space>
          }
          destroyOnHidden
        >
          {pdf && (
            <iframe title={pdf.title} src={pdf.url} className="pdf-frame" />
          )}
        </Modal>
        <Modal
          title="搜索材料与证据"
          open={searchOpen}
          onCancel={() => setSearchOpen(false)}
          footer={
            <Button onClick={() => setSearchOpen(false)}>返回原页面</Button>
          }
        >
          <Input
            autoFocus
            prefix={<SearchOutlined />}
            placeholder="输入关键词，如：架构、双主题、沙盒、门禁"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            allowClear
          />
          <div className="search-results">
            {matchedMeetingSummary && (
              <button
                onClick={() => {
                  setSearchOpen(false);
                  navigate("m1/meeting");
                }}
              >
                <FileTextOutlined />
                <span>
                  <strong>第一阶段 · 会议总结</strong>
                  <small>阶段评审纪要模板</small>
                </span>
                <ArrowRightOutlined />
              </button>
            )}
            {matchedFollowUp && (
              <button
                onClick={() => {
                  setSearchOpen(false);
                  navigate("m1/follow-up");
                }}
              >
                <FlagOutlined />
                <span>
                  <strong>第一阶段 · 遗留事项</strong>
                  <small>行动清单与 5 步协同流模板</small>
                </span>
                <ArrowRightOutlined />
              </button>
            )}
            <span className="label">内置产物 · {matchedArtifacts.length}</span>
            {matchedArtifacts.map((a) => (
              <button
                key={a.id}
                onClick={() => {
                  setSearchOpen(false);
                  setArtifactId(a.id);
                }}
              >
                <FileTextOutlined />
                <span>
                  <strong>{a.title}</strong>
                  <small>
                    {a.track} · {a.category}
                  </small>
                </span>
                <ArrowRightOutlined />
              </button>
            ))}
            <span className="label">证据卡片 · {matchedEvidence.length}</span>
            {matchedEvidence.map((e) => (
              <button
                key={e.id}
                onClick={() => {
                  setSearchOpen(false);
                  showEvidence(e.id);
                }}
              >
                <FileTextOutlined />
                <span>
                  <strong>{e.title}</strong>
                  <small>{e.category}</small>
                </span>
                <ArrowRightOutlined />
              </button>
            ))}
            {matchedMaterials.length > 0 && (
              <span className="label">补充材料</span>
            )}
            {matchedMaterials.map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  setSearchOpen(false);
                  setLibraryTab("materials");
                  setLibraryQuery(m.title);
                  navigate("materials");
                }}
              >
                <FolderOpenOutlined />
                {m.title}
                <ArrowRightOutlined />
              </button>
            ))}
            {!matchedArtifacts.length &&
              !matchedEvidence.length &&
              !matchedMaterials.length &&
              !matchedFollowUp && <Empty description="没有匹配的成果或材料" />}
          </div>
        </Modal>
        <Modal
          title={editing ? "编辑材料归档" : "添加阶段材料"}
          open={editing !== undefined}
          onCancel={() => setEditing(undefined)}
          onOk={saveMaterial}
          confirmLoading={saving}
          okText="保存材料"
          forceRender
        >
          <Form layout="vertical" form={form}>
            <Form.Item
              label="材料标题"
              name="title"
              rules={[
                { required: true, message: "请填写材料标题" },
                { max: 200, message: "标题不超过 200 字" },
              ]}
            >
              <Input
                placeholder="例如：第 5 周流水线接入记录"
                maxLength={200}
              />
            </Form.Item>
            <div className="form-grid">
              <Form.Item
                label="所属阶段"
                name="month"
                rules={[{ required: true }]}
              >
                <Select
                  options={[1, 2, 3].map((m) => ({
                    label: `第 ${m} 阶段`,
                    value: m,
                  }))}
                />
              </Form.Item>
              <Form.Item label="周次（可选）" name="week">
                <Select
                  allowClear
                  options={Array.from({ length: 12 }, (_, i) => ({
                    label: `第 ${i + 1} 周`,
                    value: i + 1,
                  }))}
                />
              </Form.Item>
            </div>
            <Form.Item
              label="归属分类"
              name="track"
              rules={[{ required: true }]}
            >
              <Select
                options={[
                  "核心架构",
                  "研发效能",
                  "平台治理",
                  "质量验证",
                  "阶段复盘",
                ].map((s) => ({ label: s, value: s }))}
              />
            </Form.Item>
            <Form.Item
              label="内容说明"
              name="summary"
              rules={[{ max: 5000, message: "说明不超过 5000 字" }]}
            >
              <Input.TextArea
                rows={3}
                placeholder="记录范围、结论、当前状态与待补充事项"
                maxLength={5000}
                showCount
              />
            </Form.Item>
            <Form.Item
              label="来源链接（可选）"
              name="url"
              rules={[
                {
                  validator: (_, v) =>
                    !v || /^https?:\/\/[^\s]+$/i.test(v)
                      ? Promise.resolve()
                      : Promise.reject(Error("请输入 HTTP 或 HTTPS 链接")),
                },
              ]}
            >
              <Input placeholder="https://…" />
            </Form.Item>
            {!editing && (
              <Form.Item label="附件（可选，最大 20 MB）">
                <Upload.Dragger
                  fileList={uploadFiles}
                  maxCount={1}
                  beforeUpload={(file) => {
                    if (file.size > 20 * 1024 * 1024) {
                      msg.error("附件不能超过 20 MB");
                      return Upload.LIST_IGNORE;
                    }
                    return false;
                  }}
                  onChange={({ fileList }) => setUploadFiles(fileList)}
                  accept=".pdf,.md,.txt,.html,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.pptx"
                >
                  <FolderOpenOutlined />
                  <p>点击选择或拖入一份文件</p>
                  <p className="small muted">
                    PDF、文档、图片或 HTML；保存到本地材料库
                  </p>
                </Upload.Dragger>
              </Form.Item>
            )}
          </Form>
          <p className="small muted">
            仅归档到本地 SQLite 材料库与 storage 目录，不连接外部系统。
          </p>
        </Modal>
        {present && (
          <div
            className={"presentation " + (focused ? "focused" : "")}
            role="dialog"
            aria-label="七章演示模式"
          >
            <div className="presentation-top">
              <div>
                <span className="eyebrow">PRESENTATION / 现场演示模式</span>
                <strong>
                  {d.meta.name} · {d.meta.asOf}
                </strong>
              </div>
              <Space>
                <ThemeSwitch />
                <Button
                  icon={<ExpandOutlined />}
                  onClick={() => setFocused((v) => !v)}
                >
                  {focused ? "恢复导航" : "专注演示"}
                </Button>
                <Button
                  icon={<CloseOutlined />}
                  onClick={() => {
                    setPresent(false);
                    setFocused(false);
                  }}
                >
                  退出演示
                </Button>
              </Space>
            </div>
            <div className="presentation-body">
              <nav className="presentation-nav" aria-label="演示章节">
                {chapters.map((c, i) => (
                  <button
                    key={c[0]}
                    className={i === slide ? "active" : ""}
                    onClick={() => setSlide(i)}
                  >
                    <small>0{i + 1}</small>
                    <span>
                      <strong>{c[1]}</strong>
                      <small>{c[2]}</small>
                    </span>
                  </button>
                ))}
              </nav>
              <article className="presentation-content" key={slide}>
                <Heading
                  eyebrow={`0${slide + 1} / ${chapters[slide][1]}`}
                  title={
                    [
                      "架构底座与五维里程碑核对",
                      "两条核心主线与能力矩阵对齐",
                      "基准回归与隔离模式对照分析",
                      "多轮沙盒演练与受控故障保护",
                      "准入规则校验与六类资产拓扑",
                      "六节点全链路步进与结果回收",
                      "模板边界总结与二次开发指引",
                    ][slide]
                  }
                />
                {sectionViews[chapters[slide][0]]()}
              </article>
            </div>
            <div className="presentation-bottom">
              <span>
                0{slide + 1} / 07 · {chapters[slide][1]}
              </span>
              <div className="progress-track">
                <div style={{ width: `${((slide + 1) / 7) * 100}%` }} />
              </div>
              <span className="shortcut">← → 切换 · Esc 退出</span>
              <Button
                disabled={slide === 0}
                onClick={() => setSlide((v) => v - 1)}
              >
                上一章
              </Button>
              <Button
                type="primary"
                disabled={slide === 6}
                onClick={() => setSlide((v) => v + 1)}
              >
                下一章 <ArrowRightOutlined />
              </Button>
            </div>
          </div>
        )}
      </MaterialTitlesContext.Provider>
    </PageStateContext.Provider>
  );
}
