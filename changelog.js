import { supabase, getSession } from "./cloud.js";

const VERSION = "0.2.6"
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
        <p class="eyebrow">WHAT'S NEW <span class="changelog-version">v0.2.6</span></p>
        <h2 id="changelog-title">A cleaner workout finish.</h2>
        <ul>
          <li>Replaced the platform-dependent streak emoji with a custom LIFTIO SVG icon.</li>
          <li>Combined guided workout celebration, elapsed time, and feedback into one completion screen.</li>
          <li>Removed the extra post-save confirmation screen; saving now closes the session with a brief confirmation.</li>
          <li>Improved the iOS set-completion haptic interaction and reset behavior between sets and sessions.</li>
          <li>Manual workout saves now return to the home screen.</li>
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
