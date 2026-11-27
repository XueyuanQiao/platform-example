import {
  ArrowRightOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  FlagOutlined,
  MessageOutlined,
  UserOutlined,
} from "@ant-design/icons";
import type { AcceptanceBoard } from "../types";
import "../follow-up.css";

interface FollowUpPageProps {
  navigate: (route: string) => void;
  acceptance: AcceptanceBoard;
  openArtifact: (id: string) => void;
  addProgress: (id: string, title: string) => void;
  progressMaterials: { id: string; title: string; summary: string }[];
  openProgress: (title: string) => void;
}

type FollowUpItem = {
  id: string;
  title: string;
  status: string;
  statusClass: string;
  owner: string;
  deadline: string;
  purpose: string;
  plan: string[];
  output: string;
  close: string;
};

const followUps: FollowUpItem[] = [
  {
    id: "01",
    title: "第一阶段欠项梳理与闭环",
    status: "进行中 · 待复验",
    statusClass: "is-progress",
    owner: "Platform Owner 牵头 · Reviewer 待确认",
    deadline: "W05–W06",
    purpose:
      "保留上一阶段验收清单中未闭环的事项，逐条补充对应验证证据与复核记录。",
    plan: [
      "对齐独立评审范围与复核人，建立逐项修改与复验台账。",
      "补充核心流水线三态验证报告，保留待观察边界条件。",
      "汇总关闭证明材料并更新总览状态。",
    ],
    output: "未闭环清单台账 + 评审记录 + 复验回执",
    close: "每项均附带结论、负责角色、日期与站内可查证的证据链接。",
  },
  {
    id: "02",
    title: "团队内演示与标准操作卡",
    status: "待排期",
    statusClass: "is-plan",
    owner: "Platform Owner 牵头 · 业务代表参与",
    deadline: "W06",
    purpose:
      "组织 30 分钟工程演示，验证新成员按操作卡独立配置门户模板与新增材料。",
    plan: [
      "准备示例工程数据与演示脚本（需求输入、配置生成、核对导出）。",
      "邀请至少 1 位同事按操作卡独立完成一次完整流程并记录卡点。",
      "收集操作体验与文案反馈，迭代至模板默认配置。",
    ],
    output: "演示纪要 + 团队操作卡 + 试用反馈汇总",
    close: "至少一名协作者按文档独立跑通全流程并确认可用性。",
  },
  {
    id: "03",
    title: "接入示例发布流水三态门禁",
    status: "计划中",
    statusClass: "is-scheduled",
    owner: "Platform Owner · CI 维护者协作",
    deadline: "W07–W08",
    purpose:
      "验证成功、失败与异常中断三种运行态下，门禁判定与回执归档是否准确无误。",
    plan: [
      "确定模拟发布流水触发节点、版本标识与回退机制。",
      "在受控演练任务中复现失败、超时中断与回执缺失场景。",
      "确认门禁在非成功态下不会误放行，并归档完整执行记录。",
    ],
    output: "流水线配置说明 + 三态演练回执 + 门禁验证报告",
    close: "三态场景均完成演练验证，回执可追溯至具体版本号。",
  },
  {
    id: "04",
    title: "Web 与 CLI 共享任务契约",
    status: "方案设计 · 待实现",
    statusClass: "is-progress",
    owner: "Platform Owner · 后端接口维护",
    deadline: "W06–W07",
    purpose:
      "让界面可视化操作与命令行批量调用落到同一份任务状态与回执模型。",
    plan: [
      "统一 task_id、版本号、运行环境与触发来源字段定义。",
      "实现 Web 创建 -> CLI 触发 -> Web 回收回执的双向往返演示。",
      "补充幂等保护与过期版本请求拦截测试。",
    ],
    output: "任务契约文档 + 双入口往返验证记录",
    close: "两端状态与产物完全同步，重复请求不产生脏任务。",
  },
  {
    id: "05",
    title: "团队试用与效率基线对比",
    status: "待启动",
    statusClass: "is-plan",
    owner: "Platform Owner · 试点团队成员",
    deadline: "W07–W08",
    purpose:
      "记录同一范围任务在引入平台前后的操作步骤数与总耗时，客观评估收益。",
    plan: [
      "访谈不同角色日常使用习惯与核心痛点。",
      "选取 2 个高频任务进行引入前后同口径耗时对比。",
      "整理改进建议并排入下一阶段优化清单。",
    ],
    output: "访谈记录 + 效率对比表 + 优化待办清单",
    close: "形成量化基线对比数据及至少 3 份有效试用反馈。",
  },
];

const timeline = [
  ["W05", "建立跟踪台账", "确认遗留事项、责任角色与关闭口径"],
  ["W05–W06", "欠项收口与契约", "推进评审整改并对齐 Web / CLI 契约"],
  ["W06–W07", "内部演示与试用", "组织团队演示，采集操作卡反馈"],
  ["W07–W08", "三态流水线验证", "完成发布门禁演练与阶段总结"],
];

const gapPlans: Record<string, { plan: string; deadline: string }> = {
  "PIPE-02": {
    plan: "补充成功、失败与异常中断三态流水线回执并归档。",
    deadline: "建议 W07",
  },
  "GOV-02": {
    plan: "完善跨团队准入规则评审记录与人工复核示例。",
    deadline: "建议 W06",
  },
  "OBS-02": {
    plan: "第三阶段启动后补充周期性趋势度量视图。",
    deadline: "第 3 阶段",
  },
};

export default function FollowUpPage({
  navigate,
  acceptance,
  openArtifact,
  addProgress,
  progressMaterials,
  openProgress,
}: FollowUpPageProps) {
  const gaps = acceptance.groups
    .flatMap((group) => group.sections.flatMap((section) => section.items))
    .filter((item) => !item.completed);
  return (
    <div className="follow-up-page">
      <div className="follow-up-hero">
        <div>
          <div className="eyebrow">PHASE 01 / 遗留事项与跟进模板</div>
          <h1>阶段遗留事项与关闭计划</h1>
          <p>
            展示从阶段评审中沉淀出的跟进任务、未闭环清单、5 步协同流以及里程碑节奏线，支持直接关联本地材料库补充进展记录。
          </p>
        </div>
        <div className="follow-up-hero-meta">
          <span className="follow-up-date">
            <CalendarOutlined /> {acceptance.reportAsOf}
          </span>
          <span className="follow-up-phase">
            <i /> 第二阶段 · 进行中
          </span>
        </div>
      </div>

      <div className="follow-up-summary">
        <div>
          <span className="label">待关闭事项</span>
          <strong>{followUps.length}</strong>
          <small>行动计划 · 含 {gaps.length} 条清单未闭环项</small>
        </div>
        <div>
          <span className="label">第一阶段</span>
          <strong>已完成</strong>
          <small>基础架构已验收，欠项持续闭环</small>
        </div>
        <div>
          <span className="label">当前阶段</span>
          <strong>第二阶段</strong>
          <small>自动化流水线与门禁</small>
        </div>
        <div>
          <span className="label">下个关键节点</span>
          <strong>W07–W08</strong>
          <small>三态流水线演练与阶段收口</small>
        </div>
      </div>

      <p className="follow-up-plan-note">
        本页为模板交互示例：自动聚合验收清单中未达成项（❌ / ⏳），并与下方行动卡片、本地材料库进度补充弹窗联动。
      </p>

      <section className="follow-up-section">
        <div className="follow-up-section-heading">
          <div>
            <span className="title-mark" />
            <h2>清单未闭环项 · {gaps.length} 条</h2>
          </div>
          <button className="text-link" onClick={() => navigate("m1/goals")}>
            核对阶段验收表 <ArrowRightOutlined />
          </button>
        </div>
        <div className="follow-up-gap-list">
          {gaps.map((item) => (
            <article key={item.id}>
              <div>
                <code>{item.id}</code>
                <span>{gapPlans[item.id]?.deadline ?? "待排期"}</span>
              </div>
              <h3>{item.requirement}</h3>
              <p>
                <strong>当前：</strong>
                {item.conclusion}
              </p>
              <p>
                <strong>关闭计划：</strong>
                {gapPlans[item.id]?.plan ?? "补齐证据后复核关闭。"}
              </p>
              <div className="inline-links">
                {item.evidence.map((proof) => (
                  <button
                    className="text-link"
                    key={proof.id}
                    onClick={() => openArtifact(proof.id)}
                  >
                    {proof.label} <ArrowRightOutlined />
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="follow-up-section">
        <div className="follow-up-section-heading">
          <div>
            <span className="title-mark" />
            <h2>五项重点跟进与关闭计划</h2>
          </div>
          <span className="follow-up-section-note">
            示例行动卡片 · 支持补充关联材料
          </span>
        </div>
        <div className="follow-up-list">
          {followUps.map((item) => (
            <article className="follow-up-card" key={item.id}>
              <div className="follow-up-card-index">{item.id}</div>
              <div className="follow-up-card-main">
                <div className="follow-up-card-head">
                  <div>
                    <h3>{item.title}</h3>
                    <p>{item.purpose}</p>
                  </div>
                  <span className={`follow-up-status ${item.statusClass}`}>
                    <i /> {item.status}
                  </span>
                </div>
                <div className="follow-up-meta-row">
                  <span>
                    <UserOutlined /> {item.owner}
                  </span>
                  <span>
                    <ClockCircleOutlined /> 建议节点 {item.deadline}
                  </span>
                </div>
                <div className="follow-up-card-grid">
                  <div>
                    <span className="label">落地步骤</span>
                    <ol>
                      {item.plan.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <span className="label">计划产出</span>
                    <p className="follow-up-output">
                      <CheckCircleOutlined /> {item.output}
                    </p>
                    <span className="label">关闭标准</span>
                    <p className="follow-up-close">{item.close}</p>
                  </div>
                </div>
                <div className="follow-up-progress">
                  {progressMaterials
                    .filter((material) =>
                      material.title.startsWith(`遗留项 ${item.id} ·`),
                    )
                    .map((material) => (
                      <button
                        className="text-link"
                        key={material.id}
                        onClick={() => openProgress(material.title)}
                      >
                        {material.title} <ArrowRightOutlined />
                      </button>
                    ))}
                  <button
                    className="text-link follow-up-add"
                    onClick={() => addProgress(item.id, item.title)}
                  >
                    补充进展材料 <ArrowRightOutlined />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="follow-up-section follow-up-process-section">
        <div className="follow-up-section-heading">
          <div>
            <span className="title-mark purple" />
            <h2>标准协同工作流示意</h2>
          </div>
          <span className="follow-up-section-note">
            5 步端到端流程组件模板
          </span>
        </div>
        <div className="follow-up-process">
          {[
            ["01", "团队演示", "围绕真实场景对齐输入与边界", <MessageOutlined />],
            ["02", "版本确认", "锁定需求版本与验收口径", <FlagOutlined />],
            [
              "03",
              "规则检查",
              "自动化校验后保留人工复核记录",
              <CodeOutlined />,
            ],
            [
              "04",
              "统一执行",
              "Web 与 CLI 共用同一任务契约",
              <CheckCircleOutlined />,
            ],
            [
              "05",
              "回执归档",
              "报告、证据与状态自动关联",
              <ArrowRightOutlined />,
            ],
          ].map(([number, title, description, icon]) => (
            <div className="follow-up-process-step" key={String(number)}>
              <span className="follow-up-process-number">{number}</span>
              <span className="follow-up-process-icon">{icon}</span>
              <strong>{title}</strong>
              <p>{description}</p>
            </div>
          ))}
        </div>
        <div className="follow-up-contract">
          <div>
            <span className="label">任务契约示意 · 模板占位</span>
            <code>TASK-EXAMPLE-001 · release=v1.2.0 · items=3</code>
          </div>
          <p>
            Web 负责可视化配置、确认与追溯；CLI 面向批量触发与 CI 集成。两者共享唯一 task_id，每次执行分配独立 run_id，保障状态一致与可审计。
          </p>
        </div>
      </section>

      <section className="follow-up-section">
        <div className="follow-up-section-heading">
          <div>
            <span className="title-mark" />
            <h2>推进节奏与回收点</h2>
          </div>
          <span className="follow-up-section-note">
            时间轴组件示例
          </span>
        </div>
        <div className="follow-up-timeline">
          {timeline.map(([date, title, detail], index) => (
            <div className="follow-up-timeline-item" key={date}>
              <span className="follow-up-timeline-dot">
                {index === 0 ? <CheckCircleOutlined /> : index + 1}
              </span>
              <div>
                <span className="follow-up-timeline-date">{date}</span>
                <strong>{title}</strong>
                <p>{detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <details className="follow-up-implementation">
        <summary>展开双入口契约约束与效率对比口径（示例说明）</summary>
        <div className="follow-up-implementation-grid">
          <div>
            <h3>统一任务契约设计要点</h3>
            <ul>
              <li>任务锁定需求版本、代码分支与目标环境，避免上下游版本漂移。</li>
              <li>每次触发生成独立 run_id，幂等键防止重复提交。</li>
              <li>状态变更由服务端权威维护，过期回执不覆盖最新执行结果。</li>
            </ul>
          </div>
          <div>
            <h3>效率对比与反馈采集原则</h3>
            <ul>
              <li>在同一任务范围内比较引入前后的总操作步骤与总耗时。</li>
              <li>包含等待、人工修订与复核时间，客观保留负收益或阻塞记录。</li>
              <li>基于实际试用反馈持续优化默认流程与操作引导。</li>
            </ul>
          </div>
        </div>
      </details>

      <div className="follow-up-footer-note">
        <span>
          <ClockCircleOutlined />{" "}
          点击卡片中的“补充进展材料”可直接在本地材料库中创建关联记录。
        </span>
        <button onClick={() => navigate("m2/goals")}>
          查看第二阶段目标 <ArrowRightOutlined />
        </button>
      </div>
    </div>
  );
}
