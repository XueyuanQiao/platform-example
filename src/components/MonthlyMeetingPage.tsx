import { ArrowRightOutlined, CalendarOutlined } from "@ant-design/icons";
import type { Phase } from "../types";
import "../monthly-meeting.css";

interface Props {
  phase: Phase;
  section: "summary" | "follow-up";
  navigate: (route: string) => void;
  openArtifact: (id: string) => void;
  reportId: string;
}

const reviewTopics = [
  [
    "阶段未闭环项跟踪",
    "逐条梳理上一阶段遗留任务，明确负责角色、完成标准与验证材料。",
  ],
  [
    "跨团队交互演示",
    "面向产品、研发与测试角色演示模板工作流，收集操作习惯与界面反馈。",
  ],
  [
    "流水线三态门禁演练",
    "模拟成功、失败与异常中断三种运行态，确保门禁判定与回执可追溯。",
  ],
  [
    "Web 与 CLI 契约统一",
    "共用同一套任务标识与状态查询接口，验证两端操作的一致性与幂等性。",
  ],
  [
    "效率对比与基线沉淀",
    "在相同范围下对比改造前后的步骤数与耗时，如实记录改进空间。",
  ],
];

export default function MonthlyMeetingPage({
  phase,
  section,
  navigate,
  openArtifact,
  reportId,
}: Props) {
  const phaseName = `第 ${phase.id} 阶段`;
  const isSummary = section === "summary";
  const hasMeeting = phase.id === 1;
  return (
    <div className="monthly-meeting-page">
      <div className="section-heading">
        <div className="eyebrow">PHASE 0{phase.id} / 阶段评审会议</div>
        <h1>
          {phaseName} · {isSummary ? "会议总结" : "遗留事项"}
        </h1>
        <p className="lead">
          {hasMeeting
            ? "第一阶段评审已完成，当前已进入第二阶段迭代推进。"
            : `${phase.title} · 会议纪要与跟进事项按实际评审进度补充归档。`}
        </p>
      </div>
      {hasMeeting ? (
        <>
          <div className="monthly-meeting-outcomes">
            {[
              ["评审时间", "示例 · Q1 M1"],
              ["阶段结论", "第一阶段已完成"],
              ["当前推进", "第二阶段进行中"],
            ].map(([label, value]) => (
              <section className="panel" key={label}>
                <span className="label">{label}</span>
                <strong>{value}</strong>
              </section>
            ))}
          </div>
          <section className="panel">
            <div className="panel-heading">
              <h2>评审结论示例</h2>
            </div>
            <p>
              门户底座、双主题视觉系统与基础回执展示已完成第一阶段验收。后续围绕流水线门禁、双入口契约及团队推广继续推进，具体待办事项统一在“遗留事项”页签追踪关闭。
            </p>
            <p className="muted small">
              阶段整体结论与逐条任务关闭状态分别维护，确保过程证据与最终签收边界清晰。
            </p>
            <div className="inline-links">
              <button
                className="text-link"
                onClick={() => openArtifact(reportId)}
              >
                阶段总结文档 <ArrowRightOutlined />
              </button>
              <button
                className="text-link"
                onClick={() => navigate("m1/goals")}
              >
                核对本阶段指标 <ArrowRightOutlined />
              </button>
            </div>
          </section>
          <section className="panel">
            <div className="panel-heading">
              <h2>会后跟进方向 · 五项</h2>
              <button
                className="text-link"
                onClick={() => navigate("m1/follow-up")}
              >
                查看遗留事项与关闭计划 <ArrowRightOutlined />
              </button>
            </div>
            <ol className="monthly-meeting-topics">
              {reviewTopics.map(([title, description]) => (
                <li key={title}>
                  <strong>{title}</strong>
                  <p>{description}</p>
                </li>
              ))}
            </ol>
          </section>
        </>
      ) : (
        <section className="panel monthly-meeting-empty">
          <CalendarOutlined />
          <h2>{isSummary ? "会议总结待归档" : "遗留事项待登记"}</h2>
          <p>
            {isSummary
              ? "当前阶段尚无已归档的评审会议纪要。会议召开后，可在此补充时间、演示范围与结论。"
              : "当前阶段尚无登记的会议遗留事项。评审结束后，按实际任务补充责任人、截止节点与验证证据。"}
          </p>
          <button
            className="text-link"
            onClick={() => navigate(`m${phase.id}/goals`)}
          >
            查看本阶段目标 <ArrowRightOutlined />
          </button>
        </section>
      )}
    </div>
  );
}
