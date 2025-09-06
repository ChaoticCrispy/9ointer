//------------------------------------------------------------------------------ Storage Helpers
function getTabsList() {
  return JSON.parse(localStorage.getItem("tabs") || "[]");
}
function setTabsList(arr) {
  localStorage.setItem("tabs", JSON.stringify(arr || []));
}
function getFolders() {
  const f = JSON.parse(localStorage.getItem("folders") || "[]");
  return f.map((x) => ({
    id: x.id || `Folder${Date.now()}`,
    name: x.name || x.id || "New Folder",
    tabs: Array.isArray(x.tabs) ? x.tabs : [],
  }));
}
function setFolders(folders) {
  localStorage.setItem("folders", JSON.stringify(folders || []));
}

//------------------------------------------------------------------------------ Fades
function updateFades(tabsWrapper) {
  if (!tabsWrapper) return;
  const maxScroll = Math.max(0, tabsWrapper.scrollWidth - tabsWrapper.clientWidth);
  const x = tabsWrapper.scrollLeft;
  const fadeWidth = 32;
  const leftStrength = Math.min(x / (fadeWidth * 0.6), 1);
  const rightStrength = Math.min((maxScroll - x) / (fadeWidth * 0.6), 1);
  const fadeLeft = tabsWrapper.querySelector(".tabs-fade.left");
  const fadeRight = tabsWrapper.querySelector(".tabs-fade.right");
  if (fadeLeft && fadeRight) {
    fadeLeft.style.opacity = maxScroll <= 0 ? 0 : leftStrength;
    fadeRight.style.opacity = maxScroll <= 0 ? 0 : rightStrength;
  }
}

//------------------------------------------------------------------------------ Tab Creation
function createTabButton(tabId, tabName = tabId) {
  const tabBtn = document.createElement("button");
  tabBtn.className = "tab-button";
  tabBtn.draggable = true;
  tabBtn.dataset.id = tabId; // keep DOM <-> storage in sync

  tabBtn.style.display = "flex";
  tabBtn.style.alignItems = "center";
  tabBtn.style.justifyContent = "space-between";
  tabBtn.style.gap = "6px";

  const span = document.createElement("span");
  span.contentEditable = false;
  span.innerText = tabName;

  span.ondblclick = () => {
    span.contentEditable = true;
    span.focus();
    document.getSelection().collapse(span, 1);
  };
  span.onblur = () => {
    renameTab(span, tabId);
    span.contentEditable = false;
  };
  span.onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      span.blur();
    }
  };

  const del = document.createElement("span");
  del.className = "delete-tab";
  del.innerText = "✕";

  let holdTimeout;
  const initiateDelete = () => {
    del.classList.add("danger");
    holdTimeout = setTimeout(() => deleteTab(tabId, tabBtn), 800);
  };
  const cancelDelete = () => {
    clearTimeout(holdTimeout);
    del.classList.remove("danger");
  };
  del.onmousedown = initiateDelete;
  del.onmouseup = del.onmouseleave = cancelDelete;
  del.ontouchstart = (e) => {
    e.preventDefault();
    initiateDelete();
  };
  del.ontouchend = del.ontouchcancel = cancelDelete;

  tabBtn.appendChild(span);
  tabBtn.appendChild(del);

  tabBtn.onclick = (e) => {
    if (e.target === del) return;
    openTab(e, tabId);
  };

  return tabBtn;
}

function renameTab(spanEl, id) {
  const name = (spanEl.innerText || "").trim();
  localStorage.setItem(`${id}-name`, name);
}
function saveTabContent(id) {
  const el = document.getElementById(id);
  if (el) localStorage.setItem(id, el.innerHTML);
}
function openTab(evt, tabName) {
  document.querySelectorAll(".tab-content").forEach((tab) => tab.classList.remove("active"));
  document.querySelectorAll(".tab-button").forEach((btn) => btn.classList.remove("active"));
  const content = document.getElementById(tabName);
  if (content) content.classList.add("active");
  evt.currentTarget.classList.add("active");
}
function deleteTab(tabId, tabBtn) {
  const tabContent = document.getElementById(tabId);
  if (tabBtn) tabBtn.remove();
  if (tabContent) tabContent.remove();

  localStorage.removeItem(tabId);
  localStorage.removeItem(`${tabId}-name`);

  let tabsList = getTabsList();
  let folders = getFolders();

  if (tabsList.includes(tabId)) {
    tabsList = tabsList.filter((id) => id !== tabId);
    setTabsList(tabsList);
  } else {
    for (const f of folders) f.tabs = f.tabs.filter((t) => t !== tabId);
    setFolders(folders);
  }

  const nextTab = document.querySelector(".tab-button");
  const nextContent = document.querySelector(".tab-content");
  if (nextTab && nextContent) {
    nextTab.classList.add("active");
    nextContent.classList.add("active");
  }
}

//------------------------------------------------------------------------------ Tab Decorations
function decorateAllTabs() {
  const emojis = ["📄", "📝", "📘", "🧾", "✏️", "💡", "🧠", "📋", "🗒️"];
  document.querySelectorAll(".tab-button").forEach((btn, i) => {
    if (!btn.querySelector(".tab-emoji")) {
      const icon = document.createElement("span");
      icon.textContent = emojis[i % emojis.length];
      icon.className = "tab-emoji";
      icon.style.marginRight = "6px";
      icon.style.opacity = "0.7";
      btn.insertBefore(icon, btn.firstChild);
    }
  });
}

//------------------------------------------------------------------------------ Helpers to persist order of loose tabs
function persistLooseTabsOrder() {
  const container = document.getElementById("tabs-wrapper");
  const ids = [];
  container.querySelectorAll(":scope > .tab-button").forEach((btn) => {
    // only top-level (not inside folder-group)
    if (btn.parentElement === container) {
      const id = btn.dataset.id;
      if (id) ids.push(id);
    }
  });
  setTabsList(ids);
}
function removeTabFromAllFolders(tabId) {
  const folders = getFolders();
  let changed = false;
  for (const f of folders) {
    const before = f.tabs.length;
    f.tabs = f.tabs.filter((t) => t !== tabId);
    if (f.tabs.length !== before) changed = true;
  }
  if (changed) setFolders(folders);
}

//------------------------------------------------------------------------------ Drag Reorder + Drag Into Folder
function enableDragReorder() {
  const tabsWrapper = document.getElementById("tabs-wrapper");
  if (!tabsWrapper) return;

  let draggedEl = null;
  let draggedFromFolderId = null;

  tabsWrapper.addEventListener("dragstart", (e) => {
    const t = e.target;
    if (t.classList.contains("tab-button") || t.classList.contains("folder-button")) {
      draggedEl = t;
      draggedFromFolderId = null;
      const fg = t.closest(".folder-group");
      if (fg) draggedFromFolderId = fg.id.replace("-group", "");

      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", "dragging");
      t.classList.add("dragging");
    }
  });

  tabsWrapper.addEventListener("dragend", () => {
    if (draggedEl) {
      draggedEl.classList.remove("dragging");
      draggedEl = null;
      draggedFromFolderId = null;
    }
    const placeholder = document.querySelector(".drag-placeholder");
    if (placeholder) placeholder.remove();
    document.querySelectorAll(".folder-button.drag-over").forEach(btn => btn.classList.remove("drag-over"));
  });

  tabsWrapper.addEventListener("dragover", (e) => {
    e.preventDefault();
    if (!draggedEl) return;

    // Hovering a folder to drop a tab inside
    const folderBtn = e.target.closest(".folder-button");
    if (folderBtn && draggedEl.classList.contains("tab-button")) {
      folderBtn.classList.add("drag-over");
      return; // don't draw placeholder over folders
    } else {
      document.querySelectorAll(".folder-button.drag-over").forEach(btn => btn.classList.remove("drag-over"));
    }

    // Normal reordering with placeholder
    const afterElement = getDragAfterElement(tabsWrapper, e.clientX);

    let placeholder = document.querySelector(".drag-placeholder");
    if (!placeholder) {
      placeholder = document.createElement("div");
      placeholder.className = "drag-placeholder";
      placeholder.style.width = draggedEl.offsetWidth + "px";
      placeholder.style.height = draggedEl.offsetHeight + "px";
      placeholder.style.border = "2px dashed #888";
      placeholder.style.borderRadius = "6px";
      placeholder.style.opacity = "0.6";
    }

    if (afterElement == null) {
      tabsWrapper.appendChild(placeholder);
    } else {
      tabsWrapper.insertBefore(placeholder, afterElement);
    }
  });

  tabsWrapper.addEventListener("drop", (e) => {
    const folderBtn = e.target.closest(".folder-button");
    const placeholder = document.querySelector(".drag-placeholder");

    // --- Drop a TAB into a FOLDER ---
    if (draggedEl && folderBtn && draggedEl.classList.contains("tab-button")) {
      const folderGroup = folderBtn.nextElementSibling;
      if (folderGroup && folderGroup.classList.contains("folder-group")) {
        folderGroup.appendChild(draggedEl);

        const tabId = draggedEl.dataset.id || draggedEl.id;

        // Remove from loose tabs
        let tabsList = getTabsList().filter(id => id !== tabId);
        setTabsList(tabsList);

        // Remove from any previous folder
        removeTabFromAllFolders(tabId);

        // Add to target folder
        let folders = getFolders();
        const folderId = folderGroup.id.replace("-group", "");
        const folder = folders.find(f => f.id === folderId);
        if (folder && !folder.tabs.includes(tabId)) {
          folder.tabs.push(tabId);
          setFolders(folders);
        }
      }

      // cleanup
      if (placeholder) placeholder.remove();
      document.querySelectorAll(".folder-button.drag-over").forEach(btn => btn.classList.remove("drag-over"));
      return;
    }

    // --- Normal reordering / move to main strip ---
    if (draggedEl && placeholder) {
      if (draggedEl.classList.contains("folder-button")) {
        // move folder button AND its group
        const group = draggedEl.nextElementSibling;
        tabsWrapper.insertBefore(draggedEl, placeholder);
        if (group && group.classList.contains("folder-group")) {
          tabsWrapper.insertBefore(group, draggedEl.nextSibling);
        }
      } else {
        // moving/ordering a TAB on main strip
        tabsWrapper.insertBefore(draggedEl, placeholder);

        const tabId = draggedEl.dataset.id || draggedEl.id;

        // ensure it's not inside a folder anymore
        if (draggedFromFolderId) {
          removeTabFromAllFolders(tabId);
        }

        // make sure it exists in loose list, then persist order by scanning
        let tabsList = getTabsList();
        if (!tabsList.includes(tabId)) {
          tabsList.push(tabId);
          setTabsList(tabsList);
        }
        persistLooseTabsOrder();
      }
      placeholder.remove();
    }

    document.querySelectorAll(".folder-button.drag-over").forEach(btn => btn.classList.remove("drag-over"));
  });

  function getDragAfterElement(container, x) {
    const controls = document.getElementById("tabs-controls");

    // only drag top-level buttons (tabs + folders), not folder children
    const draggableElements = [...container.querySelectorAll(":scope > .tab-button, :scope > .folder-button")]
      .filter(el =>
        el !== draggedEl &&
        el.offsetParent !== null &&
        (!controls || (controls.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING))
      );

    return draggableElements.reduce(
      (closest, child) => {
        const box = child.getBoundingClientRect();
        const offset = x - box.left - box.width / 2;
        if (offset < 0 && offset > closest.offset) {
          return { offset, element: child };
        } else {
          return closest;
        }
      },
      { offset: Number.NEGATIVE_INFINITY }
    ).element;
  }
}

//------------------------------------------------------------------------------ Folder Creation
function buildFolderDOM(folder, foldersArrayRef) {
  const tabs = document.getElementById("tabs-wrapper");
  const controls = document.getElementById("tabs-controls");

  const folderBtn = document.createElement("button");
  folderBtn.className = "folder-button";
  folderBtn.draggable = true;
  folderBtn.style.display = "flex";
  folderBtn.style.alignItems = "center";
  folderBtn.style.justifyContent = "space-between";
  folderBtn.style.gap = "8px";
  const nameSpan = document.createElement("span");
  nameSpan.contentEditable = false;
  nameSpan.innerText = `📂 ${folder.name}`;

  nameSpan.ondblclick = () => {
    nameSpan.contentEditable = true;
    nameSpan.focus();
    // put caret at end
    const sel = window.getSelection();
    sel.collapse(nameSpan, 1);
  };
  nameSpan.onblur = () => {
    const folders = getFolders();
    const f = folders.find(f => f.id === folder.id);
    if (f) {
      // strip 📂 when saving
      f.name = nameSpan.innerText.replace(/^📂\s*/, "").trim() || "New Folder";
      setFolders(folders);
      nameSpan.innerText = `📂 ${f.name}`;
    }
    nameSpan.contentEditable = false;
  };
  nameSpan.onkeydown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      nameSpan.blur();
    }
  };

  folderBtn.appendChild(nameSpan);

  const del = document.createElement("span");
  del.className = "delete-folder";
  del.textContent = "×";
  folderBtn.appendChild(del);

  // group for this folder’s tabs
  const folderGroup = document.createElement("div");
  folderGroup.id = `${folder.id}-group`;
  folderGroup.className = "folder-group";
  folderGroup.style.display = "none";

  // insert after controls so it lives in the same row
  if (controls && controls.parentElement === tabs) {
    tabs.insertBefore(folderBtn, controls.nextSibling);
    tabs.insertBefore(folderGroup, folderBtn.nextSibling);
  } else {
    tabs.appendChild(folderBtn);
    tabs.appendChild(folderGroup);
  }

  // toggle open/close
  folderBtn.onclick = (e) => {
    if (e.target.classList.contains("delete-folder")) return;
    const isOpen = folderGroup.style.display === "none";
    folderGroup.style.display = isOpen ? "inline-flex" : "none";
    folderBtn.classList.toggle("open", isOpen);
  };

  // delete folder & its tabs
  let holdTimeout;
  const initiateDelete = () => {
    del.classList.add("danger");
    holdTimeout = setTimeout(() => {
      deleteFolder(folder.id, folderBtn, folderGroup);
      persistLooseTabsOrder();
    }, 800);
  };
  const cancelDelete = () => {
    clearTimeout(holdTimeout);
    del.classList.remove("danger");
  };

  del.onmousedown = (e) => {
    e.stopPropagation();
    initiateDelete();
  };
  del.onmouseup = del.onmouseleave = cancelDelete;

  // mobile/touch support
  del.ontouchstart = (e) => {
    e.preventDefault();
    initiateDelete();
  };
  del.ontouchend = del.ontouchcancel = cancelDelete;
  return { folderBtn, folderGroup };
}

function deleteFolder(folderId, folderBtn, folderGroup) {
  const folders = getFolders();
  const f = folders.find((x) => x.id === folderId);
  if (f) {
    let tabsList = getTabsList();
    for (const tabId of f.tabs) {
      const tabContent = document.getElementById(tabId);
      if (tabContent) tabContent.remove();
      localStorage.removeItem(tabId);
      localStorage.removeItem(`${tabId}-name`);
      tabsList = tabsList.filter((t) => t !== tabId);
    }
    setTabsList(tabsList);
    const newFolders = folders.filter((x) => x.id !== folderId);
    setFolders(newFolders);
  }
  if (folderBtn) folderBtn.remove();
  if (folderGroup) folderGroup.remove();

  const nextTab = document.querySelector(".tab-button");
  const nextContent = document.querySelector(".tab-content");
  if (nextTab && nextContent) {
    nextTab.classList.add("active");
    nextContent.classList.add("active");
  }
}

//------------------------------------------------------------------------------ Public Create Functions
function createTab() {
  const tabsEl       = document.getElementById("tabs-wrapper");
  const controls     = document.getElementById("tabs-controls");
  const tabContainer = document.getElementById("tab-container");

  const newId   = `Tab${Date.now()}`;
  const newName = newId;

  // If a folder is open, add the tab inside it; otherwise add as a loose tab.
  const openFolderBtn = document.querySelector(".folder-button.open");
  const openGroup = openFolderBtn ? openFolderBtn.nextElementSibling : null;

  if (openGroup && openGroup.classList.contains("folder-group")) {
    const folders = getFolders();
    const folderId = openGroup.id.replace("-group", "");
    const folder = folders.find(f => f.id === folderId);
    if (folder) {
      folder.tabs.push(newId);
      setFolders(folders);
    }

    localStorage.setItem(`${newId}-name`, newName);
    localStorage.setItem(newId, "");

    const newButton = createTabButton(newId, newName);
    openGroup.appendChild(newButton);

    const newTab = document.createElement("div");
    newTab.id = newId;
    newTab.className = "tab-content";
    newTab.contentEditable = true;
    newTab.addEventListener("input", () => saveTabContent(newId));
    tabContainer.appendChild(newTab);

    document.querySelectorAll(".tab-button").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
    newButton.classList.add("active");
    newTab.classList.add("active");

  } else {
    let tabsList = getTabsList();
    tabsList.push(newId);
    setTabsList(tabsList);

    localStorage.setItem(`${newId}-name`, newName);
    localStorage.setItem(newId, "");

    const newButton = createTabButton(newId, newName);
    if (controls && controls.parentElement === tabsEl) {
      tabsEl.insertBefore(newButton, controls.nextSibling);
    } else {
      tabsEl.appendChild(newButton);
    }

    const newTab = document.createElement("div");
    newTab.id = newId;
    newTab.className = "tab-content";
    newTab.contentEditable = true;
    newTab.addEventListener("input", () => saveTabContent(newId));
    tabContainer.appendChild(newTab);

    document.querySelectorAll(".tab-button").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
    newButton.classList.add("active");
    newTab.classList.add("active");

    persistLooseTabsOrder();
  }
}

function createFolder(name = "New Folder") {
  const folders = getFolders();
  const folder = { id: `Folder${Date.now()}`, name, tabs: [] };
  folders.push(folder);
  setFolders(folders);
  buildFolderDOM(folder, folders);
}

//------------------------------------------------------------------------------ Init
function initTabs() {
  const tabContainer = document.getElementById("tab-container");
  const strip = document.getElementById("tabs-wrapper");

  // ensure fades exist and are overlays
  let fadeLeft = strip.querySelector(".tabs-fade.left");
  let fadeRight = strip.querySelector(".tabs-fade.right");
  if (!fadeLeft || !fadeRight) {
    fadeLeft = document.createElement("div");
    fadeRight = document.createElement("div");
    fadeLeft.className = "tabs-fade left";
    fadeRight.className = "tabs-fade right";
    strip.appendChild(fadeLeft);
    strip.appendChild(fadeRight);
  }

  // 1) Build folders (buttons + groups)
  const folders = getFolders();
  setFolders(folders);
  const folderGroupsById = {};
  for (const folder of folders) {
    const { folderGroup } = buildFolderDOM(folder, folders);
    folderGroupsById[folder.id] = folderGroup;
  }

  // 2) Build tabs that live inside folders
  for (const folder of folders) {
    const folderGroup = folderGroupsById[folder.id];
    for (const tabId of folder.tabs) {
      const tabName = localStorage.getItem(`${tabId}-name`) ?? tabId;
      const tabContent = localStorage.getItem(tabId);
      if (tabContent !== null) {
        const tabBtn = createTabButton(tabId, tabName);
        folderGroup.appendChild(tabBtn);

        if (!document.getElementById(tabId)) {
          const tabEl = document.createElement("div");
          tabEl.id = tabId;
          tabEl.className = "tab-content";
          tabEl.contentEditable = true;
          tabEl.innerHTML = tabContent;
          tabEl.addEventListener("input", () => saveTabContent(tabId));
          tabContainer.appendChild(tabEl);
        }
      }
    }
  }

  // 3) Build loose tabs (exclude any already in folders)
  const loose = getTabsList().filter((t) => !folders.some((f) => f.tabs.includes(t)));
  for (const tabId of loose) {
    const tabName = localStorage.getItem(`${tabId}-name`) ?? tabId;
    const tabContent = localStorage.getItem(tabId);
    if (tabContent !== null) {
      const controls = document.getElementById("tabs-controls");
      const tabBtn = createTabButton(tabId, tabName);
      if (controls && controls.parentElement === strip) {
        strip.insertBefore(tabBtn, controls.nextSibling);
      } else {
        strip.appendChild(tabBtn);
      }

      if (!document.getElementById(tabId)) {
        const tabEl = document.createElement("div");
        tabEl.id = tabId;
        tabEl.className = "tab-content";
        tabEl.contentEditable = true;
        tabEl.innerHTML = tabContent;
        tabEl.addEventListener("input", () => saveTabContent(tabId));
        tabContainer.appendChild(tabEl);
      }
    }
  }

  // 4) Activate first available tab
  const firstTab = document.querySelector(".tab-button");
  const firstContent = document.querySelector(".tab-content");
  if (firstTab && firstContent) {
    firstTab.classList.add("active");
    firstContent.classList.add("active");
  }

  // 5) Fades + controls
  strip.addEventListener("scroll", () => updateFades(strip));
  window.addEventListener("resize", () => updateFades(strip));
  updateFades(strip);

  const addTabBtn = document.getElementById("add-tab-button");
  const addFolderBtn = document.getElementById("add-folder-button");
  if (addTabBtn) addTabBtn.addEventListener("click", createTab);
  if (addFolderBtn) addFolderBtn.addEventListener("click", () => createFolder("New Folder"));

  enableDragReorder();
  decorateAllTabs();
}

window.initTabs = initTabs;
