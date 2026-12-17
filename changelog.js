import { supabase, getSession } from "./cloud.js";

const VERSION = "0.3.0";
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
        <p class="eyebrow">WHAT'S NEW <span class="changelog-version">v0.3.0</span></p>
        <h2 id="changelog-title">A more personal, streamlined LIFTIO experience.</h2>
        <ul>
          <li>Introduced a redesigned Dashboard with time-based greetings, recent activity, and scheduled-workout completion feedback.</li>
          <li>Kept the v0.2.8 update-system changes in place; this build primarily advances the app and worker version to v0.3.0.</li>
          <li>Use Settings → Check for updates to verify that the active worker reports v0.3.0 after installation.</li>
          <li>Existing workout history, guest data, and cloud-sync records are preserved.</li>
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
