export interface DiffBlock {
  kind: string;
  text: string;
}

export interface WordSegment {
  type: "equal" | "added" | "removed";
  value: string;
}

export type BlockDiffType = "unchanged" | "added" | "removed" | "modified";

export interface BlockDiffItem {
  type: BlockDiffType;
  leftBlock?: DiffBlock; // Submitted revision (latest_revision_version)
  rightBlock?: DiffBlock; // Currently published version (latest_publish_version)
  wordDiff?: WordSegment[];
}

interface TipTapNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
}

function extractInlineText(node: TipTapNode): string {
  if (node.type === "text") {
    return node.text || "";
  }
  if (node.type === "hardBreak") {
    return "\n";
  }
  if (node.type === "image") {
    const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "image";
    const src = typeof node.attrs?.src === "string" ? node.attrs.src : "";
    return `[Image: ${alt}${src ? ` (${src})` : ""}]`;
  }
  if (Array.isArray(node.content)) {
    return node.content.map(extractInlineText).join("");
  }
  return "";
}

export function extractTipTapBlocks(doc: unknown): DiffBlock[] {
  if (!doc || typeof doc !== "object") return [];
  const root = doc as TipTapNode;
  if (!Array.isArray(root.content)) return [];

  const blocks: DiffBlock[] = [];

  for (const node of root.content) {
    const type = node.type || "paragraph";

    if (type === "heading") {
      const level = typeof node.attrs?.level === "number" ? node.attrs.level : 2;
      const text = extractInlineText(node).trim();
      if (text) blocks.push({ kind: `H${level}`, text });
    } else if (type === "bulletList" || type === "orderedList") {
      const items = Array.isArray(node.content) ? node.content : [];
      items.forEach((item, idx) => {
        const text = extractInlineText(item).trim();
        if (text) {
          blocks.push({
            kind: type === "orderedList" ? `${idx + 1}.` : "•",
            text,
          });
        }
      });
    } else if (type === "codeBlock") {
      const lang = typeof node.attrs?.language === "string" ? node.attrs.language : "code";
      const text = extractInlineText(node);
      blocks.push({ kind: `CODE (${lang})`, text });
    } else if (type === "blockquote") {
      const text = extractInlineText(node).trim();
      if (text) blocks.push({ kind: "QUOTE", text });
    } else if (type === "horizontalRule") {
      blocks.push({ kind: "HR", text: "---" });
    } else if (type === "image") {
      const text = extractInlineText(node);
      if (text) blocks.push({ kind: "IMAGE", text });
    } else {
      const text = extractInlineText(node).trim();
      if (text) blocks.push({ kind: "PARA", text });
    }
  }

  return blocks;
}

/**
 * Longest Common Subsequence diff on tokens (words + whitespace).
 */
export function diffWords(oldText: string, newText: string): WordSegment[] {
  const oldTokens = oldText.split(/(\s+)/).filter((t) => t.length > 0);
  const newTokens = newText.split(/(\s+)/).filter((t) => t.length > 0);

  const m = oldTokens.length;
  const n = newTokens.length;

  // Fallback for very large blocks to keep O(n) fast
  if (m * n > 40000) {
    return [
      { type: "removed", value: oldText },
      { type: "added", value: newText },
    ];
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldTokens[i] === newTokens[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const segments: WordSegment[] = [];
  let i = 0;
  let j = 0;

  const pushSeg = (type: WordSegment["type"], value: string) => {
    const last = segments[segments.length - 1];
    if (last && last.type === type) {
      last.value += value;
    } else {
      segments.push({ type, value });
    }
  };

  while (i < m && j < n) {
    if (oldTokens[i] === newTokens[j]) {
      pushSeg("equal", oldTokens[i]);
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      pushSeg("removed", oldTokens[i]);
      i++;
    } else {
      pushSeg("added", newTokens[j]);
      j++;
    }
  }
  while (i < m) {
    pushSeg("removed", oldTokens[i++]);
  }
  while (j < n) {
    pushSeg("added", newTokens[j++]);
  }

  return segments;
}

/**
 * Computes block-level diff between:
 * - left (submitted draft / latest_revision_version)
 * - right (currently published / latest_publish_version)
 */
export function computeTipTapDiff(
  draftDoc: unknown,
  publishedDoc: unknown | null
): {
  items: BlockDiffItem[];
  stats: { added: number; removed: number; modified: number; unchanged: number };
} {
  const draftBlocks = extractTipTapBlocks(draftDoc);

  if (!publishedDoc) {
    return {
      items: draftBlocks.map((b) => ({
        type: "added",
        leftBlock: b,
      })),
      stats: {
        added: draftBlocks.length,
        removed: 0,
        modified: 0,
        unchanged: 0,
      },
    };
  }

  const pubBlocks = extractTipTapBlocks(publishedDoc);
  const m = pubBlocks.length;
  const n = draftBlocks.length;

  const keyOf = (b: DiffBlock) => `${b.kind}::${b.text}`;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (keyOf(pubBlocks[i]) === keyOf(draftBlocks[j])) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const rawOps: Array<{ type: "unchanged" | "removed" | "added"; pub?: DiffBlock; draft?: DiffBlock }> = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (keyOf(pubBlocks[i]) === keyOf(draftBlocks[j])) {
      rawOps.push({ type: "unchanged", pub: pubBlocks[i], draft: draftBlocks[j] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawOps.push({ type: "removed", pub: pubBlocks[i] });
      i++;
    } else {
      rawOps.push({ type: "added", draft: draftBlocks[j] });
      j++;
    }
  }
  while (i < m) rawOps.push({ type: "removed", pub: pubBlocks[i++] });
  while (j < n) rawOps.push({ type: "added", draft: draftBlocks[j++] });

  // Pair adjacent removed + added blocks as "modified" with word-level diff
  const items: BlockDiffItem[] = [];
  let idx = 0;
  while (idx < rawOps.length) {
    const cur = rawOps[idx];
    if (cur.type === "unchanged") {
      items.push({
        type: "unchanged",
        leftBlock: cur.draft,
        rightBlock: cur.pub,
      });
      idx++;
    } else if (
      cur.type === "removed" &&
      idx + 1 < rawOps.length &&
      rawOps[idx + 1].type === "added" &&
      cur.pub &&
      rawOps[idx + 1].draft
    ) {
      const next = rawOps[idx + 1];
      items.push({
        type: "modified",
        leftBlock: next.draft,
        rightBlock: cur.pub,
        wordDiff: diffWords(cur.pub.text, next.draft!.text),
      });
      idx += 2;
    } else if (cur.type === "removed") {
      items.push({ type: "removed", rightBlock: cur.pub });
      idx++;
    } else {
      items.push({ type: "added", leftBlock: cur.draft });
      idx++;
    }
  }

  const stats = {
    added: items.filter((it) => it.type === "added").length,
    removed: items.filter((it) => it.type === "removed").length,
    modified: items.filter((it) => it.type === "modified").length,
    unchanged: items.filter((it) => it.type === "unchanged").length,
  };

  return { items, stats };
}
