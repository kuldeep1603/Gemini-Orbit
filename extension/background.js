chrome.runtime.onInstalled.addListener(() => {
  console.log("Agentic Assistant installed");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("bg got", message);
  sendResponse({ status: "ok" });
  return true;
});
