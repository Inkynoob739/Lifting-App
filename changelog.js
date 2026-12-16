import { supabase, getSession } from "./cloud.js";

const VERSION = "0.2.7.3"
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
        <p class="eyebrow">WHAT'S NEW <span class="changelog-version">v0.2.7.3</span></p>
        <h2 id="changelog-title">A smoother workout experience.</h2>
        <ul>
          <li>History is now sorted by the workout date, including manually entered sessions.</li>
          <li>Reorganized Settings into General, Data, and Updates.</li>
          <li>Made guided-workout break timers optional and configurable.</li>
          <li>Improved set progression so completing a set keeps the active exercise in focus.</li>
          <li>Added cardio removal and the ability to add cardio while editing workout history.</li>
          <li>Added a confirmation dialog before discarding a saved workout from the homepage, preventing accidental deletion.</li>
          <li>Improved contrast and styling for the in-workout discard confirmation button.</li>
          <li>Improved workout exit confirmation, countdown isolation, and timer resets.</li>
          <li>Refined the History editor for iPhone screens and made break-timer controls easier to access.</li>
          <li>Added previous-session weight and rep suggestions, with a setting to turn recommendations off.</li>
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
