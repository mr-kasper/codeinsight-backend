"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";

import "highlight.js/styles/github-dark.css";
import "./markdown.css";

interface MarkdownRendererProps {
    content?: string | null;
}

export default function MarkdownRenderer({
    content,
}: MarkdownRendererProps) {
    if (!content?.trim()) return null;

    return (
        <div className="markdown-content">
        <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        >
        {content}
        </ReactMarkdown>
        </div>
    );
}
