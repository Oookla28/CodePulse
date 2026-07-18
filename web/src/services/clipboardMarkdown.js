function inlineMathCandidates(markdown) {
  return markdown.replace(/\b([A-Za-z0-9]+(?:(?:\^|_)\{[^}\n]+\})+)/g, (value, expression, offset, source) => {
    const before = source[offset - 1];
    return before === "$" ? value : `$${expression}$`;
  });
}

export function htmlToMarkdown(html) {
  if (!html || typeof DOMParser === "undefined") return "";
  const document = new DOMParser().parseFromString(html, "text/html");

  const walk = (node, context = {}) => {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || "";
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const tag = node.tagName.toLowerCase();
    if (["script", "style", "noscript"].includes(tag)) return "";
    if (tag === "br") return "\n";
    if (tag === "sup") return `^{${[...node.childNodes].map((child) => walk(child, context)).join("").trim()}}`;
    if (tag === "sub") return `_{${[...node.childNodes].map((child) => walk(child, context)).join("").trim()}}`;
    if (tag === "pre") return `\n\n\`\`\`text\n${node.textContent.replace(/^\n|\n$/g, "")}\n\`\`\`\n\n`;
    if (tag === "code") return context.inPre ? node.textContent : `\`${node.textContent}\``;

    const children = [...node.childNodes].map((child) => walk(child, { ...context, inPre: context.inPre || tag === "pre" })).join("");
    if (/^h[1-6]$/.test(tag)) return `\n\n${"#".repeat(Number(tag[1]))} ${children.trim()}\n\n`;
    if (tag === "li") return `\n- ${children.trim()}`;
    if (tag === "blockquote") return `\n\n${children.trim().split("\n").map((line) => `> ${line}`).join("\n")}\n\n`;
    if (tag === "a") return `[${children.trim()}](${node.getAttribute("href") || ""})`;
    if (tag === "strong" || tag === "b") return `**${children}**`;
    if (tag === "em" || tag === "i") return `*${children}*`;
    if (["p", "div", "section", "article", "header", "footer", "ul", "ol", "table", "tr"].includes(tag)) return `\n${children.trim()}\n`;
    if (["td", "th"].includes(tag)) return `${children.trim()} | `;
    return children;
  };

  return inlineMathCandidates(walk(document.body)).replace(/\n{3,}/g, "\n\n").trim();
}

export function pasteRichStatement(event, currentValue, update) {
  const html = event.clipboardData?.getData("text/html");
  if (!html) return false;
  const markdown = htmlToMarkdown(html);
  if (!markdown) return false;
  event.preventDefault();
  const target = event.currentTarget;
  const start = target.selectionStart ?? currentValue.length;
  const end = target.selectionEnd ?? start;
  update(`${currentValue.slice(0, start)}${markdown}${currentValue.slice(end)}`);
  return true;
}
