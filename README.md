# CODE CO — Real-Time Collaborative Code Editor

> Code together, without friction.

A real-time collaborative coding platform where multiple developers can join a shared room, write code simultaneously, and run it — all in the browser.

---

## ✨ Features

- 🔴 **Real-time collaboration** — Multiple users can edit the same code simultaneously
- 🎨 **Syntax highlighting** — Powered by CodeMirror with multi-language support
- 🖱️ **Live cursors** — See where each collaborator is typing in real time
- ▶️ **Code execution** — Run code directly in the browser via JDoodle API
- 🌐 **16+ languages** — Python, JavaScript, Java, C++, C, Go, Rust, Ruby, PHP, Swift, and more
- 🏠 **Room system** — Create or join private rooms with a unique Room ID
- 👥 **User presence** — See all active collaborators in the sidebar
- 🌙 **Dark / Light theme** — Toggle between themes, preference is saved locally
- 📡 **WebSocket sync** — Powered by Socket.IO + Yjs CRDT for conflict-free editing

---

## 🛠️ Tech Stack

### Frontend (`/client`)
| Technology | Purpose |
|---|---|
| React 19 | UI framework |
| CodeMirror 5 | Code editor |
| Yjs + y-codemirror | CRDT-based real-time sync |
| Socket.IO Client | WebSocket connection |
| React Router v7 | Client-side routing |
| Bootstrap 5 | Styling |
| Axios | HTTP requests |
| UUID | Unique room ID generation |

### Backend (`/server`)
| Technology | Purpose |
|---|---|
| Node.js + Express | HTTP server |
| Socket.IO | WebSocket server |
| Yjs | CRDT document sync |
| Axios | JDoodle API calls |
| dotenv | Environment config |
| Nodemon | Dev auto-reload |

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or higher
- npm

### 1. Clone the repository
```bash
git clone https://github.com/thevishalmisra/codeco.git
cd codeco
```

### 2. Set up the Server
```bash
cd server
npm install
```

Create a `.env` file inside the `server/` folder:
```env
PORT=5000
JDOODLE_CLIENT_ID=your_jdoodle_client_id
JDOODLE_CLIENT_SECRET=your_jdoodle_client_secret
```

> Get your free JDoodle API keys at [jdoodle.com](https://www.jdoodle.com/compiler-api)

Start the server:
```bash
npm start
```

### 3. Set up the Client
Open a new terminal:
```bash
cd client
npm install
```

Create a `.env` file inside the `client/` folder:
```env
REACT_APP_BACKEND_URL=http://localhost:5000
```

Start the client:
```bash
npm start
```

### 4. Open in browser
```
http://localhost:3000
```

---

## 🧑‍💻 How to Use

1. **Create a Room** — Click "Create new room", enter your name, share the Room ID with teammates
2. **Join a Room** — Click "Join a room", paste the Room ID and enter your name
3. **Code together** — Start typing! Changes sync instantly for all users in the room
4. **Run code** — Select a language and click **▶ Run** to execute your code
5. **See collaborators** — Active users appear in the sidebar with colored cursors

---

## 📁 Project Structure

```
codeco/
├── client/                 # React frontend
│   ├── public/
│   └── src/
│       ├── component/
│       │   ├── Home.js         # Landing page & room modal
│       │   ├── EditorPage.js   # Main editor layout
│       │   ├── Editor.js       # CodeMirror editor instance
│       │   └── Client.js       # Collaborator avatar
│       ├── Socket.js           # Socket.IO client setup
│       ├── Actions.js          # Shared socket event names
│       └── App.js              # Routes
│
├── server/                 # Node.js backend
│   ├── index.js            # Express + Socket.IO server
│   └── Action.js           # Shared socket event names
│
├── .gitignore
└── README.md
```

---

## 🌍 Supported Languages

| Language | Language | Language | Language |
|---|---|---|---|
| Python 3 | JavaScript (Node) | Java | C++ |
| C | Go | Rust | Ruby |
| PHP | Swift | C# | Scala |
| Bash | SQL | R | Pascal |

---

## 🔐 Environment Variables

| Variable | Location | Description |
|---|---|---|
| `PORT` | `server/.env` | Port for the backend server (default: 5000) |
| `JDOODLE_CLIENT_ID` | `server/.env` | JDoodle API client ID |
| `JDOODLE_CLIENT_SECRET` | `server/.env` | JDoodle API client secret |
| `REACT_APP_BACKEND_URL` | `client/.env` | Backend server URL |

> ⚠️ **Never commit `.env` files.** They are excluded by `.gitignore`.

---

## 🤝 Contributing

Pull requests are welcome! For major changes, please open an issue first to discuss what you'd like to change.

1. Fork the repo
2. Create your branch: `git checkout -b feature/your-feature`
3. Commit your changes: `git commit -m "add your feature"`
4. Push to the branch: `git push origin feature/your-feature`
5. Open a Pull Request

---

## 👨‍💻 Author

**Vishal Raman**
- GitHub: [@thevishalmisra](https://github.com/thevishalmisra)

---

## 📄 License

This project is open source and available under the [ISC License](https://opensource.org/licenses/ISC).
