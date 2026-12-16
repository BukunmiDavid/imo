(() => {
  "use strict";

  const APK_URL =
    "https://github.com/BukunmiDavid/imo/releases/download/v0.1.0/imo-0.1.0.apk";
  const FORM_VIEW_URL =
    "https://docs.google.com/forms/d/e/1FAIpQLSeSQvl0Zt5Fhjkl29YaPDmn8lr2C-aD8f2_2TRMFL0Spzj50g/viewform";
  const FORM_EMBED_URL = `${FORM_VIEW_URL}?embedded=true`;
  const RELEASES_API =
    "https://api.github.com/repos/BukunmiDavid/imo/releases?per_page=100";
  const SHIELDS_URL =
    "https://img.shields.io/github/downloads/BukunmiDavid/imo/total.json";

  const UNLOCK_KEY = "imo_download_unlocked";
  const COUNT_KEY = "imo_download_count";
  const COUNT_TTL_MS = 5 * 60 * 1000;
  // GitHub can take a little while to add a finished download to its count.
  const COUNT_REFRESH_DELAYS_MS = [45 * 1000, 150 * 1000, 330 * 1000];
  const TOAST_MS = 12000;

  const storage = {
    get(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Storage can be blocked (private mode, site settings). The gate still
        // works for this page view; it just cannot remember the visitor.
      }
    },
  };

  const dialog = document.getElementById("download-dialog");
  const formFrame = document.getElementById("download-form");
  const completeButton = document.getElementById("complete-download");
  const countEl = document.getElementById("download-count");
  const toast = document.getElementById("download-toast");

  let toastTimer = 0;
  let refreshTimers = [];
  let countRequest = null;

  function isUnlocked() {
    return storage.get(UNLOCK_KEY) === "1";
  }

  function setModalOpen(open) {
    document.documentElement.classList.toggle("modal-open", open);
    document.body.classList.toggle("modal-open", open);
  }

  function openDialog() {
    if (!dialog) return;
    if (formFrame && !formFrame.getAttribute("src")) {
      formFrame.setAttribute("src", formFrame.dataset.src || FORM_EMBED_URL);
    }
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    setModalOpen(true);
  }

  function closeDialog() {
    if (!dialog) return;
    if (typeof dialog.close === "function" && dialog.open) {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
    // The native "close" event fires asynchronously; unlock scroll right away.
    setModalOpen(false);
  }

  function showToast() {
    if (!toast) return;
    window.clearTimeout(toastTimer);
    toast.hidden = false;
    toastTimer = window.setTimeout(() => {
      toast.hidden = true;
    }, TOAST_MS);
  }

  function startDownload() {
    const link = document.createElement("a");
    link.href = APK_URL;
    link.rel = "noopener";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast();
  }

  /* ---------- Live total downloads (GitHub Releases + Shields fallback) ---------- */

  function parseCount(value) {
    if (
      value === null ||
      value === undefined ||
      value === "" ||
      typeof value === "boolean"
    ) {
      return null;
    }
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? Math.floor(number) : null;
  }

  function renderCount(value) {
    if (countEl && value !== null) {
      countEl.textContent = value.toLocaleString("en-US");
    }
  }

  function readCountCache() {
    const raw = storage.get(COUNT_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      const value = parseCount(parsed && parsed.value);
      const savedAt = Number(parsed && parsed.savedAt);
      if (value === null || !Number.isFinite(savedAt)) return null;
      return { value, savedAt };
    } catch {
      return null;
    }
  }

  function writeCountCache(value) {
    storage.set(COUNT_KEY, JSON.stringify({ value, savedAt: Date.now() }));
  }

  async function fetchFromGitHub() {
    const response = await fetch(RELEASES_API, {
      headers: { Accept: "application/vnd.github+json" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`GitHub API responded ${response.status}`);
    const releases = await response.json();
    if (!Array.isArray(releases)) throw new Error("Unexpected GitHub response");

    let total = 0;
    for (const release of releases) {
      if (!release || !Array.isArray(release.assets)) continue;
      for (const asset of release.assets) {
        const count = parseCount(asset && asset.download_count);
        if (count !== null) total += count;
      }
    }
    return total;
  }

  async function fetchFromShields() {
    const response = await fetch(SHIELDS_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`Shields responded ${response.status}`);
    const data = await response.json();
    return parseCount(data && (data.value ?? data.message));
  }

  async function refreshCount({ force = false } = {}) {
    const cached = readCountCache();
    if (cached) renderCount(cached.value);
    if (!countEl) return null;
    if (!force && cached && Date.now() - cached.savedAt < COUNT_TTL_MS) {
      return cached.value;
    }
    if (countRequest) return countRequest;

    countRequest = (async () => {
      let value = null;
      try {
        value = await fetchFromGitHub();
      } catch {
        try {
          value = await fetchFromShields();
        } catch {
          value = null;
        }
      }
      if (value !== null) {
        renderCount(value);
        writeCountCache(value);
      }
      return value;
    })();

    try {
      return await countRequest;
    } finally {
      countRequest = null;
    }
  }

  function scheduleCountRefresh() {
    refreshTimers.forEach((id) => window.clearTimeout(id));
    refreshTimers = COUNT_REFRESH_DELAYS_MS.map((delay) =>
      window.setTimeout(() => {
        refreshCount({ force: true });
      }, delay)
    );
  }

  /* ---------- Wiring ---------- */

  if (dialog) {
    dialog.addEventListener("close", () => setModalOpen(false));
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) closeDialog();
    });
    dialog.querySelectorAll("[data-close-dialog]").forEach((button) => {
      button.addEventListener("click", closeDialog);
    });
  }

  if (completeButton) {
    completeButton.addEventListener("click", () => {
      storage.set(UNLOCK_KEY, "1");
      closeDialog();
      startDownload();
      scheduleCountRefresh();
    });
  }

  // All Download buttons on the page share the gate. Modified clicks
  // (new tab, save link, etc.) are left to the browser.
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented) return;
    if (typeof event.button === "number" && event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const target = event.target;
    if (!(target instanceof Element)) return;
    const link = target.closest("a[data-download]");
    if (!link) return;

    event.preventDefault();
    if (isUnlocked()) {
      startDownload();
      scheduleCountRefresh();
    } else {
      openDialog();
    }
  });

  if (toast) {
    const fallbackLink = toast.querySelector("a");
    if (fallbackLink) {
      fallbackLink.addEventListener("click", scheduleCountRefresh);
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshCount();
  });

  refreshCount();
})();
