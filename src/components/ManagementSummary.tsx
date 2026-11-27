import {
  ArrowRightOutlined,
  CheckCircleOutlined,
  PlayCircleOutlined,
} from "@ant-design/icons";
import type { ReportAlignment } from "../types";
import { useId } from "react";

export default function ManagementSummary({
  onOpen,
  onDetail,
  onPresent,
  reportId,
  formalId,
  alignment,
  compact = false,
}: {
  onOpen: (id: string) => void;
  onDetail: () => void;
  onPresent?: () => void;
  reportId: string;
  formalId?: string;
  alignment: ReportAlignment;
  compact?: boolean;
}) {
  const supportTitleId = useId();
  return (
    <section className={"management-summary " + (compact ? "is-compact" : "")}>
      <header className="management-summary-heading">
        <div>
          <span className="page-kicker">ALIGNMENT / 目标与进展对齐</span>
          <h2>两条核心交付主线，逐项对照阶段目标。</h2>
          <p>
            快照时间截至 {alignment.asOf}。
            {alignment.statusUpdatedAt &&
              `状态更新于 ${alignment.statusUpdatedAt}。`}
            阶段实测、独立评审与归档记录分别独立维护。
          </p>
        </div>
        {onPresent && (
          <button className="summary-present" onClick={onPresent}>
            <PlayCircleOutlined /> 开始演示
          </button>
        )}
      </header>
      <nav className="alignment-sources" aria-label="目标与基线依据">
        <span>依据</span>
        <button onClick={() => onOpen(alignment.standardArtifactId)}>
          视觉与交互规范 <ArrowRightOutlined />
        </button>
        <button onClick={() => onOpen(alignment.planArtifactId)}>
          三阶段路线图 <ArrowRightOutlined />
        </button>
      </nav>
      <div className="management-summary-grid">
        {alignment.mainGoals.map((item, index) => (
          <article
            key={item.id}
            className={"management-card management-card-" + item.id}
          >
            <div className="management-card-heading">
              <span>
                0{index + 1} / {item.criterion}
              </span>
              <Tag>{item.status}</Tag>
            </div>
            <h3>{item.title}</h3>
            <dl>
              <div>
                <dt>原定目标</dt>
                <dd>{item.expected}</dd>
              </div>
              <div>
                <dt>关键举措</dt>
                <dd>{item.work}</dd>
              </div>
              <div className="management-current">
                <dt>当前进展</dt>
                <dd>{item.progress}</dd>
              </div>
              <div className="management-value">
                <dt>已形成的交付价值</dt>
                <dd>{item.value}</dd>
              </div>
            </dl>
            <p className="management-pending">
              <strong>适用边界</strong>
              {item.boundary}
            </p>
            <div className="management-evidence-links">
              {item.evidence.map((proof) => (
                <button
                  key={proof.id}
                  className="management-evidence"
                  onClick={() => onOpen(proof.id)}
                >
                  {proof.label} <ArrowRightOutlined />
                </button>
              ))}
            </div>
          </article>
        ))}
      </div>
      <section className="assessment-support" aria-labelledby={supportTitleId}>
        <header>
          <span className="page-kicker">CAPABILITY / 工程与协作支撑</span>
          <h3 id={supportTitleId}>配套能力项的支撑材料与边界说明</h3>
          <p>
            按能力维度归属列示；客观事实记录与推广结论分别核对。
          </p>
        </header>
        {alignment.supportingCriteria.map((item) => (
          <article key={item.id} className="assessment-row">
            <div className="assessment-label">
              <h4>{item.criterion}</h4>
              <Tag>{item.status}</Tag>
            </div>
            <div className="assessment-content">
              <dl>
                <div>
                  <dt>关注重点</dt>
                  <dd>{item.standard}</dd>
                </div>
                <div>
                  <dt>现有材料记录</dt>
                  <dd>{item.observation}</dd>
                </div>
                <div>
                  <dt>适用边界</dt>
                  <dd>{item.boundary}</dd>
                </div>
              </dl>
              <div className="assessment-evidence-links">
                {item.evidence.map((proof) => (
                  <button key={proof.id} onClick={() => onOpen(proof.id)}>
                    {proof.label} <ArrowRightOutlined />
                  </button>
                ))}
              </div>
            </div>
          </article>
        ))}
      </section>
      <div className="management-summary-footer">
        <span>
          <CheckCircleOutlined /> 第一阶段聚焦架构底座与核心链路，第二阶段推进流水线与协同验证。
        </span>
        <div>
          <button onClick={() => onOpen(reportId)}>
            架构文档 <ArrowRightOutlined />
          </button>
          {formalId && (
            <button onClick={() => onOpen(formalId)}>
              阶段路线 <ArrowRightOutlined />
            </button>
          )}
          <button onClick={onDetail}>
            查看复盘 <ArrowRightOutlined />
          </button>
        </div>
      </div>
    </section>
  );
}
function Tag({ children }: { children: string }) {
  return <span className="management-status">{children}</span>;
}
