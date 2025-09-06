

document.addEventListener("DOMContentLoaded", () => {
  const theme = localStorage.getItem("editorTheme") || "dark";

  // init functions
  initTabs();
  initTypingEffects();
  enableDragReorder();

 
  // Ctrl+L line-through shortcut
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key.toLowerCase() === "l") {
      e.preventDefault();
      toggleLined();
    }
  });

  function toggleLined() {
    const selection = window.getSelection();
    if (!selection.rangeCount) return;

    const range = selection.getRangeAt(0);
    const selectedText = range.toString();
    if (!selectedText) return;

    const container = document.createElement("div");
    container.appendChild(range.cloneContents());

    const alreadyLined = container.querySelector(".lined");

    if (alreadyLined) {
      // unwrap
      const span = alreadyLined;
      const parent = span.parentNode;
      while (span.firstChild) {
        parent.insertBefore(span.firstChild, span);
      }
      parent.removeChild(span);
    } else {
      // wrap
      const span = document.createElement("span");
      span.classList.add("lined");
      span.textContent = selectedText;

      range.deleteContents();
      range.insertNode(span);
    }
  }
});
