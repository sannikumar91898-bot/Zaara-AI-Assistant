/* Zaara extension — background service worker (Manifest V3).
 * Runs only when the popup or the context menu calls it.
 * It never reads tabs on its own, never watches browsing, and stores
 * nothing except the user's own setting (open chat after asking) and,
 * only if a clipboard copy fails, the last question text so the user
 * can copy it by hand.
 */

const ZAARA_CHAT = "https://zaara-your-smart-personal-ai-assist.vercel.app/chat";

/* "Ask Zaara about this page" — right-click menu on any web page. */
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "zaara-ask-page",
    title: "Ask Zaara about this page",
    contexts: ["page"],
    documentUrlPatterns: ["https://*/*", "http://*/*"],
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "zaara-ask-page" && tab && tab.id) {
    askAboutTab(tab);
  }
});

/* The popup asks us to read the active tab. */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === "ask-about-tab") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab) {
        sendResponse({ ok: false, error: "No active tab found." });
        return;
      }
      askAboutTab(tab).then(sendResponse);
    });
    return true; /* keep the channel open for the async reply */
  }
  return false;
});

/**
 * Read the given tab (title, URL, short visible-text excerpt) ONLY because
 * the user tapped "Ask Zaara" or the right-click menu item.
 * Then copy a ready-made question to the clipboard and, if the user
 * enabled it, open Zaara chat — the user pastes the question there.
 * Zaara's site has no prefill/query API, so clipboard + open chat is the
 * reliable way; nothing is invented.
 *
 * Clipboard note: a service worker has no document, so the copy runs
 * inside the page itself (chrome.scripting, user-gesture context).
 * If that still fails, the question is saved to storage so the popup
 * can show it for a manual copy — we never pretend it was copied.
 */
async function askAboutTab(tab) {
  if (!tab.url || (!tab.url.startsWith("http://") && !tab.url.startsWith("https://"))) {
    return { ok: false, error: "This tab is not a web page, so Zaara can't read it." };
  }
  let page;
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    });
    page = results && results[0] && results[0].result;
  } catch (e) {
    return {
      ok: false,
      error: "Could not read this page. It may block extensions (for example, Chrome system pages).",
    };
  }
  if (!page || !page.url) {
    return { ok: false, error: "Could not read this page." };
  }

  const question =
    "Is page ke baare me batao:\n" +
    (page.title ? page.title + "\n" : "") +
    page.url +
    (page.excerpt ? "\n\n" + page.excerpt : "");

  let copied = false;
  try {
    const copyResults = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: (text) => {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(text).then(
            () => true,
            () => false
          );
        }
        return false;
      },
      args: [question],
    });
    copied = Boolean(copyResults && copyResults[0] && copyResults[0].result);
  } catch (e) {
    copied = false;
  }
  if (!copied) {
    await chrome.storage.local.set({ lastQuestion: question, lastQuestionAt: Date.now() });
  } else {
    await chrome.storage.local.remove("lastQuestion");
  }

  const settings = await chrome.storage.local.get({ openChatAfterAsk: true });
  if (settings.openChatAfterAsk !== false) {
    await chrome.tabs.create({ url: ZAARA_CHAT });
  }
  return { ok: true, title: page.title, url: page.url, copied };
}
