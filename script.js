/* ==============================================
   PyNeon IDE — script.js
   Python execution via Pyodide (WebAssembly)
   Runs entirely in-browser, no API key needed
   ============================================== */

"use strict";

// ── Constants ──────────────────────────────────────────────────────────────

const MAX_HISTORY = 20;
const STORAGE_KEY  = "pyneon_code";
const HISTORY_KEY  = "pyneon_history";
const THEME_KEY    = "pyneon_theme";

const SAMPLE_CODE = `# Welcome to PyNeon IDE 🐍
# Press Ctrl+Enter or click "Run Code" to execute

def fibonacci(n):
    """Generate Fibonacci sequence up to n terms."""
    a, b = 0, 1
    result = []
    for _ in range(n):
        result.append(a)
        a, b = b, a + b
    return result

def greet(name):
    return f"Hello, {name}! Welcome to PyNeon IDE."

# Main program
if __name__ == "__main__":
    print(greet("World"))
    print()

    terms = 10
    fib = fibonacci(terms)
    print(f"First {terms} Fibonacci numbers:")
    print(fib)

    # List comprehension demo
    squares = [x**2 for x in range(1, 6)]
    print(f"\\nSquares 1–5: {squares}")
`;

// ── DOM refs ───────────────────────────────────────────────────────────────

const runBtn          = document.getElementById("run-btn");
const clearEditorBtn  = document.getElementById("clear-editor-btn");
const copyBtn         = document.getElementById("copy-btn");
const downloadBtn     = document.getElementById("download-btn");
const clearOutputBtn  = document.getElementById("clear-output-btn");
const themeToggle     = document.getElementById("theme-toggle");
const historyBtn      = document.getElementById("history-btn");
const closeHistoryBtn = document.getElementById("close-history");
const clearHistoryBtn = document.getElementById("clear-history-btn");
const langSelect      = document.getElementById("lang-select");
const outputConsole   = document.getElementById("output-console");
const outputWrap      = document.getElementById("output-wrap");
const loadingOverlay  = document.getElementById("loading-overlay");
const execStatus      = document.getElementById("exec-status");
const execTime        = document.getElementById("exec-time");
const lineCountEl     = document.getElementById("line-count");
const wordCountEl     = document.getElementById("word-count");
const cursorPosEl     = document.getElementById("cursor-pos");
const historyModal    = document.getElementById("history-modal");
const historyList     = document.getElementById("history-list");
const resizer         = document.getElementById("resizer");
const editorPanel     = document.getElementById("editor-panel");
const outputPanel     = document.getElementById("output-panel");
const footerYear      = document.getElementById("footer-year");
const toastContainer  = document.getElementById("toast-container");

// ── State ──────────────────────────────────────────────────────────────────

let isRunning    = false;
let execHistory  = [];
let pyodide      = null;      // Pyodide instance (loaded lazily)
let pyodideReady = false;
let pyodideLoading = false;

// ── Init CodeMirror ────────────────────────────────────────────────────────

const editor = CodeMirror.fromTextArea(document.getElementById("code-editor"), {
  mode: "python",
  theme: "dracula",
  lineNumbers: true,
  autoCloseBrackets: true,
  matchBrackets: true,
  styleActiveLine: true,
  indentUnit: 4,
  tabSize: 4,
  indentWithTabs: false,
  extraKeys: {
    "Tab":        (cm) => cm.replaceSelection("    "),
    "Ctrl-Enter": ()   => runCode(),
    "Cmd-Enter":  ()   => runCode(),
    "Ctrl-/":     (cm) => cm.toggleComment(),
  },
  autoRefresh: true,
  lineWrapping: false,
});

// Restore saved code or use sample
const savedCode = localStorage.getItem(STORAGE_KEY);
editor.setValue(savedCode !== null ? savedCode : SAMPLE_CODE);
editor.refresh();

// Auto-save on change + update stats
editor.on("change", () => {
  localStorage.setItem(STORAGE_KEY, editor.getValue());
  updateStats();
});

// Cursor position
editor.on("cursorActivity", () => {
  const c = editor.getCursor();
  cursorPosEl.textContent = `Ln ${c.line + 1}, Col ${c.ch + 1}`;
});

// ── Stats ──────────────────────────────────────────────────────────────────

function updateStats() {
  const code  = editor.getValue();
  const lines = code.split("\n").length;
  const words = code.trim() === "" ? 0 : code.trim().split(/\s+/).length;
  lineCountEl.textContent = `${lines} line${lines !== 1 ? "s" : ""}`;
  wordCountEl.textContent = `${words} word${words !== 1 ? "s" : ""}`;
}
updateStats();

// ── Pyodide Loader ─────────────────────────────────────────────────────────

/**
 * Load Pyodide lazily on first run.
 * Shows progress in the output console.
 */
async function loadPyodide() {
  if (pyodideReady) return true;
  if (pyodideLoading) return false; // already in progress

  pyodideLoading = true;
  appendOutput("⏳  Loading Python runtime (Pyodide)…", "system");
  appendOutput("    This may take a few seconds on first run.", "system");
  scrollOutputToBottom();

  try {
    // loadPyodide is injected by the CDN script tag in index.html
    pyodide = await window.loadPyodide({
      indexURL: "https://cdn.jsdelivr.net/pyodide/v0.27.5/full/",
    });

    // Redirect Python's stdout/stderr into our console
    pyodide.runPython(`
import sys, io

class _JSWriter:
    def __init__(self, stream_type):
        self._type = stream_type
        self._buf  = ""
    def write(self, text):
        self._buf += text
        while "\\n" in self._buf:
            line, self._buf = self._buf.split("\\n", 1)
            import js
            js._pyOutput(line, self._type)
    def flush(self):
        if self._buf:
            import js
            js._pyOutput(self._buf, self._type)
            self._buf = ""

sys.stdout = _JSWriter("stdout")
sys.stderr = _JSWriter("stderr")
`);

    // Expose the JS callback to Python
    window._pyOutput = (line, type) => appendOutput(line, type);

    pyodideReady  = true;
    pyodideLoading = false;
    appendOutput("✔  Python runtime ready.", "success");
    appendOutput("─".repeat(46), "system");
    scrollOutputToBottom();
    return true;

  } catch (err) {
    pyodideLoading = false;
    appendOutput(`✘  Failed to load Python runtime: ${err.message}`, "stderr");
    appendOutput("   Check your internet connection and reload the page.", "stderr");
    scrollOutputToBottom();
    return false;
  }
}

// ── Run Code ───────────────────────────────────────────────────────────────

async function runCode() {
  if (isRunning) return;

  const code = editor.getValue().trim();
  if (!code) {
    showToast("Editor is empty — write some Python first!", "warning");
    return;
  }

  isRunning = true;
  const startTime = performance.now();
  setStatus("running");
  runBtn.classList.add("running");
  runBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12v12H6z"/></svg> Running…`;
  loadingOverlay.hidden = false;

  // Print execution header
  appendOutput("\n", "system");
  appendOutput("▶  Executing…", "system");
  appendOutput("─".repeat(46), "system");

  try {
    // Load Pyodide if not yet ready
    const ready = await loadPyodide();
    if (!ready) throw new Error("Python runtime unavailable.");

    loadingOverlay.hidden = true;

    // Run the code
    // We wrap in try/except inside Python to catch runtime errors gracefully
    const wrappedCode = `
import traceback as _tb
try:
${code.split("\n").map(l => "    " + l).join("\n")}
except SystemExit:
    pass
except Exception as _e:
    import sys as _sys
    _sys.stderr.write(_tb.format_exc())
`;

    await pyodide.runPythonAsync(wrappedCode);

    // Flush any remaining buffered output
    pyodide.runPython(`
sys.stdout.flush()
sys.stderr.flush()
`);

    const elapsed = ((performance.now() - startTime) / 1000).toFixed(3);
    appendOutput("─".repeat(46), "system");
    appendOutput(`✔  Finished  ·  ${elapsed}s`, "success");
    setStatus("success", elapsed);
    showToast(`Executed in ${elapsed}s`, "success");
    saveHistory(code, true, elapsed);

  } catch (err) {
    loadingOverlay.hidden = true;
    const elapsed = ((performance.now() - startTime) / 1000).toFixed(3);
    appendOutput("─".repeat(46), "system");
    appendOutput(`✘  Error: ${err.message}`, "stderr");
    setStatus("error");
    showToast("Execution error", "error");
    saveHistory(code, false, elapsed);

  } finally {
    isRunning = false;
    runBtn.classList.remove("running");
    runBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg> Run Code <kbd>Ctrl+↵</kbd>`;
    scrollOutputToBottom();
  }
}

// ── Output Helpers ─────────────────────────────────────────────────────────

function appendOutput(text, type = "stdout") {
  const span = document.createElement("span");
  span.className = `output-line ${type}`;
  span.textContent = text;
  outputConsole.appendChild(span);
  outputConsole.appendChild(document.createTextNode("\n"));
}

function scrollOutputToBottom() {
  outputWrap.scrollTop = outputWrap.scrollHeight;
}

function clearOutput() {
  outputConsole.innerHTML = `
    <div class="console-welcome">
      <span class="prompt-line">PyNeon IDE v1.0.0 — Python 3 (Pyodide/WASM)</span>
      <span class="prompt-line dim">Press <strong>Run Code</strong> or <strong>Ctrl+Enter</strong> to execute.</span>
      <span class="prompt-line dim">─────────────────────────────────────</span>
    </div>`;
  setStatus("idle");
  execTime.textContent = "";
}

// ── Status ─────────────────────────────────────────────────────────────────

function setStatus(state, time = "") {
  execStatus.className = `status-${state}`;
  const labels = { idle: "● IDLE", running: "◉ RUNNING", success: "● SUCCESS", error: "● ERROR" };
  execStatus.textContent = labels[state] || "● IDLE";
  execTime.textContent = time ? `${time}s` : "";
}

// ── Toast Notifications ────────────────────────────────────────────────────

function showToast(message, type = "info", duration = 3000) {
  const icons = { success: "✔", error: "✘", info: "ℹ", warning: "⚠" };
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type]}</span><span>${message}</span>`;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("out");
    toast.addEventListener("animationend", () => toast.remove(), { once: true });
  }, duration);
}

// ── Theme Toggle ───────────────────────────────────────────────────────────

function toggleTheme() {
  const html   = document.documentElement;
  const isDark = html.getAttribute("data-theme") === "dark";
  const next   = isDark ? "light" : "dark";
  html.setAttribute("data-theme", next);
  localStorage.setItem(THEME_KEY, next);
  editor.setOption("theme", next === "dark" ? "dracula" : "default");
  showToast(`Switched to ${next} theme`, "info", 1800);
}

const savedTheme = localStorage.getItem(THEME_KEY);
if (savedTheme) {
  document.documentElement.setAttribute("data-theme", savedTheme);
  editor.setOption("theme", savedTheme === "dark" ? "dracula" : "default");
}

// ── Execution History ──────────────────────────────────────────────────────

function loadHistory() {
  try { execHistory = JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
  catch { execHistory = []; }
}

function saveHistory(code, success, time) {
  loadHistory();
  const entry = { id: Date.now(), code, success, time, date: new Date().toLocaleString() };
  execHistory.unshift(entry);
  if (execHistory.length > MAX_HISTORY) execHistory.pop();
  localStorage.setItem(HISTORY_KEY, JSON.stringify(execHistory));
}

function renderHistory() {
  loadHistory();
  if (execHistory.length === 0) {
    historyList.innerHTML = `<p class="dim" style="padding:8px">No history yet. Run some code!</p>`;
    return;
  }
  historyList.innerHTML = "";
  execHistory.forEach(entry => {
    const div = document.createElement("div");
    div.className = "history-item";
    div.innerHTML = `
      <div class="history-meta">
        <span>${entry.date}</span>
        <span class="history-status ${entry.success ? "ok" : "err"}">${entry.success ? "✔ OK" : "✘ ERR"} · ${entry.time}s</span>
      </div>
      <pre class="history-preview">${escapeHtml(entry.code.slice(0, 200))}</pre>`;
    div.addEventListener("click", () => {
      editor.setValue(entry.code);
      historyModal.hidden = true;
      showToast("Code restored from history", "success");
    });
    historyList.appendChild(div);
  });
}

function clearHistory() {
  execHistory = [];
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
  showToast("History cleared", "info");
}

// ── Resizable Panels ───────────────────────────────────────────────────────

let isResizing = false, startX, startW;

resizer.addEventListener("mousedown", (e) => {
  isResizing = true;
  startX = e.clientX;
  startW = editorPanel.offsetWidth;
  resizer.classList.add("active");
  document.body.style.cursor    = "col-resize";
  document.body.style.userSelect = "none";
});

document.addEventListener("mousemove", (e) => {
  if (!isResizing) return;
  const totalW = editorPanel.parentElement.offsetWidth - resizer.offsetWidth;
  const minW   = 200;
  let newW     = Math.max(minW, Math.min(startW + (e.clientX - startX), totalW - minW));
  editorPanel.style.flex  = "none";
  editorPanel.style.width = newW + "px";
  outputPanel.style.flex  = "1";
  editor.refresh();
});

document.addEventListener("mouseup", () => {
  if (isResizing) {
    isResizing = false;
    resizer.classList.remove("active");
    document.body.style.cursor     = "";
    document.body.style.userSelect = "";
  }
});

// ── Utilities ──────────────────────────────────────────────────────────────

function escapeHtml(str) {
  return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

async function copyToClipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; }
  catch {
    const ta = Object.assign(document.createElement("textarea"),
      { value: text, style: "position:fixed;opacity:0" });
    document.body.appendChild(ta);
    ta.focus(); ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  }
}

function downloadFile(filename, content) {
  const a = Object.assign(document.createElement("a"), {
    href:     URL.createObjectURL(new Blob([content], { type: "text/plain" })),
    download: filename,
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

// ── Event Listeners ────────────────────────────────────────────────────────

runBtn.addEventListener("click", runCode);

clearEditorBtn.addEventListener("click", () => {
  if (!editor.getValue().trim()) return;
  editor.setValue("");
  localStorage.removeItem(STORAGE_KEY);
  showToast("Editor cleared", "info");
  editor.focus();
});

copyBtn.addEventListener("click", async () => {
  const code = editor.getValue();
  if (!code.trim()) { showToast("Nothing to copy", "warning"); return; }
  const ok = await copyToClipboard(code);
  showToast(ok ? "Copied to clipboard" : "Copy failed", ok ? "success" : "error");
});

downloadBtn.addEventListener("click", () => {
  const code = editor.getValue();
  if (!code.trim()) { showToast("Nothing to download", "warning"); return; }
  downloadFile("main.py", code);
  showToast("Downloaded main.py", "success");
});

clearOutputBtn.addEventListener("click", () => { clearOutput(); showToast("Output cleared", "info"); });
themeToggle.addEventListener("click", toggleTheme);

historyBtn.addEventListener("click", () => { renderHistory(); historyModal.hidden = false; });
closeHistoryBtn.addEventListener("click", () => { historyModal.hidden = true; });
clearHistoryBtn.addEventListener("click", clearHistory);
historyModal.addEventListener("click", (e) => { if (e.target === historyModal) historyModal.hidden = true; });

langSelect.addEventListener("change", () => {
  showToast(`Language set to ${langSelect.options[langSelect.selectedIndex].text}`, "info", 1500);
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); runCode(); }
  if (e.key === "Escape") historyModal.hidden = true;
});

footerYear.textContent = new Date().getFullYear();

// ── Boot ───────────────────────────────────────────────────────────────────

window.addEventListener("load", () => {
  editor.refresh();
  editor.focus();

  // Typing cursor animation on welcome line
  setTimeout(() => {
    const el = outputConsole.querySelector(".prompt-line");
    if (el) { el.classList.add("typing-cursor"); setTimeout(() => el.classList.remove("typing-cursor"), 3000); }
  }, 400);
});
