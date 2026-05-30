# 🐍 PyNeon IDE — Python Compiler & Runtime Environment

> A fully in-browser Python compiler and interactive development environment built with **pure HTML, CSS, and JavaScript** — powered by **Pyodide (WebAssembly)**. No server, no API key, no installation required.

![HTML](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Python](https://img.shields.io/badge/Python_3-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Pyodide](https://img.shields.io/badge/Pyodide-WASM-blueviolet?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

---

## 📖 Table of Contents

- [Overview](#-overview)
- [Features](#-features)
- [Getting Started](#-getting-started)
- [How It Works](#-how-it-works)
- [File Structure](#-file-structure)
- [Keyboard Shortcuts](#-keyboard-shortcuts)
- [Supported Python Features](#-supported-python-features)
- [Tech Stack](#-tech-stack)
- [Browser Support](#-browser-support)
- [Known Limitations](#-known-limitations)
- [License](#-license)

---

## 🧠 Overview

**PyNeon IDE** is a zero-dependency, client-side Python IDE that runs entirely inside your browser. It uses **Pyodide** — a port of CPython 3 compiled to **WebAssembly** — as its execution engine, meaning you get a real Python 3 interpreter with full standard library support, running at near-native speed with no backend whatsoever.

Open `index.html` and start writing Python. That's it.

---

## ✨ Features

### 🖊️ Editor
- **CodeMirror 5** powered editor with full **Python syntax highlighting**
- **Dracula dark theme** with light theme toggle
- **Line numbers**, active line highlighting, bracket matching, auto-close brackets
- **Code folding** — collapse and expand indented blocks from the gutter
- **4-space auto-indent** with smart Tab key handling
- Live **line count**, **word count**, **character count**, and cursor position display
- **Ctrl+/** to toggle line comments

### ▶️ Execution Engine
- **Real CPython 3** running in the browser via **Pyodide / WebAssembly**
- `stdout` and `stderr` are fully intercepted and rendered in the terminal console
- **Colour-coded output** — normal output in white, errors and tracebacks in red
- Runtime exceptions display full Python **tracebacks**
- Execution time displayed after every run
- Pyodide runtime is **lazy-loaded** on first run and **cached** by the browser — subsequent runs are near-instant

### 🖥️ Terminal Console
- Terminal-style black console with monospace font
- **Colour-coded output types:**
  - `stdout` — white
  - `stderr` / exceptions — red
  - System messages — cyan
  - Success / exit code — green
- Scrollable, auto-scrolls to latest output
- Per-run header showing timestamp and Python version

### 🌗 UI & Theming
- Cyberpunk **neon dark theme** (cyan/green accent) with scan-line texture overlay
- **Light theme** toggle, persisted across sessions
- **Drag-to-resize** split pane between editor and console
- **Toast notifications** for all actions (run, copy, download, clear, theme toggle)
- **Execution history modal** (last 20 runs) — click any entry to restore code

### 💾 Persistence
- Code is **auto-saved** to `localStorage` on every keystroke — never lose your work
- UI theme preference persisted across sessions
- Execution history persisted across sessions

### 🛠️ Toolbar Actions

| Button | Shortcut | Action |
|---|---|---|
| **Run Code** | `Ctrl + Enter` | Execute the current Python code |
| **Clear** | — | Clear the editor |
| **Copy** | — | Copy all code to clipboard |
| **Download** | — | Download code as `main.py` |
| **✕ clear** | — | Clear the terminal output |

---

## 🚀 Getting Started

### Option 1 — Just open it

```bash
# Clone the repo
git clone https://github.com/your-username/pyneon-ide.git

# Open in browser — no server needed
open pyneon-ide/index.html
```

### Option 2 — Serve locally (optional)

```bash
# Using Python (ironically)
python -m http.server 3000

# Using Node
npx serve .

# Then visit
http://localhost:3000
```

> **First run note:** Pyodide (~10MB) is downloaded from the CDN on first use. After that it is cached by the browser and loads instantly.

---

## ⚙️ How It Works

```
┌─────────────────────────────────────────────────────────┐
│                     Browser (Client)                     │
│                                                          │
│  ┌──────────────┐        ┌──────────────────────────┐   │
│  │  CodeMirror  │        │   Pyodide (WebAssembly)  │   │
│  │  Editor      │──────▶ │   Real CPython 3.x       │   │
│  │  (Python     │  code  │                          │   │
│  │   syntax)    │        │  sys.stdout ──▶ console  │   │
│  └──────────────┘        │  sys.stderr ──▶ console  │   │
│                          └──────────────────────────┘   │
│                                                          │
│  localStorage: code, theme, history                      │
└─────────────────────────────────────────────────────────┘
             No server. No API. No backend.
```

1. On first **Run**, Pyodide is fetched from the CDN and initialised
2. `sys.stdout` and `sys.stderr` are monkey-patched to route output to the IDE console
3. User code is wrapped in a `try/except` block and executed via `pyodide.runPythonAsync()`
4. Output streams back to the terminal line-by-line with colour coding
5. Exit status, elapsed time, and error count are shown in the footer

---

## 📁 File Structure

```
pyneon-ide/
│
├── index.html      # App shell — layout, navbar, modals, terminal panel
├── style.css       # Full UI — dark/light themes, components, animations
├── script.js       # Core logic — editor setup, Pyodide loader, executor,
│                   #              console output, history, theme, resizer
└── README.md       # This file
```

---

## ⌨️ Keyboard Shortcuts

| Action | Windows / Linux | Mac |
|---|---|---|
| Run code | `Ctrl + Enter` | `Cmd + Enter` |
| Toggle comment | `Ctrl + /` | `Cmd + /` |
| Indent selection | `Tab` | `Tab` |
| Close modal | `Escape` | `Escape` |

---

## 🐍 Supported Python Features

Since PyNeon uses **real CPython 3 via Pyodide**, the following all work out of the box:

| Category | Examples |
|---|---|
| **Core language** | classes, decorators, generators, comprehensions, f-strings, walrus operator |
| **Standard library** | `math`, `random`, `datetime`, `json`, `re`, `itertools`, `functools`, `collections`, `os.path`, `io` |
| **Data structures** | `list`, `dict`, `set`, `tuple`, `deque`, `defaultdict`, `Counter`, `namedtuple` |
| **Async** | `async def`, `await`, `asyncio` |
| **Type hints** | `from typing import ...` |
| **Error handling** | Full tracebacks with line numbers |
| **Scientific (via Pyodide)** | `numpy`, `pandas`, `scipy`, `matplotlib` *(loadable with `pyodide.loadPackage`)* |

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| **HTML5** | App shell, layout, modals, terminal panel |
| **CSS3** | Theming system via custom properties, neon animations |
| **Vanilla JavaScript (ES2020+)** | All IDE logic — no frameworks |
| **CodeMirror 5** | Code editor with Python syntax highlighting |
| **Pyodide v0.27.5** | CPython 3 compiled to WebAssembly — execution engine |
| **localStorage** | Code, history, and preference persistence |

---

## 🌐 Browser Support

| Browser | Supported | Notes |
|---|---|---|
| Chrome 90+ | ✅ | Recommended |
| Firefox 88+ | ✅ | Full support |
| Safari 15+ | ✅ | Full support |
| Edge 90+ | ✅ | Full support |
| Mobile Chrome | ✅ | Responsive layout |
| Mobile Safari | ✅ | Responsive layout |

> WebAssembly must be enabled (it is by default in all modern browsers).

---

## ⚠️ Known Limitations

| Limitation | Detail |
|---|---|
| **No `input()`** | Interactive stdin is not supported in Pyodide's browser environment |
| **First-load time** | Pyodide (~10MB) downloads on first run — cached after that |
| **No file system access** | `open()` for real file paths is not available; use `io.StringIO` for in-memory files |
| **No subprocess** | `subprocess`, `os.system`, and shell commands are not available |
| **No sockets** | Raw socket access (`socket`) is not supported in the browser sandbox |

---

## 📄 License

```
MIT License — free to use, modify, and distribute.
```

---

<div align="center">

Built with ♥ using HTML, CSS & JavaScript &nbsp;·&nbsp; **PyNeon IDE v1.0**

*Powered by [Pyodide](https://pyodide.org) — CPython for the Web*

</div>
