/**
 * Aura Proxy Interface Logic
 * Features: Dynamic Shortcuts (with Images), Drag & Drop, Modal Management
 */

const inputUrl = document.getElementById("input-url");
const hero = document.getElementById("hero");
const browserUi = document.getElementById("browser-ui");
const viewContainer = document.getElementById("view-container");
const activeUrlInput = document.getElementById("active-url");
const loader = document.getElementById("loader");
const tabsBar = document.getElementById("tabs-bar");
const btnNewTab = document.getElementById("btn-new-tab");
const ipStatusBadge = document.getElementById('ip-status-badge');
const ipTextEl = document.getElementById('ip-text');
const shortcutsGrid = document.getElementById('shortcuts-grid');
const addShortcutBtn = document.getElementById('add-shortcut');

// Settings Elements
const openSettingsBtn = document.getElementById('open-settings');
const closeSettingsBtn = document.getElementById('close-settings');
const settingsOverlay = document.getElementById('settings-overlay');
const searchEngineSelect = document.getElementById('search-engine-select');

// Shortcut Modal Elements
const shortcutModal = document.getElementById('shortcut-modal-overlay');
const closeShortcutModalBtn = document.getElementById('close-shortcut-modal');
const saveShortcutBtn = document.getElementById('save-shortcut-btn');
const deleteShortcutBtn = document.getElementById('delete-shortcut-btn');
const modalTitle = document.getElementById('shortcut-modal-title');
const nameInput = document.getElementById('shortcut-name-input');
const urlInput = document.getElementById('shortcut-url-input');
const imgInput = document.getElementById('shortcut-img-input');

let connection = null;
let tabs = [];
let activeTabId = null;
let activeShortcutIndex = null;
let isEditingShortcut = false;

const defaultShortcuts = [
  { name: "Google", url: "https://www.google.com", color: "#4285F4" },
  { name: "YouTube", url: "https://www.youtube.com", color: "#FF0000" },
  { name: "Reddit", url: "https://www.reddit.com", color: "#FF4500" },
  { name: "GitHub", url: "https://github.com", color: "#ffffff" }
];

let settings = {
  searchEngine: "https://duckduckgo.com/?q=",
  shortcuts: [...defaultShortcuts]
};

// --- CORE SYSTEM ---

const loadSettings = () => {
  try {
    const saved = localStorage.getItem('aura-settings-v5');
    if (saved) settings = { ...settings, ...JSON.parse(saved) };
  } catch (e) {
    console.warn("Failed to load settings from localStorage:", e);
  }
  if (searchEngineSelect) searchEngineSelect.value = settings.searchEngine;
  renderShortcuts();
};

const saveSettings = () => {
  try {
    localStorage.setItem('aura-settings-v5', JSON.stringify(settings));
  } catch (e) {
    console.warn("Failed to save settings to localStorage:", e);
  }
};

// --- SHORTCUTS ENGINE (DYNAMIC + DND + IMAGES) ---

function renderShortcuts() {
  shortcutsGrid.innerHTML = '';

  settings.shortcuts.forEach((s, index) => {
    const el = document.createElement('div');
    el.className = 'shortcut-item';
    el.draggable = true;
    
    let iconContent = '';
    let iconStyle = `color: ${s.color || '#fff'}`;
    
    if (s.image) {
      iconStyle = `background-image: url('${s.image}'); color: transparent;`;
      iconContent = '';
    } else {
      iconContent = s.name[0];
    }

    el.innerHTML = `
      <div class="shortcut-more" title="Editar"><i class="fas fa-ellipsis-v"></i></div>
      <div class="shortcut-icon" style="${iconStyle}">${iconContent}</div>
      <span class="shortcut-name">${s.name}</span>
    `;

    el.onclick = (e) => {
      if (e.target.closest('.shortcut-more')) {
        e.stopPropagation();
        openShortcutModal(index);
      } else {
        launchProxy(s.url);
      }
    };

    el.addEventListener('dragstart', (e) => {
      activeShortcutIndex = index;
      el.classList.add('dragging');
    });

    el.addEventListener('dragend', () => el.classList.remove('dragging'));

    el.addEventListener('dragover', (e) => {
      e.preventDefault();
      const targetIndex = index;
      if (activeShortcutIndex !== null && activeShortcutIndex !== targetIndex) {
        moveShortcut(activeShortcutIndex, targetIndex);
        activeShortcutIndex = targetIndex;
      }
    });

    shortcutsGrid.appendChild(el);
  });

  // Always re-append the Add Button at the end
  if (addShortcutBtn) {
    shortcutsGrid.appendChild(addShortcutBtn);
    // Re-attach listener just in case (though reference persists)
    addShortcutBtn.onclick = () => openShortcutModal(null);
  }
}

const moveShortcut = (from, to) => {
  const item = settings.shortcuts.splice(from, 1)[0];
  settings.shortcuts.splice(to, 0, item);
  saveSettings();
  renderShortcuts();
};

// --- SHORTCUT MODAL MANAGEMENT ---

function openShortcutModal(index = null) {
  isEditingShortcut = index !== null;
  activeShortcutIndex = index;

  if (isEditingShortcut) {
    const s = settings.shortcuts[index];
    modalTitle.textContent = "Editar Shortcut";
    nameInput.value = s.name;
    urlInput.value = s.url;
    imgInput.value = s.image || "";
    deleteShortcutBtn.style.display = "flex";
  } else {
    modalTitle.textContent = "Nuevo Shortcut";
    nameInput.value = "";
    urlInput.value = "";
    imgInput.value = "";
    deleteShortcutBtn.style.display = "none";
  }

  shortcutModal.classList.add('active');
}

function closeShortcutModal() {
  shortcutModal.classList.remove('active');
}

saveShortcutBtn.onclick = () => {
  const name = nameInput.value.trim();
  let url = urlInput.value.trim();
  const image = imgInput.value.trim();

  if (!name || !url) {
    alert("Por favor, introduce al menos el nombre y la URL.");
    return;
  }

  // Auto-fix URL
  if (!url.startsWith('http') && url.includes('.')) {
    url = 'https://' + url;
  }

  const shortcutData = { name, url, image, color: '#fff' };

  if (isEditingShortcut) {
    settings.shortcuts[activeShortcutIndex] = shortcutData;
  } else {
    settings.shortcuts.push(shortcutData);
  }

  saveSettings();
  renderShortcuts();
  closeShortcutModal();
};

deleteShortcutBtn.onclick = () => {
  if (confirm("¿Seguro que quieres eliminar este shortcut?")) {
    settings.shortcuts.splice(activeShortcutIndex, 1);
    saveSettings();
    renderShortcuts();
    closeShortcutModal();
  }
};

closeShortcutModalBtn.onclick = closeShortcutModal;
shortcutModal.onclick = (e) => { if (e.target === shortcutModal) closeShortcutModal(); };

// Attach Add Button Listener
if (addShortcutBtn) {
  addShortcutBtn.onclick = () => openShortcutModal(null);
}

// --- SETTINGS UI ---

openSettingsBtn.onclick = () => settingsOverlay.classList.add('active');
closeSettingsBtn.onclick = () => settingsOverlay.classList.remove('active');
settingsOverlay.onclick = (e) => { if (e.target === settingsOverlay) settingsOverlay.classList.remove('active'); };

searchEngineSelect.onchange = (e) => {
  settings.searchEngine = e.target.value;
  saveSettings();
};

// --- PROXY CORE ---

const initBareMux = async () => {
  try { 
    if (!connection) {
      if (typeof BareMux.createChannel === 'function') {
          // Enhancment: Use createChannel with options if available (Solution 2)
          console.log("Using BareMux.createChannel with extended timeout...");
          connection = await BareMux.createChannel({ 
              timeout: 5000, 
              retries: 5 
          }); 
      } else {
          console.log("BareMux.createChannel not found, using constructor fallback...");
          connection = new BareMux.BareMuxConnection("/baremux/worker.js");
      }
    }
    return connection;
  } catch (e) { 
    console.error("BareMux init failed:", e);
    // Silent recovery attempt using constructor if createChannel failed
    try {
        if (!connection) connection = new BareMux.BareMuxConnection("/baremux/worker.js");
        return connection;
    } catch (err) {
        alert("Error initializing proxy connection. Please reload the page.");
        return null; 
    }
  }
};

// connection initialized lazily
connection = null;

async function setupTransport() {
  const wispUrl = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/w/";
  try { 
      if (connection) {
          await connection.setTransport("/epoxy/index.mjs", [{ wisp: wispUrl }]); 
      }
  } catch (e) {
      console.error("Transport setup failed:", e);
  }
}

function processQuery(query) {
  if ((query.includes(".") && !query.includes(" ")) || query.startsWith("http")) {
    return query.startsWith("http") ? query : "https://" + query;
  }
  return settings.searchEngine + encodeURIComponent(query);
}

class Tab {
  constructor(url) {
    this.id = Math.random().toString(36).substring(2, 11);
    this.url = url;
    this.title = "Cargando...";
    this.tabEl = document.createElement("div");
    this.tabEl.className = "tab";
    this.tabEl.innerHTML = `<i class="fas fa-globe" style="font-size: 0.7rem; opacity: 0.5;"></i><span class="tab-title">${this.title}</span><span class="tab-close">×</span>`;
    this.tabEl.onclick = () => switchTab(this.id);
    this.tabEl.querySelector(".tab-close").onclick = (e) => { e.stopPropagation(); closeTab(this.id); };
    this.viewEl = document.createElement("div");
    this.viewEl.className = "tab-view";
    this.viewEl.id = `view-${this.id}`;
    this.iframe = document.createElement("iframe");
    this.iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; camera; microphone; midi; geolocation; payment";
    this.iframe.sandbox = "allow-forms allow-modals allow-orientation-lock allow-pointer-lock allow-popups allow-popups-to-escape-sandbox allow-presentation allow-same-origin allow-scripts allow-top-navigation allow-top-navigation-by-user-activation";
    this.viewEl.appendChild(this.iframe);
    tabsBar.insertBefore(this.tabEl, btnNewTab);
    viewContainer.appendChild(this.viewEl);
    this.iframe.onload = () => {
      if (activeTabId === this.id) loader.style.display = "none";
      try { const title = this.iframe.contentDocument.title; if (title) this.updateTitle(title); } catch (e) {}
    };
  }
  updateTitle(title) { this.tabEl.querySelector(".tab-title").textContent = title; }
  updateUrl(url) {
    this.url = url;
    this.iframe.src = __uv$config.prefix + __uv$config.encodeUrl(url);
  }
}

function createTab(url) {
  const tab = new Tab(url);
  tabs.push(tab);
  switchTab(tab.id);
  tab.updateUrl(url);
  tabsBar.classList.add("active");
}

function switchTab(id) {
  activeTabId = id;
  tabs.forEach(tab => {
    const isActive = tab.id === id;
    tab.tabEl.classList.toggle("active", isActive);
    tab.viewEl.classList.toggle("active", isActive);
    if (isActive) activeUrlInput.value = tab.url;
  });
}

function closeTab(id) {
  const index = tabs.findIndex(tab => tab.id === id);
  if (index === -1) return;
  
  const tab = tabs[index];
  if (tab.iframe) tab.iframe.src = 'about:blank';
  if (tab.tabEl) tab.tabEl.remove();
  if (tab.viewEl) tab.viewEl.remove();
  
  tabs.splice(index, 1);
  
  if (tabs.length === 0) {
    if (browserUi) browserUi.classList.remove("active");
    if (tabsBar) tabsBar.classList.remove("active");
    if (hero) hero.classList.remove("hidden");
  } else if (activeTabId === id) {
    switchTab(tabs[tabs.length - 1].id);
  }
}

// UI HANDLERS
if (inputUrl) {
  inputUrl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && inputUrl.value) launchProxy(processQuery(inputUrl.value));
  });
}

if (activeUrlInput) {
  activeUrlInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && activeUrlInput.value) {
      const url = processQuery(activeUrlInput.value);
      const activeTab = tabs.find(t => t.id === activeTabId);
      if (activeTab) activeTab.updateUrl(url);
    }
  });
}

async function launchProxy(url) {
  if (hero) hero.classList.add("hidden");
  if (browserUi) browserUi.classList.add("active");
  if (loader) loader.style.display = "flex";

  try {
    if ("serviceWorker" in navigator) {
      const authRegistration = await navigator.serviceWorker.register("./sw.js", { scope: '/' });
      
      // Critical: Wait for the Service Worker to actually control the page
      if (!navigator.serviceWorker.controller) {
          console.log("Waiting for Service Worker to claim control...");
          await new Promise(resolve => {
              const checkController = () => {
                  if (navigator.serviceWorker.controller) {
                      resolve();
                  } else {
                      navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
                  }
              };
              checkController();
          });
          console.log("Service Worker is now controlling the page.");
      }
      
      // Ensure BareMux is ready
      await navigator.serviceWorker.ready;
    }

    // Initialize BareMux lazily after UI transition
    await initBareMux();
    await setupTransport();
    
    createTab(url);
  } catch (err) {
    console.error("Failed to launch proxy:", err);
    if (loader) loader.style.display = "none";
    alert("Error launching proxy. Check console for details.");
  }
}

document.getElementById("btn-home").onclick = () => location.reload();
document.getElementById("btn-reload").onclick = () => {
  const activeTab = tabs.find(t => t.id === activeTabId);
  if (activeTab) activeTab.iframe.contentWindow.location.reload();
};
document.getElementById("btn-back").onclick = () => {
  const activeTab = tabs.find(t => t.id === activeTabId);
  if (activeTab) activeTab.iframe.contentWindow.history.back();
};

btnNewTab.onclick = () => {
  const q = prompt("Introduce URL o búsqueda:");
  if (q) createTab(processQuery(q));
};

// IP Status
const checkIp = async () => {
  try {
    const res = await fetch('/api/ip');
    const data = await res.json();
    ipStatusBadge.classList.toggle('protected', data.masked);
    ipTextEl.textContent = data.masked ? `IP: ${data.ip}` : `⚠️ IP Visible`;
  } catch (e) {}
};

loadSettings();
checkIp();
setInterval(checkIp, 60000);

// --- REPAIR / CLEANUP LOGIC (Solution 3 from User Request) ---
const fixBtn = document.getElementById('btn-fix-proxy');
if (fixBtn) {
    fixBtn.onclick = async () => {
        if (!confirm('Esto reiniciará toda la configuración del proxy, borrará cookies/cache y recargará la página. ¿Continuar?')) return;
        
        fixBtn.disabled = true;
        fixBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Limpiando...';
        
        try {
            console.log('🧹 Limpiando Proxy...');
            
            // 1. Unregister Service Workers
            if ('serviceWorker' in navigator) {
                const registrations = await navigator.serviceWorker.getRegistrations();
                for (const registration of registrations) {
                    await registration.unregister();
                    console.log('✅ SW Unregistered');
                }
            }
            
            // 2. Clear Caches
            const cacheNames = await caches.keys();
            for (const name of cacheNames) {
                await caches.delete(name);
                console.log('✅ Cache Deleted:', name);
            }
            
            // 3. Clear IndexedDB
            if (window.indexedDB && window.indexedDB.databases) {
                const dbs = await window.indexedDB.databases();
                for (const db of dbs) {
                    window.indexedDB.deleteDatabase(db.name);
                }
            }
            
            alert('Reparación completada. La página se recargará ahora.');
            location.reload();
            
        } catch (e) {
            console.error('Error durante la limpieza:', e);
            alert('Hubo un error al limpiar. Intenta borrar los datos del sitio manualmente (DevTools).');
            fixBtn.disabled = false;
            fixBtn.textContent = 'Reparar Conexión (Reset)';
        }
    };
}
