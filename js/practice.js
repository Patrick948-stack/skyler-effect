// "Try the same standard": write one sentence about each of two characters with the same template,
// then compare them. Nothing typed here is saved or sent; it stays on this page.
// Usage: <div data-practice data-a="Walter" data-b="Skyler"></div>
(function () {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const FIELDS = [
    ["wanted", "wanted", "what they were after"],
    ["chose", "chose to", "what they actually did"],
    ["hurt", "That hurt", "who paid for it"],
    ["because", "I think they were responsible because", "your reason"],
  ];
  // Words that describe a person rather than a choice (used only to prompt a second look; nothing is scored).
  const LABELS = ["manipulative", "annoying", "evil", "crazy", "selfish", "psycho", "nag", "nagging", "whiny", "controlling",
    "cold", "heartless", "toxic", "villain", "unbearable", "hypocrite", "stupid", "insufferable", "shrill", "bitch", "monster"];
  const EXAMPLE = {
    a: { wanted: "to leave his family secure, and later to be respected as the best", chose: "cook and sell meth and lie to everyone about it",
         hurt: "his family, his partner Jesse and the strangers his drugs reached", because: "he kept going long after the money was enough" },
    b: { wanted: "to protect her children from Walter and from his business", chose: "launder the money and keep his secret",
         hurt: "her own family's safety and the people the business harmed", because: "she knew what the money came from and helped hide it" },
  };
  let uid = 0;

  function mount(root) {
    if (!root || root.dataset.mounted) return;
    root.dataset.mounted = "1";
    const id = "p" + (++uid);
    const side = (k, name) => `
      <div class="practice-card">
        <label for="${id}-${k}-name">Character</label>
        <input id="${id}-${k}-name" data-k="${k}" data-f="name" value="${esc(name)}" autocomplete="off">
        ${FIELDS.map(([f, lead, ph]) => `
          <label for="${id}-${k}-${f}">${esc(lead)}…</label>
          <input id="${id}-${k}-${f}" data-k="${k}" data-f="${f}" placeholder="${esc(ph)}" autocomplete="off">`).join("")}
      </div>`;
    root.classList.add("practice");
    root.innerHTML = `
      <p class="practice-template">Use the same sentence for both: <strong>___ wanted ___. They chose ___. That hurt ___. I think they were responsible because ___.</strong></p>
      <div class="practice-cols">${side("a", root.dataset.a || "")}${side("b", root.dataset.b || "")}</div>
      <div class="practice-actions">
        <button type="button" class="pill pill-filled" data-go>Try the same standard</button>
        <button type="button" class="pill pill-outline" data-example>Show an example</button>
      </div>
      <p class="practice-note">Use any two characters. Nothing you type is saved or sent anywhere.</p>
      <div class="practice-out" data-out hidden aria-live="polite"></div>`;

    const val = (k, f) => root.querySelector(`[data-k="${k}"][data-f="${f}"]`).value.trim();
    const sentence = (k) => {
      const n = val(k, "name") || (k === "a" ? "The first character" : "The second character");
      const bit = (f, t) => (val(k, f) ? t(val(k, f)) : "");
      return [bit("wanted", (v) => `${n} wanted ${v}.`), bit("chose", (v) => `${n} chose to ${v.replace(/^to\s+/i, "")}.`),
        bit("hurt", (v) => `That hurt ${v}.`), bit("because", (v) => `I think ${n} was responsible because ${v}.`)].filter(Boolean).join(" ");
    };
    const out = root.querySelector("[data-out]");

    root.querySelector("[data-go]").addEventListener("click", () => {
      const na = val("a", "name") || "the first character", nb = val("b", "name") || "the second character";
      const checks = [];
      const gap = (f, msg) => {
        const a = !!val("a", f), b = !!val("b", f);
        if (a && !b) checks.push(msg(na, nb)); else if (b && !a) checks.push(msg(nb, na));
      };
      gap("wanted", (x, y) => `You gave ${esc(x)} a motive but not ${esc(y)}. What did ${esc(y)} want?`);
      gap("hurt", (x, y) => `You named the harm ${esc(x)} caused, but not the harm ${esc(y)} caused.`);
      ["a", "b"].forEach((k) => {
        const text = (val(k, "because") + " " + val(k, "wanted")).toLowerCase();
        const hit = LABELS.find((w) => new RegExp(`\\b${w}\\b`).test(text));
        if (hit) checks.push(`Your sentence about ${esc(val(k, "name") || "one character")} uses “${hit},” which describes a person, not a choice. What did they do?`);
      });
      if (!val("a", "wanted") && !val("b", "wanted")) checks.push("Start with what each of them wanted. That is the part we tend to skip.");
      checks.push("Did you give one character a motive and the other only a label? Change one sentence if you like, then copy the pair.");
      out.innerHTML = `
        <h3>Your two sentences, side by side</h3>
        <div class="practice-sent"><p>${esc(sentence("a")) || "…"}</p><p>${esc(sentence("b")) || "…"}</p></div>
        <ul class="practice-check">${checks.map((c) => `<li>${c}</li>`).join("")}</ul>
        <div class="practice-actions"><button type="button" class="pill pill-outline" data-copy>Copy both sentences</button><span class="copied" data-copied hidden>Copied</span></div>`;
      out.hidden = false;
      out.querySelector("[data-copy]").addEventListener("click", async () => {
        const text = sentence("a") + "\n\n" + sentence("b");
        try { await navigator.clipboard.writeText(text); }
        catch (e) { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (e2) {} t.remove(); }
        out.querySelector("[data-copied]").hidden = false;
      });
    });

    root.querySelector("[data-example]").addEventListener("click", () => {
      root.querySelector('[data-k="a"][data-f="name"]').value = "Walter";
      root.querySelector('[data-k="b"][data-f="name"]').value = "Skyler";
      ["a", "b"].forEach((k) => FIELDS.forEach(([f]) => { root.querySelector(`[data-k="${k}"][data-f="${f}"]`).value = EXAMPLE[k][f]; }));
      root.querySelector("[data-go]").click();
    });
  }
  window.Practice = { mount };
  document.querySelectorAll("[data-practice]").forEach(mount);
})();
