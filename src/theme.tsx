import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { flushSync } from "react-dom";
import { ConfigProvider, theme as antdTheme } from "antd";
import type { ThemeConfig } from "antd";
import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import zhCN from "antd/locale/zh_CN";

export type ThemeMode = "light" | "dark";
const STORAGE_KEY = "platform-example.theme";

function readTheme(): ThemeMode {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "light" || v === "dark") return v;
  } catch {
    /* 受限浏览器使用默认主题 */
  }
  return "dark";
}

function applyTheme(mode: ThemeMode) {
  const root = document.documentElement;
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", mode === "dark" ? "#0c0d10" : "#f2f5f3");
}

const fontFamily =
  'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

const configs: Record<ThemeMode, ThemeConfig> = {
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
};

interface ThemeContextValue {
  theme: ThemeMode;
  setThemeMode: (next: ThemeMode, event?: MouseEvent) => void;
  toggleTheme: (event?: MouseEvent) => void;
}
const ThemeContext = createContext<ThemeContextValue>({
  theme: "dark",
  setThemeMode: () => undefined,
  toggleTheme: () => undefined,
});
export const useTheme = () => useContext(ThemeContext);

export function ThemeSwitch() {
  const { theme, setThemeMode } = useTheme();
  return (
    <div
      className={"theme-switch is-" + theme}
      role="group"
      aria-label="主题切换"
    >
      <span className="theme-switch-thumb" aria-hidden="true" />
      <button
        type="button"
        aria-pressed={theme === "light"}
        onClick={(e) => setThemeMode("light", e)}
      >
        <SunOutlined />
        <em>浅色</em>
      </button>
      <button
        type="button"
        aria-pressed={theme === "dark"}
        onClick={(e) => setThemeMode("dark", e)}
      >
        <MoonOutlined />
        <em>深色</em>
      </button>
    </div>
  );
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const t = readTheme();
    applyTheme(t);
    return t;
  });

  const setThemeMode = useCallback(
    (next: ThemeMode, event?: MouseEvent) => {
      if (next === theme) return;
      const commit = () => {
        flushSync(() => setTheme(next));
        applyTheme(next);
        try {
          localStorage.setItem(STORAGE_KEY, next);
        } catch {
          /* 忽略存储失败 */
        }
      };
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
    },
    [theme],
  );

  const toggleTheme = useCallback(
    (event?: MouseEvent) => {
      setThemeMode(theme === "dark" ? "light" : "dark", event);
    },
    [theme, setThemeMode],
  );

  const value = useMemo(
    () => ({ theme, setThemeMode, toggleTheme }),
    [theme, setThemeMode, toggleTheme],
  );
  return (
    <ThemeContext.Provider value={value}>
      <ConfigProvider locale={zhCN} theme={configs[theme]}>
        {children}
      </ConfigProvider>
    </ThemeContext.Provider>
  );
}
