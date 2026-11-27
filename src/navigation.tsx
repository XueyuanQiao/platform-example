import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { Dispatch, SetStateAction } from "react";

export const PageStateContext = createContext("initial");
const viewStates = new Map<string, unknown>();
export function useViewState<T>(
  name: string,
  initial: T,
): [T, Dispatch<SetStateAction<T>>] {
  const page = useContext(PageStateContext);
  const key = `${page}:${name}`;
  const [local, setLocal] = useState({
    key,
    value: viewStates.has(key) ? (viewStates.get(key) as T) : initial,
  });
  const value =
    local.key === key
      ? local.value
      : viewStates.has(key)
        ? (viewStates.get(key) as T)
        : initial;
  const setValue: Dispatch<SetStateAction<T>> = (next) => {
    const previous = viewStates.has(key) ? (viewStates.get(key) as T) : value;
    const result =
      typeof next === "function" ? (next as (value: T) => T)(previous) : next;
    viewStates.set(key, result);
    setLocal({ key, value: result });
  };
  return [value, setValue];
}

type DomState = {
  main: number;
  presentation: number;
  body: number;
  details: boolean[];
  presentationDetails: boolean[];
};
type Entry<T> = {
  id: string;
  depth: number;
  route: string;
  snapshot: T | null;
  dom: DomState | null;
};
const stateKey = "platformNavigation";
function readEntry<T>(route: string): Entry<T> {
  const saved = history.state?.[stateKey] as Entry<T> | undefined;
  return saved?.route === route
    ? saved
    : { id: crypto.randomUUID(), depth: 0, route, snapshot: null, dom: null };
}
function readDom(): DomState {
  return {
    main: document.getElementById("main-content")?.scrollTop ?? 0,
    presentation:
      document.querySelector(".presentation-content")?.scrollTop ?? 0,
    body: document.querySelector(".presentation-body")?.scrollTop ?? 0,
    details: [
      ...document.querySelectorAll<HTMLDetailsElement>("#main-content details"),
    ].map((node) => node.open),
    presentationDetails: [
      ...document.querySelectorAll<HTMLDetailsElement>(
        ".presentation-content details",
      ),
    ].map((node) => node.open),
  };
}

export function usePageNavigation<T>(
  route: string,
  capture: () => T,
  restore: (value: T) => void,
  onRoute: (route: string) => void,
) {
  const [entry, setEntry] = useState(() => readEntry<T>(route));
  const entryRef = useRef(entry);
  const current = useRef({ capture, restore, onRoute });
  current.current = { capture, restore, onRoute };
  const pending = useRef<DomState | null>(null);
  const save = () => {
    if (
      pending.current ||
      (history.state?.[stateKey]?.id &&
        history.state[stateKey].id !== entryRef.current.id)
    )
      return;
    const value = {
      ...entryRef.current,
      snapshot: current.current.capture(),
      dom: readDom(),
    };
    entryRef.current = value;
    history.replaceState({ ...history.state, [stateKey]: value }, "");
  };
  useEffect(() => {
    const listen = () => {
      const nextRoute = location.hash.slice(1) || "overview";
      const next = readEntry<T>(nextRoute);
      if (next.id === entryRef.current.id) return;
      entryRef.current = next;
      pending.current = next.dom;
      setEntry(next);
      current.current.onRoute(next.route);
      if (next.snapshot) current.current.restore(next.snapshot);
    };
    const scroll = () => save();
    window.addEventListener("popstate", listen);
    window.addEventListener("hashchange", listen);
    document.addEventListener("scroll", scroll, true);
    document.addEventListener("toggle", scroll, true);
    return () => {
      window.removeEventListener("popstate", listen);
      window.removeEventListener("hashchange", listen);
      document.removeEventListener("scroll", scroll, true);
      document.removeEventListener("toggle", scroll, true);
    };
  }, []);
  useEffect(() => {
    save();
  });
  useEffect(() => {
    const dom = pending.current;
    if (!dom) return;
    let done = false;
    const finish = () => {
      done = true;
      if (pending.current === dom) pending.current = null;
      observer.disconnect();
      clearTimeout(timer);
    };
    const apply = () => {
      if (done) return;
      const main = document.getElementById("main-content");
      const presentation = document.querySelector<HTMLElement>(
        ".presentation-content",
      );
      const body = document.querySelector<HTMLElement>(".presentation-body");
      if (main?.querySelector('[aria-busy="true"]')) return;
      for (const [selector, values] of [
        ["#main-content details", dom.details],
        [".presentation-content details", dom.presentationDetails],
      ] as const)
        document
          .querySelectorAll<HTMLDetailsElement>(selector)
          .forEach((node, i) => {
            if (values[i] !== undefined && node.open !== values[i])
              node.open = values[i];
          });
      main?.scrollTo({ top: dom.main, behavior: "instant" });
      presentation?.scrollTo({ top: dom.presentation, behavior: "instant" });
      body?.scrollTo({ top: dom.body, behavior: "instant" });
      if (
        main &&
        main.scrollHeight - main.clientHeight >= dom.main &&
        (!dom.presentation ||
          (presentation &&
            presentation.scrollHeight - presentation.clientHeight >=
              dom.presentation)) &&
        (!dom.body ||
          (body && body.scrollHeight - body.clientHeight >= dom.body))
      )
        finish();
    };
    const observer = new MutationObserver(apply);
    observer.observe(document.body, { childList: true, subtree: true });
    const timer = setTimeout(finish, 2500);
    const frame = requestAnimationFrame(apply);
    window.addEventListener("wheel", finish, { once: true, passive: true });
    window.addEventListener("touchstart", finish, {
      once: true,
      passive: true,
    });
    return () => {
      finish();
      cancelAnimationFrame(frame);
      window.removeEventListener("wheel", finish);
      window.removeEventListener("touchstart", finish);
    };
  }, [entry.id, route]);
  const navigate = (next: string, force = false) => {
    if (next === route && !force) return;
    save();
    const value: Entry<T> = {
      id: crypto.randomUUID(),
      depth: entryRef.current.depth + 1,
      route: next,
      snapshot: null,
      dom: null,
    };
    history.pushState({ ...history.state, [stateKey]: value }, "", `#${next}`);
    pending.current = {
      main: 0,
      presentation: 0,
      body: 0,
      details: [],
      presentationDetails: [],
    };
    entryRef.current = value;
    setEntry(value);
    current.current.onRoute(next);
  };
  const back = () => {
    if (entryRef.current.depth > 0) {
      save();
      history.back();
    }
  };
  return { navigate, back, canGoBack: entry.depth > 0, key: entry.id };
}
