document.getElementById('open').addEventListener('click', () => {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
        const tab = tabs[0];
        const tabId = tab.id;
        const url = tab.url;

        // Check if we can access this page
        if (!canAccessPage(url)) {
            showError(`Cannot access this page type. Please navigate to a regular website (http/https) and try again.`);
            return;
        }

        try {
            // First, ensure the content script is injected
            await chrome.scripting.executeScript({
                target: { tabId },
                files: ["content_script.js"]
            });

            // Small delay to ensure content script is ready
            setTimeout(() => {
                chrome.tabs.sendMessage(tabId, { action: "open_overlay" }, (response) => {
                    if (chrome.runtime.lastError) {
                        console.warn("Message error:", chrome.runtime.lastError.message);
                        showError("Could not communicate with page. Try refreshing the page and try again.");
                    } else {
                        console.log("Overlay opened successfully:", response);
                        showSuccess("Overlay opened!");
                        // Close popup after success
                        setTimeout(() => window.close(), 1000);
                    }
                });
            }, 100);

        } catch (error) {
            console.error("Script injection error:", error);
            showError("Could not inject overlay. Try refreshing the page and try again.");
        }
    });
});

function canAccessPage(url) {
    const restrictedPrefixes = [
        'chrome://',
        'chrome-extension://',
        'edge://',
        'about:',
        'moz-extension://',
        'chrome-search://',
        'chrome-devtools://'
    ];

    return !restrictedPrefixes.some(prefix => url.startsWith(prefix)) &&
        (url.startsWith('http://') || url.startsWith('https://'));
}

function showError(message) {
    const container = document.body;
    const existingStatus = container.querySelector('.status');
    if (existingStatus) existingStatus.remove();

    const status = document.createElement('div');
    status.className = 'status error';
    status.textContent = message;
    container.appendChild(status);
}

function showSuccess(message) {
    const container = document.body;
    const existingStatus = container.querySelector('.status');
    if (existingStatus) existingStatus.remove();

    const status = document.createElement('div');
    status.className = 'status success';
    status.textContent = message;
    container.appendChild(status);
}