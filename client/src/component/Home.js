import React, { useState } from "react";
import { v4 as uuid } from "uuid";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import "./Home.css";

function Home() {
  const location = useLocation();
  const [roomId, setRoomId] = useState(location.state?.joinRoomId || "");
  const [username, setUsername] = useState("");
  const [modalMode, setModalMode] = useState(location.state?.joinRoomId ? "join" : null);
  const [theme, setTheme] = useState(() => localStorage.getItem("codeco:theme") || "dark");
  const navigate = useNavigate();

  const changeTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("codeco:theme", nextTheme);
  };
  const openModal = (mode) => { setModalMode(mode); setRoomId(mode === "create" ? uuid() : ""); };
  const closeModal = () => { setModalMode(null); setRoomId(""); };
  const joinRoom = (event) => {
    event.preventDefault();
    if (!roomId.trim() || !username.trim()) { toast.error("Enter a room ID and username"); return; }
    navigate(`/editor/${roomId.trim()}`, { state: { username: username.trim() } });
    toast.success(modalMode === "create" ? "Room created" : "Joining room");
  };

  return <main className={`home-page home-${theme}`}>
    <header className="home-toolbar">
      <div className="home-brand"><img src="/images/codeco.png" alt="CODE CO" /></div>
      <div className="home-toolbar-right"><span className="home-status"><i /> Collaborative coding</span><button className="theme-toggle" onClick={changeTheme} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}>{theme === "dark" ? "☀" : "☾"}</button></div>
    </header>
    <section className="home-content">
      <div className="home-intro"><p className="home-kicker"><span /> REAL-TIME WORKSPACE</p><h1>Code together,<br /><em>without friction.</em></h1><p>Start a shared coding room, invite your team and build together in real time.</p><div className="home-actions"><button className="home-primary" onClick={() => openModal("join")}>Join a room <span>→</span></button><button className="home-secondary" onClick={() => openModal("create")}>Create new room</button></div><small>No setup required. Create a room and start coding.</small></div>
      <div className="home-preview" aria-label="CODE CO editor preview"><div className="preview-titlebar"><span className="preview-file"><i /> main.py</span><span className="preview-language">python3</span><span className="preview-saved">● Saved</span><button>▶ Run</button></div><div className="preview-main"><aside><img src="/images/codeco.png" alt="" /><p>ROOM</p><strong>Team project</strong><hr /><p>MEMBERS · 3</p><div><b className="preview-avatar violet">V</b> Vishal <i /></div><div><b className="preview-avatar blue">A</b> Arjun <i /></div><div><b className="preview-avatar green">M</b> Maya <i /></div></aside><div className="preview-code"><p><span>1</span><b>def</b> <strong>build</strong>(team):</p><p><span>2</span>&nbsp;&nbsp;<b>return</b> <mark>"better together"</mark></p><p><span>3</span>&nbsp;</p><p><span>4</span>message = build(<mark>"CODE CO"</mark>)</p><p><span>5</span><strong>print</strong>(message)<i className="preview-cursor">Maya</i></p></div></div><div className="preview-terminal"><b>Output</b><span>Input</span><span>Errors</span><code>better together</code></div></div>
    </section>
    <footer className="home-footer"><span>CODE CO · Real-time collaborative coding</span><span>Rooms are private to their shared ID.</span></footer>
    {modalMode && <div className="home-modal-backdrop" role="presentation" onMouseDown={closeModal}><section className="home-modal" role="dialog" aria-modal="true" aria-labelledby="room-dialog-title" onMouseDown={(event) => event.stopPropagation()}><button className="home-close" onClick={closeModal} aria-label="Close">×</button><p className="home-kicker">{modalMode === "create" ? "NEW WORKSPACE" : "JOIN WORKSPACE"}</p><h2 id="room-dialog-title">{modalMode === "create" ? "Create a coding room" : "Join a coding room"}</h2><p>{modalMode === "create" ? "Your room ID is ready. Add your name to start coding." : "Enter the room ID and name shared by your teammate."}</p><form onSubmit={joinRoom}><label>Room ID<input value={roomId} onChange={(event) => setRoomId(event.target.value)} placeholder="Paste room ID" readOnly={modalMode === "create"} autoFocus={modalMode === "join"} /></label><label>Your name<input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="How teammates will see you" autoFocus={modalMode === "create"} /></label><button className="home-primary home-modal-submit" type="submit">{modalMode === "create" ? "Create & start coding" : "Join room"} <span>→</span></button></form></section></div>}
  </main>;
}

export default Home;
