import {
  ArrowRightOutlined,
  CheckOutlined,
  CodeOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import type { Showcase } from "../types";
import CountUp from "./CountUp";
import ManagementSummary from "./ManagementSummary";
import AcceptanceDashboard from "./AcceptanceDashboard";

const ArrowUpRightOutlined = () => <ArrowRightOutlined rotate={-45} />;

interface Props {
  data: Showcase;
  materialsCount: number;
  navigate: (route: string) => void;
  showEvidence: (id: string) => void;
  startPresentation: () => void;
  addMaterial: () => void;
  openReport: () => void;
  openArtifact: (id: string) => void;
  openDeliverables: () => void;
}

export default function Overview({
  data,
  materialsCount,
  navigate,
  showEvidence,
  startPresentation,
  addMaterial,
  openReport,
  openArtifact,
  openDeliverables,
}: Props) {
  return (
    <div className="overview-page">
      <div className="page-intro">
        <div>
          <div className="page-kicker">WORKSPACE / OVERVIEW</div>
          <h1>
            工程门户与里程碑总览
            <span className="heading-dot" />
          </h1>
          <p>双主题设计系统、动态点阵背景、多维核对看板与文档阅读工作台模板。</p>
        </div>
        <button className="outline-action" onClick={addMaterial}>
          <PlusOutlined /> 添加材料
        </button>
      </div>

      <section className="feature-banner" aria-label="门户主视觉横幅">
        <div className="banner-copy">
          <div className="banner-status">
            <span /> TEMPLATE READY · 脱敏可复用
          </div>
          <h2>
            把规划、验证与知识沉淀，
            <br />
            放进同一个高质感工作台。
          </h2>
          <p>
            内置「松烟（云母松烟）/ 流金（曜石流金）/ 暖砂（暖砂赤陶）/ 星云（深海星云）」四主题单选切换、
            WebGL/Canvas 交互式点阵地形、指针聚光卡片、7 章现场演示模式与 SQLite 本地归档能力。
          </p>
          <div className="banner-actions">
            <button onClick={startPresentation}>
              <PlayCircleOutlined /> 进入 7 章演示模式 <ArrowRightOutlined />
            </button>
            <button onClick={() => navigate("m1/pipeline")}>
              体验全链路步进器 <ArrowUpRightOutlined />
            </button>
          </div>
          <div className="banner-foot">
            <span>REACT 19 + ANTD 6</span>
            <i />
            <span>FASTAPI + SQLITE</span>
            <i />
            <span>{data.meta.period}</span>
          </div>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="art-grid" />
          <div className="art-stage">
            <svg className="art-lines" viewBox="0 0 520 340">
              <defs>
                <linearGradient id="art-gradient" x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0%" className="art-stop-a" />
                  <stop offset="55%" className="art-stop-b" />
                  <stop offset="100%" className="art-stop-c" />
                </linearGradient>
              </defs>
              {[
                "M-20 262 C 80 200, 170 318, 268 252 S 440 176, 540 228",
                "M-20 292 C 104 238, 186 330, 290 280 S 452 214, 540 258",
                "M-20 96 C 92 148, 204 44, 304 96 S 462 146, 540 84",
              ].map((d, i) => (
                <g key={d} className={"art-wave w" + (i + 1)}>
                  <path d={d} className="wave-base" />
                  <path d={d} className="wave-flow" pathLength={100} />
                </g>
              ))}
              {[
                "M171 62 C 214 62, 204 138, 224 150",
                "M369 215 C 336 215, 330 194, 306 188",
                "M192 295 C 230 295, 226 242, 238 217",
              ].map((d, i) => (
                <g key={d} className={"art-link l" + (i + 1)}>
                  <path d={d} className="link-base" />
                  <path d={d} className="link-flow" pathLength={100} />
                </g>
              ))}
            </svg>
            <div className="orbit orbit-one">
              <span />
            </div>
            <div className="orbit orbit-two">
              <span />
            </div>
            <div className="orbit orbit-three">
              <span />
            </div>
            <div className="art-core">
              <div className="core-shape">
                <span />
                <span />
                <span />
              </div>
              <strong>CORE</strong>
              <small>PORTAL ENGINE</small>
            </div>
            <div className="art-label label-build">
              <span>
                <CodeOutlined />
              </span>
              <div>
                <strong>BUILD</strong>
                <small>双主题与动态背景</small>
              </div>
              <i />
            </div>
            <div className="art-label label-verify">
              <span>
                <SafetyCertificateOutlined />
              </span>
              <div>
                <strong>VERIFY</strong>
                <small>结构化回执与核对</small>
              </div>
              <i />
            </div>
            <div className="art-label label-trace">
              <span>
                <FileTextOutlined />
              </span>
              <div>
                <strong>TRACE</strong>
                <small>本地材料与 SHA-256</small>
              </div>
              <i />
            </div>
            <span className="art-coordinate coordinate-top">UI / UX SYSTEM</span>
            <span className="art-coordinate coordinate-bottom">V1.0 TEMPLATE</span>
          </div>
        </div>
      </section>

      <div className="review-entry">
        <div>
          <strong>第一阶段已完成 · 第二阶段演进中</strong>
          <p>
            五维核对看板、阶段会议纪要与遗留事项跟踪均已内置示例数据，可点击切换体验完整交互流。
          </p>
        </div>
        <button className="text-link" onClick={() => navigate("m1/meeting")}>
          阶段评审总结 <ArrowRightOutlined />
        </button>
      </div>
      <AcceptanceDashboard
        data={data.acceptance}
        onPresent={startPresentation}
      />
      <details className="acceptance-supporting" open>
        <summary>展开目标对齐、量化指标、阶段路线与核心能力链路</summary>
        <div className="acceptance-supporting-content">
          <ManagementSummary
            onOpen={openArtifact}
            onDetail={() => navigate("m1/alignment")}
            onPresent={startPresentation}
            reportId={data.materialArchive?.summaryHtmlId ?? "arch-overview"}
            formalId={data.materialArchive?.summaryPdfId}
            alignment={data.reportAlignment}
          />
          <div className="stat-strip">
            {[
              {
                label: "基准套件回归",
                value: "120",
                unit: "项通过",
                caption: "Build #12 · 示例快照",
                id: "regression",
                icon: <CodeOutlined />,
                tone: "blue",
              },
              {
                label: "端到端链路验证",
                value: "3 / 3",
                unit: "节点通过",
                caption: "Run #12 · 零缓存残留",
                id: "pipeline",
                icon: <SafetyCertificateOutlined />,
                tone: "purple",
              },
              {
                label: "沙盒演练清理",
                value: "27",
                unit: "条已回收",
                caption: "正常 24 条 + 受控故障 3 条",
                id: "sandbox",
                icon: <CheckOutlined />,
                tone: "teal",
              },
              {
                label: "模板交付清单",
                value: String(data.deliverables.length),
                unit: "项示例产出",
                caption: "覆盖前后端与部署脚本",
                id: "deliverables",
                icon: <FolderOpenOutlined />,
                tone: "orange",
              },
            ].map((s) => (
              <button
                className={"stat-item " + s.tone}
                key={s.id}
                onClick={() =>
                  s.id === "deliverables"
                    ? openDeliverables()
                    : showEvidence(s.id)
                }
              >
                <div className="stat-title">
                  <span>{s.label}</span>
                  <i>{s.icon}</i>
                </div>
                <div className="stat-value">
                  <CountUp value={s.value} />
                  <small>{s.unit}</small>
                </div>
                <div className="stat-caption">
                  {s.caption}
                  <ArrowUpRightOutlined />
                </div>
              </button>
            ))}
          </div>
          <div className="section-title">
            <div>
              <span className="title-mark" />
              <h2>三阶段演进路线</h2>
              <span className="section-caption">3 个阶段，12 周示例目录</span>
            </div>
            <span className="section-date">{data.meta.period}</span>
          </div>
          <div className="roadmap-cards">
            {data.phases.map((p, i) => (
              <button
                key={p.id}
                onClick={() => navigate(`m${p.id}/goals`)}
                className={
                  "roadmap-card phase-" +
                  p.id +
                  (p.status === "当前阶段" ? " is-current" : "")
                }
              >
                <div className="roadmap-top">
                  <span className="month-index">0{p.id}</span>
                  <span
                    className={
                      "phase-status " +
                      (p.status === "当前阶段"
                        ? "is-current"
                        : p.status === "已完成"
                          ? "is-complete"
                          : "")
                    }
                  >
                    <i />
                    {p.status === "当前阶段"
                      ? "进行中"
                      : p.status === "已完成"
                        ? "已完成"
                        : "后续计划"}
                  </span>
                </div>
                <h3>{p.title}</h3>
                <p>{p.subtitle}</p>
                <div className="roadmap-capabilities">
                  {[
                    ["双主题", "动态背景"],
                    ["三态门禁", "双入口契约"],
                    ["多团队适配", "度量复盘"],
                  ][i].map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <div className="roadmap-footer">
                  <span>{p.range}</span>
                  <i>
                    <ArrowRightOutlined />
                  </i>
                </div>
              </button>
            ))}
          </div>
          <div className="overview-bottom-grid">
            <section className="capability-panel">
              <div className="section-title">
                <div>
                  <span className="title-mark purple" />
                  <h2>核心能力链路</h2>
                </div>
                <button
                  className="quiet-action"
                  onClick={() => navigate("m1/pipeline")}
                >
                  进入链路 <ArrowUpRightOutlined />
                </button>
              </div>
              <p className="panel-description">
                从输入源、编排服务、校验引擎到调度归档的四段式协同链路示意。
              </p>
              <div className="capability-chain">
                {[
                  ["需求 / 规范", "版本化输入", "01"],
                  ["门户编排层", "状态与追溯", "02"],
                  ["校验引擎", "准入与演练", "03"],
                  ["执行调度器", "回执与归档", "04"],
                ].map(([t, s, n], i) => (
                  <button
                    key={n}
                    onClick={() =>
                      navigate(i === 2 ? "m1/framework" : "m1/pipeline")
                    }
                  >
                    <span className={"capability-icon icon-" + i}>
                      {i === 0 ? (
                        <FileTextOutlined />
                      ) : i === 1 ? (
                        <FolderOpenOutlined />
                      ) : i === 2 ? (
                        <CodeOutlined />
                      ) : (
                        <SafetyCertificateOutlined />
                      )}
                    </span>
                    <strong>{t}</strong>
                    <small>{s}</small>
                    <span className="node-number">{n}</span>
                  </button>
                ))}
              </div>
              <div className="capability-receipt">
                <span>
                  <i /> 已打通示例端到端回执
                </span>
                <button onClick={() => showEvidence("pipeline")}>
                  查看执行回执 <ArrowRightOutlined />
                </button>
              </div>
            </section>
            <section className="archive-panel">
              <div className="section-title">
                <div>
                  <span className="title-mark" />
                  <h2>材料与证据</h2>
                </div>
                <button
                  className="quiet-action"
                  onClick={() => navigate("materials")}
                >
                  全部材料 <ArrowUpRightOutlined />
                </button>
              </div>
              <div className="archive-list">
                <button onClick={openReport}>
                  <span className="file-icon pdf">DOC</span>
                  <div>
                    <strong>门户技术架构说明</strong>
                    <small>分层架构、Mermaid 图与部署指南</small>
                  </div>
                  <ArrowUpRightOutlined />
                </button>
                <button onClick={() => showEvidence("pipeline")}>
                  <span className="file-icon json">JSON</span>
                  <div>
                    <strong>端到端流水线回执示例</strong>
                    <small>Run #12 · 3 节点 · 门禁通过</small>
                  </div>
                  <ArrowUpRightOutlined />
                </button>
                <button onClick={() => navigate("materials")}>
                  <span className="file-icon folder">
                    <FolderOpenOutlined />
                  </span>
                  <div>
                    <strong>持续补充阶段材料</strong>
                    <small>
                      {
                        (data.artifacts ?? []).filter((a) => !a.libraryHidden)
                          .length
                      }{" "}
                      份内置示例 · {materialsCount} 份本地新增材料
                    </small>
                  </div>
                  <ArrowUpRightOutlined />
                </button>
              </div>
              <button className="archive-add" onClick={addMaterial}>
                <PlusOutlined /> 添加链接、文档或运行记录
              </button>
            </section>
          </div>
          <div className="overview-boundary">
            <SafetyCertificateOutlined />
            <p>
              <strong>模板声明与边界</strong>
              本仓库为纯技术架构与 UI/UX 交互模板，所有指标、任务与文档均为脱敏示例数据，不连接任何外部生产系统。
            </p>
            <button onClick={() => navigate("m1/closing")}>
              查看复盘模板 <ArrowRightOutlined />
            </button>
          </div>
        </div>
      </details>
    </div>
  );
}
