import ParticleField from "./ParticleField";
import type { ThemeMode, ThemePalette } from "../theme";

const curves = [
  "M-120 560 C 260 500, 640 340, 1080 250 S 1460 155, 1720 120",
  "M-120 635 C 320 565, 720 415, 1160 320 S 1500 225, 1720 190",
  "M-120 465 C 300 390, 740 275, 1180 185 S 1510 115, 1720 75",
];

/** 全局动态背景：极光 + 流动网格 + 流光曲线 + 点阵曲面 + 垂直光束。 */
export default function TechBackdrop({
  theme,
  palette,
}: {
  theme: ThemeMode;
  palette: ThemePalette;
}) {
  return (
    <div className="tech-backdrop" aria-hidden="true">
      <div className="tech-aurora is-a" />
      <div className="tech-aurora is-b" />
      <div className="tech-aurora is-c" />
      <div className="tech-grid" />
      <svg
        className="tech-curves"
        viewBox="0 0 1600 900"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="bg-curve-grad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" className="bg-stop-a" />
            <stop offset="50%" className="bg-stop-b" />
            <stop offset="100%" className="bg-stop-c" />
          </linearGradient>
        </defs>
        {curves.map((d, i) => (
          <g key={d} className={"bg-curve c" + (i + 1)}>
            <path d={d} className="bg-curve-base" />
            <path d={d} className="bg-curve-flow" pathLength={100} />
          </g>
        ))}
      </svg>
      <ParticleField theme={theme} palette={palette} />
      <div className="tech-vlines">
        <span className="tech-vline v1"><i className="tech-beam" /></span>
        <span className="tech-vline v2"><i className="tech-beam" /></span>
        <span className="tech-vline v3"><i className="tech-beam" /></span>
        <span className="tech-vline v4"><i className="tech-beam" /></span>
        <span className="tech-vline v5"><i className="tech-beam" /></span>
      </div>
      <div className="tech-vignette" />
    </div>
  );
}
