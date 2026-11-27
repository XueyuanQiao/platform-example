import { useId, useMemo, useState } from "react";
import {
  ArrowRightOutlined,
  FileTextOutlined,
  PlayCircleOutlined,
} from "@ant-design/icons";
import type {
  AcceptanceBoard,
  AcceptanceItem,
  AcceptanceState,
} from "../types";
import { EvidenceInspector } from "./MaterialWorkspace";
import { ReferenceDialog } from "./RichDocument";
import { useViewState } from "../navigation";

export function acceptanceState(item: AcceptanceItem, month?: number) {
  return month === undefined ? item : item.stages[String(month)];
}

function statusOf(state: AcceptanceState) {
  return state.status ?? (state.completed ? "completed" : "pending");
}
function statusLabel(state: AcceptanceState) {
  const status = statusOf(state);
  return status === "completed"
    ? "已达成"
    : status === "in_progress"
      ? "执行中"
      : status === "not_started"
        ? "未开始"
        : "未完成 / 待确认";
}
function statusSymbol(state: AcceptanceState) {
  return statusOf(state) === "completed"
    ? "✅"
    : statusOf(state) === "in_progress"
      ? "⏳"
      : "❌";
}

export default function AcceptanceDashboard({
  data,
  month,
  onPresent,
}: {
  data: AcceptanceBoard;
  month?: number;
  onPresent?: () => void;
}) {
  const prefix = useId().replace(/[^a-z0-9]/gi, "");
  const [expanded, setExpanded] = useViewState<string[]>(
    `acceptance:${month ?? "overall"}:expanded`,
    [],
  );
  const [inspectId, setInspectId] = useState("");
  const [reference, setReference] = useState("");
  const groups = useMemo(
    () =>
      data.groups
        .map((group) => ({
          ...group,
          sections: group.sections
            .map((section) => ({
              ...section,
              items: section.items.filter((item) =>
                acceptanceState(item, month),
              ),
            }))
            .filter((section) => section.items.length),
        }))
        .filter((group) => group.sections.length),
    [data, month],
  );
  const count = (items: AcceptanceItem[]) =>
    items.filter((item) => acceptanceState(item, month)?.completed === true)
      .length;
  const inProgress = (items: AcceptanceItem[]) =>
    items.filter(
      (item) => statusOf(acceptanceState(item, month)!) === "in_progress",
    ).length;
  const all = groups.flatMap((group) =>
    group.sections.flatMap((section) => section.items),
  );
  const future = month !== undefined && month > data.currentMonth;
  return (
    <section
      className="acceptance-dashboard"
      aria-label={month ? `第${month}阶段里程碑清单` : "五维指标验收总表"}
    >
      <header className="acceptance-heading">
        <div>
          <span className="page-kicker">
            {month
              ? `PHASE 0${month} / 本阶段核对清单`
              : "MILESTONES / 分维度逐项核对"}
          </span>
          <h2>
            {month
              ? `第 ${month} 阶段 · 交付指标完成情况`
              : "五维指标体系，逐条追踪交付与验证状态"}
          </h2>
          <p>
            {month
              ? "按阶段拆解核对当前范围；保留对应的基线编号与关联材料。"
              : "保留各维度核对依据与边界说明，以可验证产出而非主观估算衡量进展。"}
          </p>
        </div>
        <div className="acceptance-heading-actions">
          <button onClick={() => setInspectId(data.standardArtifactId)}>
            <FileTextOutlined /> 规范基线
          </button>
          <button onClick={() => setInspectId(data.planArtifactId)}>
            阶段路线图 <ArrowRightOutlined />
          </button>
          {onPresent && (
            <button className="acceptance-present" onClick={onPresent}>
              <PlayCircleOutlined /> 开始演示
            </button>
          )}
        </div>
      </header>
      <div className="acceptance-legend">
        <span>
          <b>✅</b> 已达成 {count(all)} 项
        </span>
        {inProgress(all) > 0 && (
          <span>
            <b>⏳</b> 执行中 {inProgress(all)} 项
          </span>
        )}
        <span>
          <b>❌</b> 未完成 / 待确认 {all.length - count(all) - inProgress(all)}{" "}
          项
        </span>
        <small>
          {month
            ? "按本阶段约定口径核对；示例数据用于演示交互状态。"
            : "点击右侧“查看依据”可展开对应快照文档与原始回执。"}
        </small>
      </div>
      {future && (
        <p className="acceptance-future-note">
          本阶段尚未启动。以下为第 {month} 阶段预设清单，❌
          表示当前尚未开始，不代表已经逾期。
        </p>
      )}
      <nav className="acceptance-category-nav" aria-label="维度快速定位">
        {groups.map((group, i) => {
          const rows = group.sections.flatMap((section) => section.items);
          return (
            <button
              key={group.id}
              onClick={() =>
                document
                  .getElementById(`${prefix}-${group.id}`)
                  ?.scrollIntoView({ behavior: "smooth", block: "start" })
              }
            >
              <span>
                0{i + 1} / {group.name}
              </span>
              <strong>
                {count(rows)}
                <small> / {rows.length} 项达成</small>
              </strong>
              {inProgress(rows) > 0 && (
                <em className="acceptance-progress-count">
                  ⏳ {inProgress(rows)} 项执行中
                </em>
              )}
            </button>
          );
        })}
      </nav>
      <div className="acceptance-groups">
        {groups.map((group, groupIndex) => {
          const rows = group.sections.flatMap((section) => section.items);
          return (
            <section
              key={group.id}
              id={`${prefix}-${group.id}`}
              className="acceptance-group"
              data-assessment={group.id}
            >
              <header className="acceptance-group-heading">
                <span>维度 0{groupIndex + 1}</span>
                <h3>{group.name}</h3>
                <p>
                  <strong>{count(rows)}</strong> / {rows.length} 项达成
                </p>
                {inProgress(rows) > 0 && (
                  <span className="acceptance-progress-count">
                    ⏳ {inProgress(rows)} 项执行中
                  </span>
                )}
              </header>
              <div className="acceptance-group-content">
                {group.sections.map((section) => (
                  <section
                    key={section.id}
                    className="acceptance-section"
                    data-acceptance-section={section.id}
                  >
                    <header>
                      <h4>{section.name}</h4>
                      <span>
                        ✅ {count(section.items)} / {section.items.length}
                        {inProgress(section.items) > 0 &&
                          ` · ⏳ ${inProgress(section.items)} 执行中`}
                      </span>
                    </header>
                    <ol>
                      {section.items.map((item) => {
                        const state = acceptanceState(item, month)!;
                        const status = statusOf(state);
                        const number = `${item.number}.`;
                        const open = expanded.includes(item.id);
                        return (
                          <li
                            key={item.id}
                            className={
                              status === "completed"
                                ? "acceptance-row is-complete"
                                : status === "in_progress"
                                  ? "acceptance-row is-in-progress"
                                  : "acceptance-row is-incomplete"
                            }
                            data-acceptance-id={item.id}
                            data-completed={state.completed}
                            data-status={status}
                          >
                            <span
                              className="acceptance-symbol"
                              role="img"
                              aria-label={statusLabel(state)}
                            >
                              {statusSymbol(state)}
                            </span>
                            <div className="acceptance-row-content">
                              <h5>
                                <span>{number}</span>
                                {state.requirement}
                              </h5>
                              <p className="acceptance-conclusion">
                                <b>{statusLabel(state)}</b> · {state.conclusion}
                              </p>
                              {month === undefined &&
                                item.plannedMonth > data.currentMonth && (
                                  <span className="acceptance-schedule">
                                    第 {item.plannedMonth} 阶段安排
                                  </span>
                                )}
                              {open && (
                                <div className="acceptance-row-evidence">
                                  {month !== undefined &&
                                    state.requirement !== item.requirement && (
                                      <p>
                                        <strong>对应总表基线 {number}</strong>
                                        {item.requirement}
                                        <br />
                                        <span>
                                          全期状态：
                                          {statusSymbol(item)}{" "}
                                          {statusLabel(item)} ·{" "}
                                          {item.conclusion}
                                        </span>
                                      </p>
                                    )}
                                  <span>核对材料</span>
                                  {item.evidence.map((proof) => (
                                    <button
                                      key={proof.id}
                                      onClick={() => setInspectId(proof.id)}
                                    >
                                      {proof.label} <ArrowRightOutlined />
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                            <button
                              className="acceptance-proof"
                              aria-expanded={open}
                              onClick={() =>
                                setExpanded((ids) =>
                                  open
                                    ? ids.filter((id) => id !== item.id)
                                    : [...ids, item.id],
                                )
                              }
                            >
                              {open ? "收起依据" : "查看依据"}
                              <ArrowRightOutlined rotate={open ? -90 : 0} />
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <footer className="acceptance-footnote">
        {data.statusUpdatedAt && <>状态更新于 {data.statusUpdatedAt}。 </>}
        快照基准 {data.asOf}，阶段记录 {data.reportAsOf}。
      </footer>
      <EvidenceInspector
        id={inspectId}
        onClose={() => setInspectId("")}
        onReference={setReference}
      />
      <ReferenceDialog url={reference} onClose={() => setReference("")} />
    </section>
  );
}
