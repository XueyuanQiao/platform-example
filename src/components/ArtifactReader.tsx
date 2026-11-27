import { useEffect, useRef, useState } from "react";
import { Alert, Button, Modal, Skeleton, Space, Tag } from "antd";
import { ArrowDownOutlined, LinkOutlined } from "@ant-design/icons";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Artifact } from "../types";

type Content = Artifact & { content: string | null };
export default function ArtifactReader({
  id,
  onClose,
  onOpen,
}: {
  id: string;
  onClose: () => void;
  onOpen: (id: string) => void;
}) {
  const [record, setRecord] = useState<Content>();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!id) {
      setRecord(undefined);
      return;
    }
    const abort = new AbortController();
    setRecord(undefined);
    setError("");
    fetch(`/api/artifacts/${encodeURIComponent(id)}/content`, {
      signal: abort.signal,
    })
      .then(async (r) => {
        if (!r.ok) {
          const data = await r.json();
          throw Error(data.detail || "产物读取失败");
        }
        return r.json();
      })
      .then(setRecord)
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => abort.abort();
  }, [id, retry]);
  return (
    <Modal
      open={!!id}
      title={record?.title ?? "查阅产物"}
      onCancel={onClose}
      width={1100}
      destroyOnHidden
      footer={
        record ? (
          <Space wrap>
            {record.sourceUrl && (
              <a href={record.sourceUrl} target="_blank" rel="noreferrer">
                <LinkOutlined /> 原始来源
              </a>
            )}
            <a href={record.downloadUrl} download>
              <ArrowDownOutlined /> 下载原件
            </a>
            <Button onClick={onClose}>关闭</Button>
          </Space>
        ) : null
      }
    >
      <div className="artifact-reader" ref={body}>
        {error ? (
          <Alert
            type="error"
            title={error}
            action={
              <Button onClick={() => setRetry((v) => v + 1)}>重试</Button>
            }
          />
        ) : !record ? (
          <Skeleton active paragraph={{ rows: 12 }} />
        ) : (
          <>
            <div className="artifact-reader-meta">
              <Space wrap>
                <Tag>{record.track}</Tag>
                <Tag>{record.status}</Tag>
                <span>归档快照 {record.snapshotDate}</span>
                {record.sourceRevision && (
                  <code>
                    {record.sourceRepository} ·{" "}
                    {record.sourceRevision.slice(0, 10)}
                  </code>
                )}
              </Space>
              <span className="artifact-hash" title={record.sha256}>
                SHA-256 · {record.sha256.slice(0, 16)}
              </span>
            </div>
            {record.kind === "pdf" ? (
              <iframe
                title={record.title}
                className="pdf-frame"
                src={record.downloadUrl + "?download=false"}
              />
            ) : record.kind === "json" || record.kind === "code" ? (
              <pre className="raw-json">
                {record.kind === "json"
                  ? JSON.stringify(JSON.parse(record.content ?? "{}"), null, 2)
                  : record.content}
              </pre>
            ) : (
              <div className="artifact-markdown">
                <Markdown
                  remarkPlugins={[remarkGfm]}
                  skipHtml
                  components={{
                    a: ({ href, children }) => (
                      <a
                        href={href}
                        target={href?.startsWith("#") ? undefined : "_blank"}
                        rel="noreferrer"
                        onClick={(e) => {
                          if (href?.startsWith("#artifact/")) {
                            e.preventDefault();
                            onOpen(href.slice(10));
                            body.current?.scrollTo({ top: 0 });
                          } else if (href?.startsWith("#")) e.preventDefault();
                        }}
                      >
                        {children}
                      </a>
                    ),
                    img: ({ alt, src }) => (
                      <a href={src} target="_blank" rel="noreferrer">
                        {alt || "查看原始图片"}
                      </a>
                    ),
                  }}
                >
                  {record.content}
                </Markdown>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}
