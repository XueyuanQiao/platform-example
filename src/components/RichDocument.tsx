import { useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Button, Image, Modal, Select, Skeleton } from "antd";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  LinkOutlined,
  ExportOutlined,
  FileTextOutlined,
} from "@ant-design/icons";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { useViewState } from "../navigation";
import { MaterialTitlesContext } from "../materialTitles";

type MdNode = { type: string; value?: string; children?: MdNode[] };
// Support <br> line breaks in Markdown tables without enabling raw HTML.
function lineBreaks() {
  return (tree: MdNode) => {
    const walk = (node: MdNode) => {
      node.children?.forEach((child) => {
        if (child.type === "html" && /^<br\s*\/?>$/i.test(child.value ?? "")) {
          child.type = "break";
          delete child.value;
        } else walk(child);
      });
    };
    walk(tree);
  };
}
function Diagram({ source }: { source: string }) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const [svg, setSvg] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    import("mermaid").then(async ({ default: mermaid }) => {
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: "neutral",
        flowchart: { htmlLabels: false },
      });
      try {
        const result = await mermaid.render("diagram" + id, source);
        if (active) setSvg(result.svg);
      } catch {
        if (active) setFailed(true);
      }
    });
    return () => {
      active = false;
    };
  }, [id, source]);
  return failed ? (
    <pre className="diagram-source">{source}</pre>
  ) : svg ? (
    <div
      className="document-diagram"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  ) : (
    <Skeleton active paragraph={{ rows: 3 }} />
  );
}
function plain(value: string) {
  return value
    .replace(/\\([\W_])/g, "$1")
    .replace(/[*`#]/g, "")
    .trim();
}

export function documentSections(content: string) {
  const lines = content.split("\n");
  const result: { title: string; body: string }[] = [];
  let fence = false;
  let title = "正文";
  let body: string[] = [];
  for (const line of lines) {
    if (/^\s*```/.test(line)) fence = !fence;
    if (!fence && /^## /.test(line)) {
      if (body.join("\n").trim()) result.push({ title, body: body.join("\n") });
      title = plain(line.slice(3));
      body = [];
    }
    body.push(line);
  }
  if (body.join("\n").trim()) result.push({ title, body: body.join("\n") });
  return result;
}

export default function RichDocument({
  content,
  onOpen,
  onReference,
}: {
  content: string;
  onOpen: (id: string) => void;
  onReference: (url: string) => void;
}) {
  const titles = useContext(MaterialTitlesContext);
  const readableContent = useMemo(() => {
    const withoutTitle = content.replace(/^\s*# [^\n]+\n*/, "");
    return withoutTitle.trim() ? withoutTitle : content;
  }, [content]);
  const sections = useMemo(
    () => documentSections(readableContent),
    [readableContent],
  );
  const [section, setSection] = useViewState(
    `document-section:${content.length}:${content.slice(0, 80)}`,
    0,
  );
  const root = useRef<HTMLDivElement>(null);
  const long = content.length > 45000 && sections.length > 1;
  const index = Math.min(section, sections.length - 1);
  const select = (next: number) => {
    setSection(next);
    if (!long) {
      const headings = root.current?.querySelectorAll("h2");
      const offset = sections[0]?.title === "正文" ? 1 : 0;
      if (next === 0)
        root.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      else
        headings?.[next - offset]?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
    } else root.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <div className="rich-document" ref={root}>
      {sections.length > 1 && (
        <nav className="document-outline" aria-label="文档章节">
          <span>{long ? "分章阅读" : "本页目录"}</span>
          <Select
            aria-label="选择文档章节"
            value={index}
            onChange={select}
            options={sections.map((s, i) => ({ label: s.title, value: i }))}
            popupMatchSelectWidth={false}
          />
          {long && (
            <small>
              {index + 1} / {sections.length}
            </small>
          )}
        </nav>
      )}
      <Image.PreviewGroup>
        <div className="artifact-markdown native-markdown">
          <Markdown
            remarkPlugins={[remarkGfm, lineBreaks]}
            skipHtml
            components={{
              a: ({ href, children }) => (
                <a
                  href={href}
                  target={
                    /^https?:\/\//.test(href ?? "") ? "_blank" : undefined
                  }
                  rel={
                    /^https?:\/\//.test(href ?? "")
                      ? "noopener noreferrer"
                      : undefined
                  }
                  title={
                    href?.startsWith("#artifact/")
                      ? "站内归档"
                      : /^https?:\/\//.test(href ?? "")
                        ? "外部链接 · 新标签页"
                        : undefined
                  }
                  onClick={(e) => {
                    if (/^https?:\/\//.test(href ?? "")) return;
                    e.preventDefault();
                    if (href?.startsWith("#artifact/")) onOpen(href.slice(10));
                    else if (href?.startsWith("#")) {
                      const anchor =
                        href.length > 1
                          ? document.getElementById(
                              decodeURIComponent(href.slice(1)),
                            )
                          : root.current;
                      anchor?.scrollIntoView({ behavior: "smooth" });
                    } else if (href) onReference(href);
                  }}
                >
                  {href?.startsWith("#artifact/")
                    ? (titles[href.slice(10)] ?? children)
                    : children}
                  {href?.startsWith("#artifact/") ? (
                    <FileTextOutlined className="inline-reference-icon" />
                  ) : (
                    <ExportOutlined className="inline-reference-icon" />
                  )}
                </a>
              ),
              img: ({ src, alt }) =>
                src?.startsWith("/api/") ? (
                  <Image loading="lazy" src={src} alt={alt || "示例截图"} />
                ) : (
                  <button
                    className="document-reference"
                    onClick={() => onReference(src || "")}
                  >
                    查看图片引用：{alt || "外部图片"}
                  </button>
                ),
              pre: ({ children }) => (
                <div className="document-code-block">{children}</div>
              ),
              code: ({ children, className }) =>
                className?.includes("language-mermaid") ? (
                  <Diagram source={String(children).trim()} />
                ) : (
                  <code className={className}>{children}</code>
                ),
              table: ({ children }) => (
                <div className="document-table-scroll">
                  <table>{children}</table>
                </div>
              ),
            }}
          >
            {long
              ? (sections[index]?.body ?? readableContent)
              : readableContent}
          </Markdown>
        </div>
      </Image.PreviewGroup>
      {long && (
        <nav className="document-section-pager">
          <Button
            disabled={index === 0}
            onClick={() => select(index - 1)}
            icon={<ArrowLeftOutlined />}
          >
            上一章
          </Button>
          <span>{sections[index]?.title}</span>
          <Button
            disabled={index === sections.length - 1}
            onClick={() => select(index + 1)}
          >
            下一章 <ArrowRightOutlined />
          </Button>
        </nav>
      )}
    </div>
  );
}

export function ReferenceDialog({
  url,
  onClose,
}: {
  url: string;
  onClose: () => void;
}) {
  return (
    <Modal
      open={!!url}
      onCancel={onClose}
      title="外部引用"
      footer={<Button onClick={onClose}>继续阅读</Button>}
    >
      <p>这条引用的正文或附件未包含在当前模板快照中，当前阅读位置已保留。</p>
      <p className="reference-url">{url}</p>
      {/^https?:\/\//.test(url) && (
        <a href={url} target="_blank" rel="noreferrer">
          单独打开地址 <LinkOutlined />
        </a>
      )}
    </Modal>
  );
}

export function Definition({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return children ? (
    <section className="case-definition">
      <span>{label}</span>
      <div>{children}</div>
    </section>
  ) : null;
}
