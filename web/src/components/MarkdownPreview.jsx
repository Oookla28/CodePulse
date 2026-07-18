import { useState } from "react";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { Check, Copy } from "lucide-react";
import "katex/dist/katex.min.css";
import "../markdown-preview.css";

/** Normalize contest/LLM LaTeX delimiters outside code spans and fences. */
export function normalizeMathDelimiters(source) {
  const chunks = String(source || "")
    .replace(/\r\n?/g, "\n")
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~|`[^`\n]*`)/g);

  return chunks.map((chunk, index) => {
    if (index % 2 === 1) return chunk;
    return chunk
      .replace(/\\{1,2}\[\s*([\s\S]*?)\s*\\{1,2}\]/g, (_, math) => `\n$$\n${math.trim()}\n$$\n`)
      .replace(/\\{1,2}\(\s*([\s\S]*?)\s*\\{1,2}\)/g, (_, math) => `$${math.trim()}$`);
  }).join("");
}

function getText(node) {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(getText).join("");
  return node?.props ? getText(node.props.children) : "";
}

function MarkdownCodeBlock({ children }) {
  const [copied, setCopied] = useState(false);
  const codeChild = Array.isArray(children) ? children[0] : children;
  const className = codeChild?.props?.className || "";
  const language = className.match(/language-([^\s]+)/)?.[1] || "code";
  const code = getText(codeChild).replace(/\n$/, "");

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="md-code-block">
      <div className="md-code-toolbar">
        <span>{language}</span>
        <button type="button" onClick={copy} aria-label="复制代码" title="复制代码">
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? "已复制" : "复制"}
        </button>
      </div>
      <pre><code className={className}>{code}</code></pre>
    </div>
  );
}

const markdownComponents = {
  pre: MarkdownCodeBlock,
  table: ({ children }) => (
    <div className="md-table-wrap" role="region" aria-label="表格，可横向滚动" tabIndex="0">
      <table>{children}</table>
    </div>
  ),
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">{children}</a>
  ),
  input: (props) => <input {...props} disabled />,
};

export default function MarkdownPreview({ content, className = "" }) {
  const normalized = normalizeMathDelimiters(content);
  return (
    <div className={`markdown-preview ${className}`.trim()}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, [remarkMath, { singleDollarTextMath: true }]]}
        rehypePlugins={[[rehypeKatex, {
          throwOnError: false,
          strict: "ignore",
          trust: false,
          output: "htmlAndMathml",
        }]]}
        components={markdownComponents}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
}
