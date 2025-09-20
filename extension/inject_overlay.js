// inject_overlay.js
// This file is executed in page context. Use module to keep scope.
(() => {
    if (window.__agentic_overlay_present) return;
    window.__agentic_overlay_present = true;

    const BASE_API = "http://localhost:3000"; // update to your server URL when deployed

    // build overlay DOM
    const overlay = document.createElement("div");
    overlay.id = "agentic-overlay";
    overlay.innerHTML = `
    <div class="agentic-header">
      <div class="agentic-title">Agentic AI</div>
      <div class="agentic-controls">
        <select id="agentic-role" aria-label="Select role">
          <option value="assistant">Assistant</option>
          <option value="lawyer">Lawyer</option>
          <option value="therapist">Therapist</option>
          <option value="career_coach">Career Coach</option>
          <option value="teacher">Teacher</option>
        </select>
        <button id="agentic-close" title="Close">✕</button>
      </div>
    </div>

    <div class="agentic-body">
      <div id="agentic-emotion" class="emotion-pill">Tone: —</div>
      <div id="agentic-conversation" class="conversation"></div>
    </div>

    <div class="agentic-footer">
      <input id="agentic-input" placeholder="Type here..." />
      <button id="agentic-send">Send</button>
    </div>
  `;

    document.body.appendChild(overlay);

    // basic open/close & animation classes
    overlay.classList.add("agentic-closed");
    function openOverlay() {
        overlay.classList.remove("agentic-closed");
        overlay.classList.add("agentic-open");
        document.getElementById("agentic-input").focus();
    }
    function closeOverlay() {
        overlay.classList.remove("agentic-open");
        overlay.classList.add("agentic-closed");
    }

    document.getElementById("agentic-close").addEventListener("click", closeOverlay);

    // receive typing/focus events from content_script via window events
    window.addEventListener("__AgenticUserTyping__", (ev) => {
        // show overlay on typing
        openOverlay();
        const input = document.getElementById("agentic-input");
        // prefill small text - keep cursor at end
        if (ev.detail && ev.detail.value) {
            input.value = ev.detail.value;
        }
    });

    window.addEventListener("__AgenticFocused__", () => {
        // open overlay on focus (optional)
        // openOverlay();
    });

    // send to backend
    async function analyzeAndRespond(text, role) {
        const conv = document.getElementById("agentic-conversation");
        const emotionPill = document.getElementById("agentic-emotion");

        appendMessage("user", text);

        try {
            appendMessage("system", "Analyzing...");
            const res = await fetch(`${BASE_API}/api/analyze`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ text, role })
            });
            const data = await res.json();
            // expected response: { emotion: "...", stressScore: 0.8, reply: "..." }
            emotionPill.textContent = `Tone: ${data.emotion || "—"}${data.stressScore ? ` · stress ${Math.round(data.stressScore * 100)}%` : ""}`;
            // remove previous analyzing system message
            removeLastSystemAnalyzing();
            appendMessage("assistant", data.reply || "No response");
        } catch (err) {
            removeLastSystemAnalyzing();
            appendMessage("assistant", "Error contacting assistant. Check server.");
            console.error(err);
        }
    }

    function appendMessage(role, text) {
        const conv = document.getElementById("agentic-conversation");
        const el = document.createElement("div");
        el.className = `msg msg-${role}`;
        el.textContent = text;
        conv.appendChild(el);
        conv.scrollTop = conv.scrollHeight;
    }

    function removeLastSystemAnalyzing() {
        const conv = document.getElementById("agentic-conversation");
        const nodes = conv.querySelectorAll(".msg-system");
        if (nodes.length) nodes[nodes.length - 1].remove();
    }

    // wire UI
    document.getElementById("agentic-send").addEventListener("click", () => {
        const txt = document.getElementById("agentic-input").value.trim();
        const role = document.getElementById("agentic-role").value;
        if (!txt) return;
        analyzeAndRespond(txt, role);
        document.getElementById("agentic-input").value = "";
    });

    document.getElementById("agentic-input").addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            document.getElementById("agentic-send").click();
        }
    });

    // small styling helper appended to body (if you prefer to keep CSS separate, overlay.css handles visuals)
    // Support closing with Escape
    window.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeOverlay();
    });

    // initial intro message
    appendMessage("assistant", "Hi — I'm Agentic. Choose a role and type a message. I will detect tone & stress and reply in the chosen role.");
})();
