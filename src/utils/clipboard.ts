export interface PasteIntentOptions {
  hasMultiCellSelection?: boolean;
  allowSemicolonGridSplit?: boolean;
  allowWhitespaceNumericGridSplit?: boolean;
  activeElement?: HTMLElement | null;
}

export type PasteIntent =
  | { mode: "grid"; text: string }
  | { mode: "cursor"; text: string };

const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "submit",
  "reset",
  "checkbox",
  "radio",
  "file",
  "hidden",
  "image",
  "range",
  "color",
]);

export const isEditableTextControlElement = (el: unknown): el is HTMLInputElement | HTMLTextAreaElement => {
  if (!el || typeof el !== "object") return false;
  const node = el as HTMLElement & { type?: string; readOnly?: boolean; disabled?: boolean };
  const tagName = (node.tagName || "").toUpperCase();
  if (node.disabled || node.readOnly) return false;
  if (tagName === "TEXTAREA") return true;
  if (tagName === "INPUT") {
    const inputType = String(node.type || "text").toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(inputType);
  }
  return false;
};

export const hasHtmlTableMultipleCells = (html: string): boolean => {
  if (!html || !/<table[\s>]/i.test(html)) return false;

  if (typeof DOMParser !== "undefined") {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, "text/html");
      const rows = doc.querySelectorAll("tr");
      const cells = doc.querySelectorAll("td, th");
      if (rows.length > 1 || cells.length > 1) {
        return true;
      }
      return false;
    } catch {
      // Fallback to regex matching below
    }
  }

  const rowMatches = html.match(/<tr[\s>]/gi);
  const cellMatches = html.match(/<(?:td|th)[\s>]/gi);
  return (rowMatches?.length || 0) > 1 || (cellMatches?.length || 0) > 1;
};

export const parseHtmlTableToText = (html: string): string => {
  try {
    if (typeof DOMParser === "undefined") return "";
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");

    const rows = Array.from(doc.querySelectorAll("tr"));
    if (rows.length > 0) {
      return rows
        .map((tr) => {
          const cells = Array.from(tr.querySelectorAll("td, th"));
          return cells
            .map((td) => (td.textContent || "").replace(/[\n\r]/g, " ").trim())
            .join("\t");
        })
        .join("\n");
    }

    return (doc.body.textContent || "").trim();
  } catch (e) {
    console.error("Error parsing HTML clipboard data:", e);
    return "";
  }
};

export const getClipboardText = async (e: any): Promise<string> => {
  let text = "";
  if (e?.clipboardData) {
    text = e.clipboardData.getData("text/plain") || e.clipboardData.getData("text") || "";
  }

  if (!text && e?.clipboardData) {
    const html = e.clipboardData.getData("text/html") || "";
    if (html) {
      text = parseHtmlTableToText(html);
    }
  }

  if (!text && typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.readText) {
    try {
      text = await navigator.clipboard.readText();
    } catch (err) {
      console.error("Async clipboard read failed:", err);
    }
  }

  return text || "";
};

const stripSingleTrailingLineBreak = (text: string): { lines: string[]; normalizedSingle: string } => {
  const lines = text.split(/\r\n|\n|\r/);
  if (lines.length > 1 && lines[lines.length - 1] === "") {
    lines.pop();
  }
  return {
    lines,
    normalizedSingle: lines.length === 1 ? lines[0] : text,
  };
};

export const classifyClipboardTextForPaste = (
  plainText: string,
  htmlText: string,
  targetEl: HTMLElement | null,
  options: Omit<PasteIntentOptions, "activeElement"> = {},
): PasteIntent => {
  const rawPlain = plainText || "";
  const rawHtml = htmlText || "";
  const resolvedText = rawPlain || (rawHtml ? parseHtmlTableToText(rawHtml) : "");
  const { lines, normalizedSingle } = stripSingleTrailingLineBreak(resolvedText);

  if (options.hasMultiCellSelection) {
    return { mode: "grid", text: resolvedText };
  }

  if (!isEditableTextControlElement(targetEl)) {
    return { mode: "grid", text: resolvedText };
  }

  const isSingleLineInput = (targetEl.tagName || "").toUpperCase() === "INPUT";

  if (resolvedText.includes("\t")) {
    return { mode: "grid", text: resolvedText };
  }

  if (hasHtmlTableMultipleCells(rawHtml)) {
    return { mode: "grid", text: resolvedText };
  }

  if (isSingleLineInput && lines.length > 1) {
    return { mode: "grid", text: resolvedText };
  }

  if (options.allowSemicolonGridSplit && lines.some((line) => line.includes(";"))) {
    return { mode: "grid", text: resolvedText };
  }

  if (options.allowWhitespaceNumericGridSplit) {
    const trimmed = normalizedSingle.trim();
    if (trimmed && /\s+/.test(trimmed) && trimmed.split(/\s+/).length > 1) {
      return { mode: "grid", text: resolvedText };
    }
  }

  return {
    mode: "cursor",
    text: normalizedSingle,
  };
};

export const resolvePasteIntent = async (
  e: any,
  options: PasteIntentOptions = {},
): Promise<PasteIntent> => {
  const targetEl =
    (e?.target && typeof e.target === "object" && "tagName" in e.target
      ? (e.target as HTMLElement)
      : null) ||
    options.activeElement ||
    (typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null);

  let plainText = "";
  let htmlText = "";

  if (e?.clipboardData) {
    plainText = e.clipboardData.getData("text/plain") || e.clipboardData.getData("text") || "";
    htmlText = e.clipboardData.getData("text/html") || "";
  }

  if (!plainText && !htmlText) {
    plainText = await getClipboardText(e);
  }

  return classifyClipboardTextForPaste(plainText, htmlText, targetEl, options);
};

export const computeCursorInsertResult = (
  currentValue: string,
  selectionStart: number | null | undefined,
  selectionEnd: number | null | undefined,
  insertedText: string,
): { nextValue: string; nextCaret: number } => {
  const safeCurrent = String(currentValue ?? "");
  const start =
    typeof selectionStart === "number" && !Number.isNaN(selectionStart)
      ? Math.max(0, Math.min(safeCurrent.length, selectionStart))
      : safeCurrent.length;
  const end =
    typeof selectionEnd === "number" && !Number.isNaN(selectionEnd)
      ? Math.max(start, Math.min(safeCurrent.length, selectionEnd))
      : start;

  const nextValue = safeCurrent.slice(0, start) + insertedText + safeCurrent.slice(end);
  const nextCaret = start + insertedText.length;
  return { nextValue, nextCaret };
};

export const restoreInputCaretPosition = (
  el: HTMLInputElement | HTMLTextAreaElement | null | undefined,
  caretPos: number,
): void => {
  if (!el || typeof el.setSelectionRange !== "function") return;
  const apply = () => {
    try {
      if (typeof document !== "undefined" && document.activeElement !== el) return;
      el.setSelectionRange(caretPos, caretPos);
    } catch {
      // Ignore selection errors on unsupported input types
    }
  };
  if (typeof requestAnimationFrame === "function") {
    requestAnimationFrame(apply);
  } else {
    setTimeout(apply, 0);
  }
};
