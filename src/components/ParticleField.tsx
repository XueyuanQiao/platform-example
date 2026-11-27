import { useEffect, useRef } from "react";
import type { ThemeMode, ThemePalette } from "../theme";

type Rgb = [number, number, number];
type Palette = {
  low: Rgb;
  high: Rgb;
  scan: Rgb;
  star: Rgb;
  alpha: number;
  additive: boolean;
};

const palettes: Record<ThemePalette, Record<ThemeMode, Palette>> = {
  classic: {
    dark: {
      low: [196, 138, 62],
      high: [246, 212, 146],
      scan: [72, 218, 176],
      star: [245, 226, 190],
      alpha: 0.9,
      additive: true,
    },
    light: {
      low: [15, 110, 88],
      high: [184, 124, 36],
      scan: [28, 128, 152],
      star: [166, 115, 38],
      alpha: 0.52,
      additive: false,
    },
  },
  nebula: {
    dark: {
      low: [54, 137, 255],
      high: [190, 120, 255],
      scan: [83, 245, 219],
      star: [255, 201, 154],
      alpha: 0.95,
      additive: true,
    },
    light: {
      low: [201, 93, 63],
      high: [116, 87, 200],
      scan: [0, 143, 154],
      star: [112, 81, 192],
      alpha: 0.5,
      additive: false,
    },
  },
};

type Star = { x: number; y: number; r: number; phase: number; speed: number };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * 透视点阵地形：一张由点组成的曲面在地平线下缓慢起伏，
 * 扫描光带周期性推向镜头，鼠标位置会在曲面上隆起并激起涟漪。
 * 页面隐藏时暂停；开启“减少动态效果”时只绘制一帧。
 */
export default function ParticleField({
  theme,
  palette: paletteKey,
}: {
  theme: ThemeMode;
  palette: ThemePalette;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const palette = palettes[paletteKey][theme];
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const pointer = {
      sx: -9999,
      sy: -9999,
      active: false,
      wx: 0,
      wz: 0,
      strength: 0,
    };
    let width = 0;
    let height = 0;
    let dpr = 1;
    let frame = 0;
    let focal = 1;
    let horizon = 0;
    let cx = 0;
    let xMax = 1;
    let dz = 1;
    let stars: Star[] = [];

    const camHeight = 1.25;
    const zNear = 1.5;
    const zFar = 15;
    const rows = 54;

    const layout = () => {
      focal = height * 0.95;
      horizon = height * 0.42;
      cx = width * 0.56;
      dz = (zFar - zNear) / rows;
      xMax = (zFar * (width * 0.6)) / focal + 1;
      const starCount = Math.round(Math.min(90, Math.max(30, width / 22)));
      stars = Array.from({ length: starCount }, () => ({
        x: Math.random() * width,
        y: Math.pow(Math.random(), 1.4) * horizon * 1.05,
        r: 0.35 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 0.9,
      }));
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      layout();
    };

    const surface = (x: number, z: number, t: number) =>
      0.32 * Math.sin(x * 0.42 + t * 0.32) * Math.cos(z * 0.36 - t * 0.24) +
      0.2 * Math.sin(x * 0.7 + z * 0.9 - t * 0.5) +
      0.07 * Math.sin(x * 1.6 - z * 1.25 + t * 0.9);

    const draw = (now: number) => {
      const t = now / 1000;
      ctx.clearRect(0, 0, width, height);

      const [sr, sg, sb] = palette.star;
      for (const s of stars) {
        const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
        const fade = 1 - s.y / (horizon * 1.1);
        ctx.fillStyle = `rgba(${sr},${sg},${sb},${0.55 * tw * fade * palette.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      const onGround = pointer.active && pointer.sy > horizon + 8;
      pointer.strength += ((onGround ? 1 : 0) - pointer.strength) * 0.05;
      if (onGround) {
        const pz = (camHeight * focal) / (pointer.sy - horizon);
        const px = ((pointer.sx - cx) * pz) / focal;
        pointer.wx += (px - pointer.wx) * 0.08;
        pointer.wz += (pz - pointer.wz) * 0.08;
      }

      const scanSpan = zFar - zNear + 6;
      const scanZ = zFar + 2 - ((t * 1.35) % scanSpan);

      if (palette.additive) ctx.globalCompositeOperation = "lighter";
      const [lr, lg, lb] = palette.low;
      const [hr, hg, hb] = palette.high;
      const [cr, cg, cb] = palette.scan;

      for (let i = rows; i >= 0; i--) {
        const z = zNear + i * dz;
        const depth = (z - zNear) / (zFar - zNear);
        const depthFade =
          Math.pow(1 - depth, 1.35) * clamp01(depth * 14 + 0.25);
        if (depthFade <= 0.01) continue;
        const scan = Math.exp(-((z - scanZ) ** 2) / 0.35);
        const size = 0.45 + 1.9 * (zNear / z);
        const visibleHalf = Math.min(xMax, ((width * 0.6 + 20) * z) / focal);
        const startCol = Math.ceil(-visibleHalf / dz);
        const endCol = Math.floor(visibleHalf / dz);
        const offset = (i % 2) * dz * 0.5;

        for (let c = startCol; c <= endCol; c++) {
          const x = c * dz + offset;
          let y = surface(x, z, t);
          if (pointer.strength > 0.01) {
            const ddx = x - pointer.wx;
            const ddz = (z - pointer.wz) * 1.2;
            const d2 = ddx * ddx + ddz * ddz;
            if (d2 < 9) {
              const d = Math.sqrt(d2);
              y +=
                pointer.strength *
                (0.42 * Math.exp(-d2 / 0.9) +
                  0.07 * Math.sin(d * 4.2 - t * 4) * Math.exp(-d2 / 3));
            }
          }
          const sx = cx + (x * focal) / z;
          const sy = horizon + ((camHeight - y) * focal) / z;
          if (sy < horizon - 40 || sy > height + 6 || sx < -6 || sx > width + 6)
            continue;

          const h = clamp01((y + 0.55) / 1.1);
          let r = lerp(lr, hr, h);
          let g = lerp(lg, hg, h);
          let b = lerp(lb, hb, h);
          if (scan > 0.02) {
            r = lerp(r, cr, scan);
            g = lerp(g, cg, scan);
            b = lerp(b, cb, scan);
          }
          const alpha = palette.alpha * depthFade * (0.22 + 0.6 * h + 0.75 * scan);
          if (alpha < 0.012) continue;
          ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${alpha > 1 ? 1 : alpha})`;
          const s = size * (1 + 0.6 * scan);
          ctx.fillRect(sx - s * 0.5, sy - s * 0.5, s, s);
        }
      }
      ctx.globalCompositeOperation = "source-over";

      if (!reduceMotion && !document.hidden) frame = requestAnimationFrame(draw);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const onVisibility = () => {
      if (!document.hidden && !reduceMotion) start();
    };
    const onMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.sx = event.clientX - rect.left;
      pointer.sy = event.clientY - rect.top;
      if (!pointer.active && pointer.sy > horizon + 8) {
        pointer.wz = (camHeight * focal) / (pointer.sy - horizon);
        pointer.wx = ((pointer.sx - cx) * pointer.wz) / focal;
      }
      pointer.active = true;
    };
    const onLeave = () => {
      pointer.active = false;
    };
    const observer = new ResizeObserver(() => {
      resize();
      if (reduceMotion) draw(performance.now());
    });

    resize();
    observer.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);
    if (!reduceMotion) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
    }
    start();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, [theme, paletteKey]);

  return <canvas ref={canvasRef} className="particle-field" aria-hidden="true" />;
}
