/* Zaara extension — content script.
 * Injected ONLY when the user taps "Ask Zaara about this tab" (or the
 * right-click menu item). It never runs by itself in the background.
 *
 * What it reads: the page title, the page URL, and a short excerpt of the
 * VISIBLE text (max ~2000 characters) so Zaara can answer about the page.
 * What it NEVER reads: keystrokes, passwords, form inputs, cookies,
 * or anything typed into a field. It does not send anything anywhere —
 * it only returns the excerpt to the extension, which copies it for you.
 */
(() => {
  const MAX_CHARS = 2000;

  function visibleText() {
    /* Prefer the main article content when the page has one. */
    const root =
      document.querySelector("article") ||
      document.querySelector("main") ||
      document.body;
    if (!root) return "";

    const clone = root.cloneNode(true);
    /* Drop things that are not page content. */
    clone.querySelectorAll(
      "script, style, noscript, nav, header, footer, iframe, svg, " +
        "form, input, textarea, select, button, [aria-hidden='true']"
    ).forEach((el) => el.remove());

    const text = (clone.innerText || clone.textContent || "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    return text.slice(0, MAX_CHARS);
  }

  return {
    title: document.title || "",
    url: location.href,
    excerpt: visibleText(),
  };
})();
