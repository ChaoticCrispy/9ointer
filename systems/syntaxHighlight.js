document.addEventListener("DOMContentLoaded", () => {
  const editor = document.getElementById("tab-container");
  if (!editor) return;

  editor.contentEditable = "true";

  function createCodeBlock(language = "plaintext", code = "") {
    const wrapper = document.createElement("div");
    wrapper.className = "code-block-wrapper";
    wrapper.style.position = "relative";
    wrapper.style.margin = "8px 0";

    const pre = document.createElement("pre");
    const codeEl = document.createElement("code");
    codeEl.className = `language-${language}`;
    codeEl.contentEditable = "true"; // allow inline editing
    codeEl.spellcheck = false;
    codeEl.textContent = code;

    pre.appendChild(codeEl);
    wrapper.appendChild(pre);

    // Delete button
    const delBtn = document.createElement("button");
    delBtn.textContent = "×";
    delBtn.className = "delete-code-btn";
    delBtn.onclick = () => wrapper.remove();
    wrapper.appendChild(delBtn);

    // Rehighlight whenever user types
    codeEl.addEventListener("input", () => {
      hljs.highlightElement(codeEl);
    });

    // Initial highlight
    hljs.highlightElement(codeEl);

    return wrapper;
  }

  function replaceTriggerWithBlock(node, lang) {
    const block = createCodeBlock(lang, "");
    const parent = node.parentNode;

    // Remove the trigger text
    node.textContent = "";

    // Insert the block after this line
    parent.insertAdjacentElement("afterend", block);

    // Add a paragraph after block for typing
    const p = document.createElement("div");
    p.innerHTML = "<br>";
    block.insertAdjacentElement("afterend", p);

    // Move caret into the code block
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(block.querySelector("code"));
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  editor.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const sel = window.getSelection();
      if (!sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      const node = range.startContainer;

      // Only trigger if text node starts with ```
      if (node.nodeType === 3 && node.textContent.trim().startsWith("```")) {
        e.preventDefault();

        const parts = node.textContent.trim().split("```");
        const lang = parts[1]?.trim() || "plaintext";

        replaceTriggerWithBlock(node, lang);
      }
    }
  });
});