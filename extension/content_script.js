(function () {
    if (window.__agentic_extension_installed) {
        chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
            if (msg.action === "open_overlay") {
                window.dispatchEvent(new CustomEvent("__AgenticUserTyping__", { detail: { value: "" } }));
                sendResponse({ status: "ok", message: "Overlay opened" });
            }
            return true;
        });
        return;
    }

    window.__agentic_extension_installed = true;

    // Inject overlay script & css into page
    try {
        const script = document.createElement("script");
        script.src = chrome.runtime.getURL("inject_overlay.js");
        script.type = "module";
        script.onload = () => console.log("Agentic overlay script loaded");
        script.onerror = (e) => console.error("Failed to load overlay script:", e);
        document.documentElement.appendChild(script);

        const link = document.createElement("link");
        link.href = chrome.runtime.getURL("overlay.css");
        link.rel = "stylesheet";
        link.onload = () => console.log("Agentic overlay CSS loaded");
        link.onerror = (e) => console.error("Failed to load overlay CSS:", e);
        document.documentElement.appendChild(link);
    } catch (error) {
        console.error("Error injecting overlay resources:", error);
    }

    // Helper: open overlay when user starts typing in input/textarea/contenteditable
    function handleTypingStart(e) {
        const target = e.target;
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
            // Only trigger for text inputs, not buttons, checkboxes, etc.
            if (target.type && !['text', 'search', 'url', 'email', 'password'].includes(target.type)) {
                return;
            }

            window.dispatchEvent(
                new CustomEvent("__AgenticUserTyping__", {
                    detail: { value: target.value || target.textContent || "" }
                })
            );
        }
    }

    // Add event listeners
    document.addEventListener("keydown", handleTypingStart, true);
    document.addEventListener("focusin", (e) => {
        const target = e.target;
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
            window.dispatchEvent(new CustomEvent("__AgenticFocused__", { detail: {} }));
        }
    });

    console.log("Agentic content script injected");

    // Listen for popup message to open overlay
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
        console.log("Content script received message:", msg);

        if (msg.action === "open_overlay") {
            // Wait a bit for overlay to be ready if it was just injected
            setTimeout(() => {
                window.dispatchEvent(new CustomEvent("__AgenticUserTyping__", { detail: { value: "" } }));
                sendResponse({ status: "ok", message: "Overlay opened" });
            }, 50);

            return true; // Keep message channel open for async response
        }

        sendResponse({ status: "unknown_action" });
        return true;
    });

    // Add a ready check function that the popup can use
    window.__agenticReady = true;
})();