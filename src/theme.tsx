import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { flushSync } from "react-dom";
import { ConfigProvider, theme as antdTheme } from "antd";
import type { ThemeConfig } from "antd";
import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import zhCN from "antd/locale/zh_CN";

export type ThemeMode = "light" | "dark";
export type ThemePalette = "classic" | "nebula";
export type ThemePreset =
  | "classic-light"
  | "classic-dark"
  | "nebula-light"
  | "nebula-dark";

interface PresetMeta {
  id: ThemePreset;
  mode: ThemeMode;
  palette: ThemePalette;
  label: string;
  fullLabel: string;
  themeColor: string;
}

const PRESETS: PresetMeta[] = [
  {
    id: "classic-light",
    mode: "light",
    palette: "classic",
    label: "松烟",
    fullLabel: "云母松烟 · 浅色",
    themeColor: "#f2f5f3",
  },
  {
    id: "classic-dark",
    mode: "dark",
    palette: "classic",
    label: "流金",
    fullLabel: "曜石流金 · 深色",
    themeColor: "#0c0d10",
  },
  {
    id: "nebula-light",
    mode: "light",
    palette: "nebula",
    label: "暖砂",
    fullLabel: "暖砂赤陶 · 浅色",
    themeColor: "#f7f1eb",
  },
  {
    id: "nebula-dark",
    mode: "dark",
    palette: "nebula",
    label: "星云",
    fullLabel: "深海星云 · 深色",
    themeColor: "#071326",
  },
];

const PRESET_MAP: Record<ThemePreset, PresetMeta> = Object.fromEntries(
  PRESETS.map((p) => [p.id, p]),
) as Record<ThemePreset, PresetMeta>;

const STORAGE_KEY = "platform-example.theme";
const LEGACY_PALETTE_KEY = "platform-example.palette";

function toPreset(palette: ThemePalette, mode: ThemeMode): ThemePreset {
  return `${palette}-${mode}` as ThemePreset;
}

function readPreset(): ThemePreset {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v && v in PRESET_MAP) return v as ThemePreset;
    if (v === "light" || v === "dark") {
      const legacyPalette =
        localStorage.getItem(LEGACY_PALETTE_KEY) === "nebula"
          ? "nebula"
          : "classic";
      return toPreset(legacyPalette, v);
    }
  } catch {
    /* 受限浏览器使用默认主题 */
  }
  return "classic-dark";
}

function applyPreset(preset: ThemePreset) {
  const meta = PRESET_MAP[preset];
  const root = document.documentElement;
  root.dataset.theme = meta.mode;
  root.dataset.palette = meta.palette;
  root.style.colorScheme = meta.mode;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", meta.themeColor);
}

const fontFamily =
  'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

const configs: Record<ThemePalette, Record<ThemeMode, ThemeConfig>> = {
  classic: {
    light: {
      algorithm: antdTheme.defaultAlgorithm,
      token: {
        colorPrimary: "#0f6e58",
        colorInfo: "#0f6e58",
        colorSuccess: "#13795b",
        colorWarning: "#b57922",
        colorError: "#c23d4b",
        colorText: "#13201d",
        colorTextSecondary: "#5c6f69",
        colorBorder: "#cfddd7",
        colorBorderSecondary: "#dfe9e5",
        colorBgLayout: "transparent",
        colorBgContainer: "#ffffff",
        colorBgElevated: "#f9fbfa",
        fontFamily,
        borderRadius: 10,
        controlHeight: 36,
      },
      components: {
        Button: { primaryShadow: "none" },
        Table: {
          colorBgContainer: "transparent",
          headerBg: "rgba(15, 110, 88, 0.05)",
          rowHoverBg: "rgba(15, 110, 88, 0.038)",
        },
        Segmented: { trackBg: "rgba(18, 56, 48, 0.065)" },
      },
    },
    dark: {
      algorithm: antdTheme.darkAlgorithm,
      token: {
        colorPrimary: "#d9a44d",
        colorInfo: "#d9a44d",
        colorSuccess: "#46c9a2",
        colorWarning: "#f0b85c",
        colorError: "#e87d7d",
        colorText: "#f7f5f0",
        colorTextSecondary: "#a8a296",
        colorBorder: "#3a362e",
        colorBorderSecondary: "#282620",
        colorBgLayout: "transparent",
        colorBgContainer: "#16181f",
        colorBgElevated: "#1d2028",
        fontFamily,
        borderRadius: 10,
        controlHeight: 36,
      },
      components: {
        Button: { primaryShadow: "none" },
        Table: {
          colorBgContainer: "transparent",
          headerBg: "rgba(229, 181, 103, 0.06)",
          rowHoverBg: "rgba(229, 181, 103, 0.045)",
        },
        Segmented: { trackBg: "rgba(229, 181, 103, 0.075)" },
      },
    },
  },
  nebula: {
    light: {
      algorithm: antdTheme.defaultAlgorithm,
      token: {
        colorPrimary: "#c95d3f",
        colorInfo: "#008f9a",
        colorSuccess: "#16835f",
        colorWarning: "#a06415",
        colorError: "#c43b4f",
        colorText: "#2b2431",
        colorTextSecondary: "#675c6b",
        colorBorder: "#e4d6cc",
        colorBorderSecondary: "#eee2da",
        colorBgLayout: "transparent",
        colorBgContainer: "#fffaf6",
        colorBgElevated: "#fffdfb",
        fontFamily,
        borderRadius: 10,
        controlHeight: 36,
      },
      components: {
        Button: { primaryShadow: "none" },
        Table: {
          colorBgContainer: "transparent",
          headerBg: "#f3e7df",
          rowHoverBg: "#fff2eb",
        },
        Segmented: { trackBg: "#f2e6df", itemSelectedBg: "#fffdfb" },
        Select: { optionActiveBg: "#f6eae3", optionSelectedBg: "#f8dfd5" },
      },
    },
    dark: {
      algorithm: antdTheme.darkAlgorithm,
      token: {
        colorPrimary: "#6ab6ff",
        colorInfo: "#55e6d7",
        colorSuccess: "#52d7ae",
        colorWarning: "#ffd07c",
        colorError: "#ff8d9e",
        colorText: "#f7f8ff",
        colorTextSecondary: "#b9c8de",
        colorTextLightSolid: "#071326",
        colorBorder: "#294563",
        colorBorderSecondary: "#1f3855",
        colorBgLayout: "transparent",
        colorBgContainer: "#0e2038",
        colorBgElevated: "#132c4c",
        fontFamily,
        borderRadius: 10,
        controlHeight: 36,
      },
      components: {
        Button: { primaryShadow: "none" },
        Table: {
          colorBgContainer: "transparent",
          headerBg: "#102741",
          rowHoverBg: "#153252",
        },
        Segmented: { trackBg: "#0b1c33", itemSelectedBg: "#1e4772" },
        Select: { optionActiveBg: "#153252", optionSelectedBg: "#163b66" },
      },
    },
  },
};

interface ThemeContextValue {
  preset: ThemePreset;
  theme: ThemeMode;
  palette: ThemePalette;
  setPreset: (next: ThemePreset, event?: MouseEvent) => void;
  setThemeMode: (next: ThemeMode, event?: MouseEvent) => void;
  setPaletteMode: (next: ThemePalette, event?: MouseEvent) => void;
  toggleTheme: (event?: MouseEvent) => void;
}
const ThemeContext = createContext<ThemeContextValue>({
  preset: "classic-dark",
  theme: "dark",
  palette: "classic",
  setPreset: () => undefined,
  setThemeMode: () => undefined,
  setPaletteMode: () => undefined,
  toggleTheme: () => undefined,
});
export const useTheme = () => useContext(ThemeContext);

export function ThemeSwitch() {
  const { preset, setPreset } = useTheme();
  return (
    <div
      className={"theme-switch is-" + preset}
      role="radiogroup"
      aria-label="主题切换"
    >
      <span className="theme-switch-thumb" aria-hidden="true" />
      {PRESETS.map((item) => {
        const Icon = item.mode === "light" ? SunOutlined : MoonOutlined;
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={preset === item.id}
            title={item.fullLabel}
            onClick={(e) => setPreset(item.id, e)}
          >
            <Icon className={"theme-icon is-" + item.id} />
            <em>{item.label}</em>
          </button>
        );
      })}
    </div>
  );
}

function runTransition(commit: () => void, event?: MouseEvent) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!("startViewTransition" in document) || reduce) {
    commit();
    return;
  }
  const x = event?.clientX ?? window.innerWidth - 60;
  const y = event?.clientY ?? 32;
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );
  const transition = document.startViewTransition(commit);
  transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 720,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => undefined);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preset, setPresetState] = useState<ThemePreset>(() => {
    const initial = readPreset();
    applyPreset(initial);
    return initial;
  });

  const { mode: theme, palette } = PRESET_MAP[preset];

  const setPreset = useCallback(
    (next: ThemePreset, event?: MouseEvent) => {
      if (next === preset) return;
      runTransition(() => {
        flushSync(() => setPresetState(next));
        applyPreset(next);
        try {
          localStorage.setItem(STORAGE_KEY, next);
          localStorage.removeItem(LEGACY_PALETTE_KEY);
        } catch {
          /* 忽略存储失败 */
        }
      }, event);
    },
    [preset],
  );

  const setThemeMode = useCallback(
    (next: ThemeMode, event?: MouseEvent) => {
      setPreset(toPreset(palette, next), event);
    },
    [palette, setPreset],
  );

  const setPaletteMode = useCallback(
    (next: ThemePalette, event?: MouseEvent) => {
      setPreset(toPreset(next, theme), event);
    },
    [theme, setPreset],
  );

  const toggleTheme = useCallback(
    (event?: MouseEvent) => {
      setPreset(toPreset(palette, theme === "dark" ? "light" : "dark"), event);
    },
    [palette, theme, setPreset],
  );

  const value = useMemo(
    () => ({
      preset,
      theme,
      palette,
      setPreset,
      setThemeMode,
      setPaletteMode,
      toggleTheme,
    }),
    [
      preset,
      theme,
      palette,
      setPreset,
      setThemeMode,
      setPaletteMode,
      toggleTheme,
    ],
  );
  return (
    <ThemeContext.Provider value={value}>
      <ConfigProvider locale={zhCN} theme={configs[palette][theme]}>
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}
