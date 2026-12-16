import { supabase, getSession } from "./cloud.js";

const VERSION = "0.2.8";
const STORAGE_PREFIX = "liftioChangelogDismissed:";

function wasDismissed(user) {
  const accountKey = user?.id || "guest";
  try {
    const local = JSON.parse(localStorage.getItem(STORAGE_PREFIX + accountKey) || "{}");
    if (local[VERSION]) return true;
  } catch {}
  return !!user?.user_metadata?.liftio_changelog_dismissed?.[VERSION];
}

function showChangelog(user) {
  if (wasDismissed(user)) return;
  let overlay = document.getElementById("changelog-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "changelog-overlay";
    overlay.className = "changelog-overlay";
    overlay.innerHTML = `
      <section class="changelog-dialog" role="dialog" aria-modal="true" aria-labelledby="changelog-title">
        <p class="eyebrow">WHAT'S NEW <span class="changelog-version">v0.2.8</span></p>
        <h2 id="changelog-title">More reliable app updates.</h2>
        <ul>
          <li>Changed app resource loading to prefer the latest online files while retaining offline cached fallbacks.</li>
          <li>Improved service-worker activation and removed outdated LIFTIO caches after an update.</li>
          <li>Added an explicit version check so the update screen no longer reports success without confirmation from the active worker.</li>
          <li>Improved update status messages when iOS cannot verify or activate the newest release.</li>
        </ul>
        <button type="button" class="primary-button" data-dismiss-changelog>Got it</button>
      </section>`;
    document.body.appendChild(overlay);
    overlay.querySelector("[data-dismiss-changelog]").addEventListener("click", async () => {
      const activeUser = overlay._activeUser || null;
      const accountKey = activeUser?.id || "guest";
      let local = {};
      try { local = JSON.parse(localStorage.getItem(STORAGE_PREFIX + accountKey) || "{}"); } catch {}
      local[VERSION] = new Date().toISOString();
      try { localStorage.setItem(STORAGE_PREFIX + accountKey, JSON.stringify(local)); } catch {}
      overlay.classList.remove("active");
      if (activeUser) {
        const existing = activeUser.user_metadata?.liftio_changelog_dismissed || {};
        const updated = { ...existing, [VERSION]: local[VERSION] };
        const { error } = await supabase.auth.updateUser({ data: { liftio_changelog_dismissed: updated } });
        if (error) console.warn("Changelog dismissal saved locally; cloud account update failed:", error);
      }
    });
  }
  overlay._activeUser = user || null;
  overlay.classList.add("active");
}

export async function initializeChangelog() {
  try {
    const session = await getSession();
    showChangelog(session?.user || null);
  } catch (error) {
    console.warn("Could not load account changelog state:", error);
    showChangelog(null);
  }
  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_IN" && session?.user) setTimeout(() => showChangelog(session.user), 0);
  });
}
