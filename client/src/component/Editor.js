import React, { useEffect, useRef } from "react";
import CodeMirror from "codemirror";
import * as Y from "yjs";
import "codemirror/lib/codemirror.css";
import "codemirror/theme/dracula.css";
import "codemirror/addon/edit/closetag";
import "codemirror/addon/edit/closebrackets";
import "codemirror/addon/edit/matchbrackets";
import "codemirror/addon/search/search";
import "codemirror/addon/search/searchcursor";
import "codemirror/addon/dialog/dialog";
import "codemirror/addon/dialog/dialog.css";
import "codemirror/mode/clike/clike";
import "codemirror/mode/python/python";
import "codemirror/mode/javascript/javascript";
import "codemirror/mode/ruby/ruby";
import "codemirror/mode/go/go";
import "codemirror/mode/sql/sql";
import "codemirror/mode/shell/shell";
import "codemirror/mode/php/php";
import "codemirror/mode/rust/rust";
import "codemirror/mode/pascal/pascal";
import "codemirror/mode/r/r";
import "codemirror/mode/swift/swift";
import { ACTIONS } from "../Actions";

const MODE_BY_LANGUAGE = {
  python3: "python", java: "text/x-java", cpp: "text/x-c++src", nodejs: "javascript",
  c: "text/x-csrc", ruby: "ruby", go: "go", scala: "text/x-scala", bash: "shell",
  sql: "text/x-sql", pascal: "text/x-pascal", csharp: "text/x-csharp",
  php: "application/x-httpd-php", swift: "text/x-swift", rust: "rust", r: "text/x-rsrc",
};

function Editor({ socket, roomId, language, settings, initialCode, restoreCode, user, onCodeChange, onRun, onSave }) {
  const textAreaRef = useRef(null);
  const editorRef = useRef(null);
  const cursorMarksRef = useRef({});
  const syncedRef = useRef(false);
  const userRef = useRef(user);
  userRef.current = user;
  const initialConfigRef = useRef({ language, settings, initialCode });
  const callbacksRef = useRef({ onCodeChange, onRun, onSave });
  callbacksRef.current = { onCodeChange, onRun, onSave };

  useEffect(() => {
    const initialConfig = initialConfigRef.current;
    const cursorMarks = cursorMarksRef.current;
    const editor = CodeMirror.fromTextArea(textAreaRef.current, {
      mode: MODE_BY_LANGUAGE[initialConfig.language] || "text/plain",
      theme: initialConfig.settings.theme === "light" ? "default" : "dracula",
      autoCloseTags: true, autoCloseBrackets: true, matchBrackets: true,
      lineNumbers: true, lineWrapping: initialConfig.settings.wordWrap, indentUnit: 2, tabSize: 2,
      readOnly: true,
      extraKeys: { "Ctrl-Enter": () => callbacksRef.current.onRun(), "Cmd-Enter": () => callbacksRef.current.onRun(), "Ctrl-S": () => callbacksRef.current.onSave(), "Cmd-S": () => callbacksRef.current.onSave(), "Ctrl-H": "replace" },
    });
    editor.setSize(null, "100%");
    if (initialConfig.initialCode) editor.setValue(initialConfig.initialCode);
    editorRef.current = editor;
    return () => {
      Object.values(cursorMarks).forEach((marks) => marks.forEach((mark) => mark.clear()));
      editor.toTextArea();
      editorRef.current = null;
    };
  }, []);

  useEffect(() => { editorRef.current?.setOption("mode", MODE_BY_LANGUAGE[language] || "text/plain"); }, [language]);
  useEffect(() => { if (editorRef.current) editorRef.current.setOption("readOnly", !(user && socket?.connected && syncedRef.current)); }, [user, socket]);
  useEffect(() => {
    if (!restoreCode || !editorRef.current) return;
    const editor = editorRef.current;
    editor.replaceRange(restoreCode.value, { line: 0, ch: 0 }, editor.posFromIndex(editor.getValue().length), "+restore");
  }, [restoreCode]);
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.setOption("theme", settings.theme === "light" ? "default" : "dracula");
    editor.setOption("lineWrapping", settings.wordWrap);
    editor.getWrapperElement().style.fontSize = `${settings.fontSize}px`;
    editor.refresh();
  }, [settings]);

  useEffect(() => {
    if (!socket) return undefined;
    const editor = editorRef.current;
    const doc = new Y.Doc();
    const shared = doc.getText("code");
    let applying = false;
    let ready = false;
    let authorMarks = [];
    const onShared = () => {
      const target = shared.toString();
      const current = editor.getValue();
      if (target !== current) {
        let start = 0;
        while (start < current.length && start < target.length && current[start] === target[start]) start++;
        let end = 0;
        while (end < current.length - start && end < target.length - start && current[current.length - 1 - end] === target[target.length - 1 - end]) end++;
        applying = true;
        editor.replaceRange(target.slice(start, target.length - end), editor.posFromIndex(start), editor.posFromIndex(current.length - end), "+remote");
        applying = false;
      }
      authorMarks.forEach((mark) => mark.clear());
      authorMarks = [];
      let offset = 0;
      for (const part of shared.toDelta()) {
        const length = part.insert.length;
        const color = part.attributes?.color;
        if (length && /^#[0-9a-f]{6}$/i.test(color || "")) authorMarks.push(editor.markText(editor.posFromIndex(offset), editor.posFromIndex(offset + length), { css: `color: ${color} !important;`, title: part.attributes?.author || "Collaborator" }));
        offset += length;
      }
      callbacksRef.current.onCodeChange(target, false);
    };
    const onEdit = (instance, change) => {
      if (applying || !ready) return;
      const start = instance.indexFromPos(change.from);
      const removed = change.removed.join("\n").length;
      const inserted = change.text.join("\n");
      const author = userRef.current;
      doc.transact(() => {
        if (removed) shared.delete(start, removed);
        if (inserted) shared.insert(start, inserted, { author: author?.username || "Collaborator", color: author?.color || "#7913ed" });
      }, "local");
    };
    const onUpdate = (update, origin) => { if (origin === "local") socket.emit("document-update", { roomId, update }); };
    const sync = ({ update }) => { Y.applyUpdate(doc, new Uint8Array(update), "remote"); ready = true; syncedRef.current = true; editor.setOption("readOnly", !userRef.current); onShared(); };
    const receive = ({ update }) => { Y.applyUpdate(doc, new Uint8Array(update), "remote"); };
    const disconnect = () => { ready = false; syncedRef.current = false; editor.setOption("readOnly", true); };
    editor.on("change", onEdit);
    shared.observe(onShared);
    doc.on("update", onUpdate);
    socket.on("document-sync", sync);
    socket.on("document-update", receive);
    socket.on("disconnect", disconnect);
    const handleCursorChange = ({ socketId, username, cursor }) => {
      const editor = editorRef.current;
      if (!editor || !cursor?.from || !cursor?.to) return;
      cursorMarksRef.current[socketId]?.forEach((mark) => mark.clear());
      const label = document.createElement("span");
      label.className = "remote-cursor";
      label.style.borderColor = cursor.color;
      const name = document.createElement("span");
      name.className = "remote-cursor-label";
      name.style.backgroundColor = cursor.color;
      name.textContent = username || "Collaborator";
      label.appendChild(name);
      const marks = [editor.setBookmark(cursor.to, { widget: label, insertLeft: true })];
      if (CodeMirror.cmpPos(cursor.from, cursor.to) !== 0) {
        const from = CodeMirror.cmpPos(cursor.from, cursor.to) < 0 ? cursor.from : cursor.to;
        const to = from === cursor.from ? cursor.to : cursor.from;
        marks.push(editor.markText(from, to, { className: "remote-selection", css: `background: ${cursor.color}33;` }));
      }
      cursorMarksRef.current[socketId] = marks;
    };
    const handleDisconnected = ({ socketId }) => {
      cursorMarksRef.current[socketId]?.forEach((mark) => mark.clear());
      delete cursorMarksRef.current[socketId];
    };
    socket.on(ACTIONS.CURSOR_CHANGE, handleCursorChange);
    socket.on(ACTIONS.DISCONNECTED, handleDisconnected);
    socket.connect();
    return () => {
      syncedRef.current = false; editor.off("change", onEdit);
      shared.unobserve(onShared); doc.off("update", onUpdate); socket.off("document-sync", sync); socket.off("document-update", receive); socket.off("disconnect", disconnect); socket.off(ACTIONS.CURSOR_CHANGE, handleCursorChange); socket.off(ACTIONS.DISCONNECTED, handleDisconnected); authorMarks.forEach((mark) => mark.clear()); Object.values(cursorMarksRef.current).forEach((marks) => marks.forEach((mark) => mark.clear())); cursorMarksRef.current = {}; doc.destroy();
    };
  }, [socket, roomId]);

  useEffect(() => {
    if (!socket || !editorRef.current) return undefined;
    const publishCursor = () => {
      const selection = editorRef.current.listSelections()[0];
      socket.emit(ACTIONS.CURSOR_CHANGE, { roomId, cursor: { from: selection.anchor, to: selection.head, color: "#60a5fa" } });
    };
    editorRef.current.on("cursorActivity", publishCursor);
    return () => editorRef.current?.off("cursorActivity", publishCursor);
  }, [socket, roomId]);

  return <textarea ref={textAreaRef} aria-label="Collaborative code editor" />;
}

export default Editor;
