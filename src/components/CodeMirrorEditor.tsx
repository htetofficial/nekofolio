import { useEffect, useRef } from "react";
import { EditorState } from "@codemirror/state";
import { EditorView, keymap, lineNumbers } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown as markdownLang } from "@codemirror/lang-markdown";

interface CodeMirrorEditorProps {
  docId: string;
  markdown: string;
  onChangeMarkdown: (md: string) => void;
}

export function CodeMirrorEditor({
  docId,
  markdown,
  onChangeMarkdown,
}: CodeMirrorEditorProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChangeMarkdown);
  onChangeRef.current = onChangeMarkdown;

  useEffect(() => {
    if (!containerRef.current) return;

    const state = EditorState.create({
      doc: markdown,
      extensions: [
        lineNumbers(),
        history(),
        keymap.of([...defaultKeymap, ...historyKeymap]),
        markdownLang(),
        EditorView.lineWrapping,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({
      state,
      parent: containerRef.current,
    });
    viewRef.current = view;

    const onInsertText = (e: Event) => {
      const snippet = (e as CustomEvent<string>).detail;
      if (!snippet || !viewRef.current) return;
      const v = viewRef.current;
      const sel = v.state.selection.main;
      v.dispatch({
        changes: { from: sel.from, to: sel.to, insert: snippet },
        selection: { anchor: sel.from + snippet.length },
      });
    };

    const onReplaceBack = (e: Event) => {
      const detail = (e as CustomEvent<{ deleteCount?: number; insertText?: string }>).detail;
      if (!detail || !viewRef.current) return;
      const v = viewRef.current;
      const sel = v.state.selection.main;
      const del = Math.max(0, Number(detail.deleteCount) || 0);
      const text = detail.insertText ?? "";
      const replaceFrom = Math.max(0, sel.from - del);
      v.dispatch({
        changes: { from: replaceFrom, to: sel.to, insert: text },
        selection: { anchor: replaceFrom + text.length },
      });
    };

    const onBackspace = (e: Event) => {
      if (!viewRef.current) return;
      const v = viewRef.current;
      const count = Math.max(1, Number((e as CustomEvent<{ count?: number }>).detail?.count) || 1);
      const sel = v.state.selection.main;
      const cutFrom = sel.from !== sel.to ? sel.from : Math.max(0, sel.from - count);
      v.dispatch({
        changes: { from: cutFrom, to: sel.to, insert: "" },
        selection: { anchor: cutFrom },
      });
    };

    const onMoveCursor = (e: Event) => {
      if (!viewRef.current) return;
      const v = viewRef.current;
      const delta = Number((e as CustomEvent<{ delta?: number }>).detail?.delta || 0);
      if (!delta) return;
      const next = Math.max(0, Math.min(v.state.doc.length, v.state.selection.main.head + delta));
      v.dispatch({ selection: { anchor: next } });
    };

    const onGetContext = (e: Event) => {
      if (!viewRef.current) return;
      const detail = (e as CustomEvent<{ maxChars?: number; text?: string; active?: boolean }>).detail;
      if (!detail) return;
      const v = viewRef.current;
      const head = v.state.selection.main.head;
      const maxChars = Math.max(1, Number(detail.maxChars) || 32);
      detail.text = v.state.doc.sliceString(Math.max(0, head - maxChars), head);
      detail.active = true;
    };

    window.addEventListener("inkwell:insert-text", onInsertText);
    window.addEventListener("inkwell:kbd-replace-back", onReplaceBack);
    window.addEventListener("inkwell:kbd-backspace", onBackspace);
    window.addEventListener("inkwell:kbd-move-cursor", onMoveCursor);
    window.addEventListener("inkwell:kbd-get-context", onGetContext);

    return () => {
      window.removeEventListener("inkwell:insert-text", onInsertText);
      window.removeEventListener("inkwell:kbd-replace-back", onReplaceBack);
      window.removeEventListener("inkwell:kbd-backspace", onBackspace);
      window.removeEventListener("inkwell:kbd-move-cursor", onMoveCursor);
      window.removeEventListener("inkwell:kbd-get-context", onGetContext);
      view.destroy();
      viewRef.current = null;
    };
  }, [docId]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== markdown) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: markdown },
      });
    }
  }, [markdown]);

  return (
    <div className="editor-shell">
      <div className="editor-toolbar">
        <span className="cm-badge">Markdown Source Mode (CodeMirror 6)</span>
      </div>
      <div ref={containerRef} className="cm-container" />
    </div>
  );
}
