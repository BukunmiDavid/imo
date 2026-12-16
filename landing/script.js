(() => {
  "use strict";

  const APK_URL =
    "https://github.com/BukunmiDavid/imo/releases/download/v0.1.0/imo-0.1.0.apk";
  // Answers are posted straight to the linked Google Form (IMO Data Sheet), so
  // they land in the same linked Google Sheet. If a question is recreated in
  // Google Forms, its entry ID changes; update the matching ID below.
  const FORM_RESPONSE_URL =
    "https://docs.google.com/forms/d/e/1FAIpQLSeSQvl0Zt5Fhjkl29YaPDmn8lr2C-aD8f2_2TRMFL0Spzj50g/formResponse";
  const FORM_ENTRIES = {
    name: "entry.1567173024",
    email: "entry.1718194541",
    whatsapp: "entry.1054021376",
    state: "entry.782833523",
    school: "entry.1901050261",
  };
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
  const form = document.getElementById("download-form");
  const countEl = document.getElementById("download-count");
  const toast = document.getElementById("download-toast");

  const fields = {
    name: {
      input: document.getElementById("dl-name"),
      error: document.getElementById("dl-name-error"),
      validate: (value) => value.trim().length >= 2,
    },
    email: {
      input: document.getElementById("dl-email"),
      error: document.getElementById("dl-email-error"),
      validate: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()),
    },
    whatsapp: {
      input: document.getElementById("dl-whatsapp"),
      error: document.getElementById("dl-whatsapp-error"),
      validate: (value) => {
        // Optional, like the Google Form: blank is fine, but a number that is
        // typed in must look like a phone number.
        if (!value.trim()) return true;
        const digits = value.replace(/\D/g, "");
        return digits.length >= 10 && digits.length <= 15;
      },
    },
    state: {
      input: document.getElementById("dl-state"),
      error: document.getElementById("dl-state-error"),
      validate: (value) => value.trim().length >= 2,
    },
    school: { input: document.getElementById("dl-school") },
  };

  let toastTimer = 0;
  let refreshTimers = [];
  let countRequest = null;
  let postFrame = null;

  function isUnlocked() {
    return storage.get(UNLOCK_KEY) === "1";
  }

  function setModalOpen(open) {
    document.documentElement.classList.toggle("modal-open", open);
    document.body.classList.toggle("modal-open", open);
  }

  function openDialog() {
    if (!dialog) return;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    for (const field of Object.values(fields)) {
      if (field.validate) setFieldError(field, false);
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

  /* ---------- Download form (posts answers to the embedded Google Form) ---------- */

  function setFieldError(field, invalid) {
    if (!field || !field.input || !field.error) return;
    if (invalid) {
      field.input.setAttribute("aria-invalid", "true");
    } else {
      field.input.removeAttribute("aria-invalid");
    }
    field.error.hidden = !invalid;
  }

  function validateForm() {
    let firstInvalid = null;
    for (const field of Object.values(fields)) {
      if (!field.input || !field.validate) continue;
      const valid = field.validate(field.input.value);
      setFieldError(field, !valid);
      if (!valid && !firstInvalid) firstInvalid = field.input;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  // Google Forms has no CORS-enabled submit endpoint, so the answers are posted
  // through a hidden form targeting a hidden iframe. That records the response
  // in the linked Sheet without leaving the page.
  function submitToGoogleForm() {
    if (!postFrame) {
      postFrame = document.createElement("iframe");
      postFrame.name = "imo-form-target";
      postFrame.title = "ìmọ̀ form submission";
      postFrame.tabIndex = -1;
      postFrame.setAttribute("aria-hidden", "true");
      postFrame.style.cssText =
        "position:absolute;width:0;height:0;border:0;visibility:hidden;";
      document.body.appendChild(postFrame);
    }

    const post = document.createElement("form");
    post.action = FORM_RESPONSE_URL;
    post.method = "POST";
    post.target = "imo-form-target";
    post.style.display = "none";

    const values = [];
    for (const [key, entryId] of Object.entries(FORM_ENTRIES)) {
      const field = fields[key];
      const value = field && field.input ? field.input.value.trim() : "";
      if (value) values.push([entryId, value]);
    }
    // Extra fields Google Forms uses to accept a direct submission.
    values.push(
      ["fvv", "1"],
      ["pageHistory", "0"]
    );

    for (const [name, value] of values) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      post.appendChild(input);
    }

    document.body.appendChild(post);
    post.submit();
    window.setTimeout(() => post.remove(), 1000);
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

  if (form) {
    for (const field of Object.values(fields)) {
      if (!field.input || !field.validate) continue;
      field.input.addEventListener("input", () => {
        if (
          field.input.getAttribute("aria-invalid") === "true" &&
          field.validate(field.input.value)
        ) {
          setFieldError(field, false);
        }
      });
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!validateForm()) return;
      submitToGoogleForm();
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
