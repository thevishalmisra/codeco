import React, { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import Client from "./Client";
import Editor from "./Editor";
import { initSocket } from "../Socket";
import { ACTIONS } from "../Actions";
import { LANGUAGES } from "./languages";
import "./Editorpage.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:5000";

function EditorPage() {
  const [clients, setClients] = useState([]);
  const [socket, setSocket] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState("");
  const [status, setStatus] = useState("Connecting");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [contact, setContact] = useState({ to: "", name: "", email: "", message: "" });
  const [panelWidth, setPanelWidth] = useState(40);
  const [settings, setSettings] = useState(() => ({ theme: localStorage.getItem("codeco:theme") || "dark", wordWrap: true, fontSize: 14 }));
  const [restoreCode, setRestoreCode] = useState(null);
  const [terminalOpen, setTerminalOpen] = useState(true);
  const [terminalTab, setTerminalTab] = useState("output");
  const [stdin, setStdin] = useState("");
  const [result, setResult] = useState({ output: "", error: "", time: "", exitCode: "" });
  const [isCompiling, setIsCompiling] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { roomId } = useParams();
  const storageKey = `codeco:room:${roomId}`;
  const [initialCode] = useState(() => localStorage.getItem(storageKey) || "");
  const codeRef = useRef(initialCode);
  const saveTimerRef = useRef(null);
  const compileControllerRef = useRef(null);

  const publishSave = useCallback((code, broadcast = true) => {
    codeRef.current = code;
    localStorage.setItem(storageKey, code);
    setStatus("Saving");
    clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => setStatus("Saved"), 350);
  }, [storageKey]);

  useEffect(() => {
    const nextSocket = initSocket();
    setSocket(nextSocket);

    const join = () => {
      setStatus("Synchronizing");
      nextSocket.emit(ACTIONS.JOIN, { roomId, username: location.state?.username, initialCode: codeRef.current });
    };
    const handleJoined = ({ clients: roomClients, username }) => {
      setClients(roomClients);
      setStatus("Saved");
      if (username !== location.state?.username) toast.success(`${username} joined the room`);
    };
    const handleDisconnected = ({ socketId, username }) => {
      setClients((current) => current.filter((client) => client.socketId !== socketId));
      toast(`${username} left the room`);
    };
    const handleConnectError = () => { setStatus("Reconnecting"); setClients([]); };
    const handleJoinError = ({ error }) => {
      toast.error(error || "Unable to join this room");
      nextSocket.disconnect();
      navigate("/");
    };
    nextSocket.on("connect", join);
    nextSocket.on("reconnect_attempt", handleConnectError);
    nextSocket.on("connect_error", handleConnectError);
    nextSocket.on("disconnect", handleConnectError);
    nextSocket.on(ACTIONS.JOIN_ERROR, handleJoinError);
    nextSocket.on(ACTIONS.JOINED, handleJoined);
    nextSocket.on(ACTIONS.DISCONNECTED, handleDisconnected);

    return () => {
      clearTimeout(saveTimerRef.current);
      compileControllerRef.current?.abort();
      nextSocket.off("connect", join);
      nextSocket.off("reconnect_attempt", handleConnectError);
      nextSocket.off("connect_error", handleConnectError);
      nextSocket.off("disconnect", handleConnectError);
      nextSocket.off(ACTIONS.JOIN_ERROR, handleJoinError);
      nextSocket.off(ACTIONS.JOINED, handleJoined);
      nextSocket.off(ACTIONS.DISCONNECTED, handleDisconnected);
      nextSocket.disconnect();
    };
  }, [location.state?.username, navigate, roomId, storageKey]);

  const copyText = async (value, successMessage) => {
    try { await navigator.clipboard.writeText(value); toast.success(successMessage); }
    catch { toast.error("Could not copy to clipboard"); }
  };
  const saveCode = useCallback(() => { publishSave(codeRef.current, false); toast.success("Saved on this device"); }, [publishSave]);
  const selectLanguage = (event) => {
    const next = event.target.value;
    if (!next || next === selectedLanguage) return;
    if (!socket?.connected) { toast.error("Connect to the room before changing language"); return; }
    if (codeRef.current.trim() && !window.confirm(`Replace the current room code with the ${LANGUAGES[next].name} starter? This changes it for everyone.`)) return;
    setSelectedLanguage(next);
    setRestoreCode({ value: LANGUAGES[next].starter, id: Date.now() });
  };
  const submitContact = (event) => {
    event.preventDefault();
    const body = `Name: ${contact.name}\nEmail: ${contact.email}\n\n${contact.message}`;
    window.location.href = `mailto:${encodeURIComponent(contact.to)}?subject=${encodeURIComponent("CODE CO enquiry")}&body=${encodeURIComponent(body)}`;
  };
  const downloadCode = () => {
    const url = URL.createObjectURL(new Blob([codeRef.current], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const runCode = useCallback(async () => {
    if (!selectedLanguage) { toast.error("Choose a language before running the code"); return; }
    if (compileControllerRef.current) return;
    const controller = new AbortController();
    compileControllerRef.current = controller;
    setTerminalOpen(true); setTerminalTab("output"); setIsCompiling(true); setResult({ output: "Running…", error: "", time: "", exitCode: "" });
    try {
      const response = await axios.post(`${BACKEND_URL}/compile`, { code: codeRef.current, language: selectedLanguage, stdin }, { signal: controller.signal });
      const data = response.data;
      const error = data.statusCode && data.statusCode !== 200 ? (data.output || "Execution failed") : "";
      setResult({ output: data.output || "", error, time: data.cpuTime ? `${data.cpuTime}s` : "—", exitCode: data.statusCode ?? "—" });
      if (error) setTerminalTab("errors");
    } catch (error) {
      if (controller.signal.aborted) return;
      setResult({ output: "", error: error.response?.data?.error || "Unable to run the code", time: "—", exitCode: error.response?.status || "—" });
      setTerminalTab("errors");
    } finally { if (compileControllerRef.current === controller) { compileControllerRef.current = null; setIsCompiling(false); } }
  }, [selectedLanguage, stdin]);
  const clearTerminal = () => {
    compileControllerRef.current?.abort();
    compileControllerRef.current = null;
    setIsCompiling(false);
    setResult({ output: "", error: "", time: "", exitCode: "" });
    setStdin("");
  };

  if (!location.state?.username) return <Navigate to="/" state={{ joinRoomId: roomId }} replace />;
  const filename = selectedLanguage ? `main.${LANGUAGES[selectedLanguage].ext}` : "untitled";

  return <main className={`editor-page ${settings.theme === "light" ? "light-editor" : ""}`}>
    <div className="editor-workspace">
      <aside className="room-sidebar">
        <div className="room-logo"><img src="/images/codeco.png" alt="Code Co" /></div>
        <div className="room-details"><span>ROOM</span><strong title={roomId}>{roomId.slice(0,9)}…</strong></div>
        <div className="sidebar-share">
          <button className="sidebar-link" onClick={() => copyText(roomId, "Room ID copied")}>Copy ID</button>
        </div>
        <div className="room-divider" />
        <div className="member-list"><span className="section-label">Members · {clients.length}</span>{clients.map((client) => <div className="collaborator" key={client.socketId}><span className="collaborator-color" style={{ backgroundColor: client.color || "#7913ed" }} /><Client username={client.username} />{client.socketId === socket?.id && <span className="collaborator-you">You</span>}</div>)}</div>
        <button className="leave-button" onClick={() => navigate("/")}>Leave room</button>
      </aside>
      <section className="editor-panel">
        <header className="editor-toolbar">
          <div className="file-title"><span className="language-symbol" aria-hidden="true">{selectedLanguage ? LANGUAGES[selectedLanguage].symbol : "&lt;/&gt;"}</span>{filename}</div>
          <select id="language-select" className="form-select language-select" value={selectedLanguage} onChange={selectLanguage} aria-label="Programming language">
            <option value="" disabled>Choose language</option>{Object.entries(LANGUAGES).map(([id, language]) => <option key={id} value={id}>{language.symbol} · {language.name}</option>)}
          </select>
          <span className={`save-status ${status.toLowerCase().replace(" ", "-")}`}>{status}</span>
          <div className="toolbar-spacer" />
          <button className="toolbar-button" onClick={downloadCode}>Download</button>
          <button className="run-button" onClick={runCode} disabled={isCompiling}>{isCompiling ? "Running…" : "▶ Run"}</button>
          <div className="settings-wrap"><button className="icon-button" onClick={() => setSettingsOpen(!settingsOpen)} aria-label="Editor settings" aria-expanded={settingsOpen}>⚙</button>{settingsOpen && <div className="settings-menu"><label>Theme<select value={settings.theme} onChange={(event) => { localStorage.setItem("codeco:theme", event.target.value); setSettings({ ...settings, theme: event.target.value }); }}><option value="dark">Dark</option><option value="light">Light</option></select></label><label>Font size<input type="range" min="12" max="20" value={settings.fontSize} onChange={(event) => setSettings({ ...settings, fontSize: Number(event.target.value) })} /></label><button className="toolbar-button" onClick={() => { setContactOpen(true); setSettingsOpen(false); }}>Contact us</button></div>}</div>
        </header>
        <div className="editor-split"><div className="editor-canvas"><Editor socket={socket} roomId={roomId} language={selectedLanguage} settings={settings} initialCode={initialCode} restoreCode={restoreCode} user={clients.find((client) => client.socketId === socket?.id)} onCodeChange={publishSave} onRun={runCode} onSave={saveCode} /></div>
        <section className={`terminal-panel ${terminalOpen ? "terminal-open" : "terminal-collapsed"}`} style={terminalOpen ? { "--panel-width": `${panelWidth}%` } : undefined}>
          <div className="terminal-header"><div className="terminal-tabs">{["output", "input", "errors"].map((tab) => <button key={tab} className={terminalTab === tab ? "active" : ""} onClick={() => { setTerminalOpen(true); setTerminalTab(tab); }}>{tab}</button>)}</div><div className="terminal-meta" title="Compiler status">Status {result.exitCode || "—"} · {result.time || "—"}</div><button className="terminal-clear" onClick={clearTerminal}>Clear</button><button className="terminal-clear" onClick={() => setTerminalOpen(!terminalOpen)}>{terminalOpen ? "Collapse" : "Expand"}</button></div>
          {terminalOpen && <label className="panel-resize">Output size<input type="range" min="25" max="70" value={panelWidth} onChange={(event) => setPanelWidth(Number(event.target.value))} aria-label="Output panel width" /></label>}
          {terminalOpen && <div className="terminal-content">{terminalTab === "input" ? <textarea value={stdin} onChange={(event) => setStdin(event.target.value)} placeholder="Standard input (stdin)" aria-label="Standard input" /> : <pre>{terminalTab === "errors" ? (result.error || "No errors") : (result.output || "Run your code to see output here.")}</pre>}</div>}
        </section>
        </div>
      </section>
    </div>
    {contactOpen && <div className="contact-backdrop" onMouseDown={() => setContactOpen(false)}><section className="contact-dialog" role="dialog" aria-modal="true" aria-labelledby="contact-title" onMouseDown={(event) => event.stopPropagation()}><button className="contact-close" onClick={() => setContactOpen(false)} aria-label="Close contact form">×</button><h2 id="contact-title">Contact us</h2><p>Complete the details to open a message in your email app.</p><form onSubmit={submitContact}>{[["to", "Send to", "email"], ["name", "Your name", "text"], ["email", "Your email", "email"]].map(([field, label, type]) => <label key={field}>{label}<input required type={type} value={contact[field]} onChange={(event) => setContact({ ...contact, [field]: event.target.value })} /></label>)}<label>Message<textarea required rows="5" value={contact.message} onChange={(event) => setContact({ ...contact, message: event.target.value })} /></label><button className="run-button" type="submit">Open email draft</button></form></section></div>}
  </main>;
}

export default EditorPage;
