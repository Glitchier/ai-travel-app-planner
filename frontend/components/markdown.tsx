import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

// Raw HTML in the source is never rendered (react-markdown default), so AI output can't inject markup.
type Tag = "h3" | "h4" | "p" | "ul" | "ol" | "li" | "strong" | "blockquote" | "code" | "thead" | "th" | "td";
// react-markdown passes its AST `node` along; drop it so it never lands on the DOM.
const withoutNode = <P extends { node?: unknown }>(p: P) => {
  const rest = { ...p };
  delete rest.node;
  return rest;
};
function el(T: Tag, className: string) {
  function MarkdownElement(p: React.ComponentProps<Tag> & { node?: unknown }) {
    return <T className={className} {...(withoutNode(p) as object)} />;
  }
  return MarkdownElement;
}

const heading = el("h3", "mt-5 mb-2 text-base font-medium first:mt-0");
const components: Components = {
  h1: heading,
  h2: heading,
  h3: heading,
  h4: el("h4", "mt-4 mb-1.5 font-medium first:mt-0"),
  p: el("p", "my-2.5 first:mt-0 last:mb-0"),
  ul: el("ul", "my-2.5 list-disc space-y-1.5 pl-5 marker:text-primary"),
  ol: el("ol", "my-2.5 list-decimal space-y-1.5 pl-5 marker:text-muted-foreground"),
  li: el("li", "pl-1"),
  strong: el("strong", "font-medium text-foreground"),
  blockquote: el("blockquote", "my-3 border-l-2 border-primary pl-3 text-muted-foreground"),
  code: el("code", "rounded bg-muted px-1 py-0.5 text-[0.9em]"),
  thead: el("thead", "bg-muted text-xs text-muted-foreground uppercase"),
  th: el("th", "px-3 py-2 font-medium"),
  td: el("td", "border-t border-border px-3 py-2 align-top"),
  a: (p) => <a className="text-primary underline underline-offset-2" target="_blank" rel="noreferrer noopener" {...withoutNode(p)} />,
  hr: () => <hr className="my-4 border-border" />,
  table: (p) => (
    <div className="my-3 overflow-x-auto rounded-xl ring-1 ring-border">
      <table className="w-full text-left text-sm" {...withoutNode(p)} />
    </div>
  ),
};

export function Markdown({ children }: { children: string }) {
  return (
    <div className="text-sm leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
