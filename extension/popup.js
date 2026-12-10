/* Zaara extension — popup.
 * Everything here runs only when YOU open the popup and tap a button.
 * No tab is read, no page is opened, nothing is copied — until you tap.
 */

const ZAARA_CHAT = "https://zaara-your-smart-personal-ai-assist.vercel.app/chat";

const $ = (id) => document.getElementById(id);
const statusEl = $("status");
const msgEl = $("msg");
const tabInfoEl = $("tabinfo");
const askBtn = $("askTab");
const openChatBtn = $("openChat");
const openLinkBtn = $("openLink");
const linkInput = $("linkInput");
const openAfterAsk = $("openAfterAsk");

function say(text, isError) {
  msgEl.textContent = text;
  msgEl.classList.toggle("error", Boolean(isError));
}

function showTab(tab) {
  if (!tab || !tab.url) {
    statusEl.innerHTML = "No readable tab open.";
    askBtn.disabled = true;
    return;
  }
  const isZaara = tab.url.startsWith("https://zaara-your-smart-personal-ai-assist.vercel.app/");
  const isWeb = tab.url.startsWith("http://") || tab.url.startsWith("https://");
  statusEl.innerHTML = isZaara
    ? "You are on <b>Zaara</b> — ready."
    : "This tab: <b>" + escapeHtml(tab.title || tab.url) + "</b>";
  askBtn.disabled = !isWeb;
  if (!isWeb) {
    statusEl.innerHTML = "This tab can't be read (not a web page). Open a website first.";
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/* Ask the background worker to read the current tab and prepare the
 * question. The worker does the tab work; the popup never touches a page
 * directly. */
async function askAboutTab() {
  askBtn.disabled = true;
  say("Reading this page…");
  try {
    const res = await chrome.runtime.sendMessage({ type: "ask-about-tab" });
    if (!res || !res.ok) {
      say(res && res.error ? res.error : "Could not read this page.", true);
      return;
    }
    tabInfoEl.style.display = "block";
    tabInfoEl.innerHTML =
      "<b>" + escapeHtml(res.title || res.url) + "</b>" + escapeHtml(res.url);
    if (res.copied === false) {
      /* Copy did not work — show the question so the user can copy it by hand. */
      const saved = await chrome.storage.local.get({ lastQuestion: "" });
      const q = saved.lastQuestion || "";
      tabInfoEl.innerHTML +=
        '<br><br><b>Copy nahi hua — ye text khud copy karke Zaara chat me paste karo:</b><br>' +
        escapeHtml(q);
      say("Copy nahi hua — upar wala text khud copy karo.", true);
    } else {
      say("Question copied — paste it in Zaara chat (Ctrl+V).");
    }
  } catch (e) {
    say("Something went wrong. Please try again.", true);
  } finally {
    askBtn.disabled = false;
  }
}

async function openZaaraChat() {
  await chrome.tabs.create({ url: ZAARA_CHAT });
  window.close();
}

async function openLink() {
  let raw = linkInput.value.trim();
  if (!raw) {
    say("Paste a link first.", true);
    return;
  }
  if (!/^https?:\/\//i.test(raw)) raw = "https://" + raw;
  let url;
  try {
    url = new URL(raw);
  } catch (e) {
    say("That doesn't look like a valid link.", true);
    return;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    say("Only http(s) links can be opened.", true);
    return;
  }
  await chrome.tabs.create({ url: url.href });
  window.close();
}

/* Restore the one setting we keep: whether to open Zaara chat after asking. */
chrome.storage.local.get({ openChatAfterAsk: true }, (items) => {
  openAfterAsk.checked = items.openChatAfterAsk !== false;
});
openAfterAsk.addEventListener("change", () => {
  chrome.storage.local.set({ openChatAfterAsk: openAfterAsk.checked });
});

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  showTab(tabs && tabs[0]);
});

askBtn.addEventListener("click", askAboutTab);
openChatBtn.addEventListener("click", openZaaraChat);
openLinkBtn.addEventListener("click", openLink);
linkInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") openLink();
});
