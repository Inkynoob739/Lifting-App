// Main App File

import { loadWorkout } from "./workout.js";
import { renderHistory } from "./history.js";
import { renderProgress } from "./progress.js";
import { addDataManagement } from "./backup.js";
import { renderHome } from "./home.js";
import { renderCalendar } from "./calendar.js";
import { renderNutrition } from "./nutrition.js";
import { initializeAuth } from "./auth.js";
import { initializeGuidedWorkout } from "./guided-session.js";
import { initializeChangelog } from "./changelog.js";

document.querySelectorAll(".nav-button").forEach(button => {
  button.addEventListener("click", () => {
    if (button.classList.contains("nav-workout")) {
      openGuidedWorkout();
      return;
    }
    showPage(button.dataset.page);
  });
});

const openGuidedWorkout = initializeGuidedWorkout(selectedDay => {
  loadWorkout(Number(selectedDay));
  showPage("workout");
});

document.getElementById("settings-button").addEventListener("click", () => {
  showPage("settings");
});

document.getElementById("home-button").addEventListener("click", () => {
  showPage("home");
});

// A manual update path for iOS Home Screen installations, which can retain
// an older app-shell cache longer than a normal Safari tab.
const refreshAppButton = document.getElementById("check-for-updates-button");
if (refreshAppButton) {
  refreshAppButton.addEventListener("click", async () => {
    if (!navigator.onLine) {
      showRefreshStatus("You're offline. Connect to the internet, then check again.");
      return;
    }
    refreshAppButton.disabled = true;
    refreshAppButton.classList.add("is-refreshing");
    refreshAppButton.textContent = "Checking…";
    showRefreshStatus("Checking for LIFTIO updates…");
    try {
      const registration = "serviceWorker" in navigator
        ? await navigator.serviceWorker.getRegistration("./")
        : null;
      if (registration) {
        await registration.update();
        let waitingWorker = registration.waiting;
        if (!waitingWorker && registration.installing) {
          waitingWorker = await new Promise(resolve => {
            const worker = registration.installing;
            if (!worker) return resolve(null);
            const onStateChange = () => {
              if (worker.state === "installed" || worker.state === "redundant") {
                worker.removeEventListener("statechange", onStateChange);
                resolve(worker.state === "installed" ? worker : null);
              }
            };
            worker.addEventListener("statechange", onStateChange);
            onStateChange();
            window.setTimeout(() => resolve(null), 8000);
          });
        }
        if (waitingWorker) {
          showRefreshStatus("Update found. Installing the latest LIFTIO…");
          waitingWorker.postMessage({ type: "SKIP_WAITING" });
          window.setTimeout(() => reloadFreshApp(), 3500);
          return;
        }
      }
      // Clear only the app-shell caches. Never touch localStorage, IndexedDB,
      // authentication state, or account/workout records.
      if ("caches" in window) {
        const cacheNames = await caches.keys();
        await Promise.all(cacheNames
          .filter(name => name.startsWith("liftio-"))
          .map(name => caches.delete(name)));
      }
      showRefreshStatus("No new release detected. Reloading fresh app files…");
      window.setTimeout(() => reloadFreshApp(), 500);
    } catch (error) {
      console.error("Manual app update failed:", error);
      showRefreshStatus("Couldn't check for updates. Please try again when your connection is stable.");
      refreshAppButton.disabled = false;
      refreshAppButton.classList.remove("is-refreshing");
      refreshAppButton.textContent = "↻ Check for updates";
    }
  });
}

function showRefreshStatus(message) {
  const status = document.getElementById("update-status");
  if (status) status.textContent = message;
}

function reloadFreshApp() {
  const url = new URL(window.location.href);
  url.searchParams.set("liftio-refresh", String(Date.now()));
  window.location.replace(url.toString());
}

function showPage(pageName) {
  document.querySelectorAll(".page").forEach(page => page.classList.remove("active"));
  document.querySelectorAll(".nav-button").forEach(button => button.classList.remove("active"));
  document.getElementById(`${pageName}-section`).classList.add("active");
  const activeButton = document.querySelector(`.nav-button[data-page="${pageName}"]`);
  if (activeButton) activeButton.classList.add("active");
  if (pageName === "home") {
    renderHome();
    updateSavedWorkoutHomeCard();
    maybeShowRecoveryPrompt();
  }
  if (pageName === "history") renderHistory();
  if (pageName === "progress") renderProgress();
  if (pageName === "calendar") renderCalendar();
  if (pageName === "nutrition") renderNutrition();
}

document.addEventListener("workouts-updated", refreshWorkoutViews);
document.addEventListener("cloud-workouts-loaded", refreshWorkoutViews);
document.addEventListener("guided-session-saved", updateSavedWorkoutHomeCard);
document.addEventListener("guided-session-discarded", updateSavedWorkoutHomeCard);
document.addEventListener("guided-session-resumed", updateSavedWorkoutHomeCard);

function refreshWorkoutViews() {
  renderHistory();
  renderProgress();
  renderHome();
  updateSavedWorkoutHomeCard();
}

const splashScreen = document.getElementById("splash-screen");
if (splashScreen) {
  if (document.documentElement.classList.contains("skip-splash")) {
    splashScreen.remove();
  } else {
    splashScreen.addEventListener("animationend", event => {
      if (event.target === splashScreen && event.animationName === "splash-exit") splashScreen.remove();
    });
  }
}

addDataManagement();
initializeConnectionStatus();
loadWorkout();
renderHistory();
renderHome();
updateSavedWorkoutHomeCard();
initializeAuth();
initializeChangelog();
if (openGuidedWorkout.shouldPromptForRecovery()) maybeShowRecoveryPrompt();

if ("serviceWorker" in navigator) {
  let refreshingForUpdate = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshingForUpdate) return;
    refreshingForUpdate = true;
    window.location.reload();
  });

  window.addEventListener("load", async () => {
    try {
      const registration = await navigator.serviceWorker.register("./service-worker.js", {
        updateViaCache: "none"
      });
      // iOS home-screen apps can be slow to discover a changed service worker.
      // Explicitly check on each launch instead of relying only on Safari's interval.
      await registration.update();
    } catch (error) {
      console.error("Service worker registration/update failed:", error);
    }
  });
}
function maybeShowRecoveryPrompt() {
  if (!openGuidedWorkout.shouldPromptForRecovery()) return;
  let dialog = document.getElementById("guided-recovery-dialog");
  if (!dialog) {
    dialog = document.createElement("div");
    dialog.id = "guided-recovery-dialog";
    dialog.className = "recovery-dialog-overlay";
    dialog.innerHTML = `
      <div class="recovery-dialog" role="dialog" aria-modal="true" aria-labelledby="recovery-title">
        <p class="eyebrow">WORKOUT RECOVERY</p>
        <h2 id="recovery-title">Oops! Unfinished workout</h2>
        <p>It looks like you have an unfinished workout. Would you like to pick up where you left off?</p>
        <div class="recovery-actions">
          <button type="button" class="primary-button" data-resume>Resume Workout</button>
          <button type="button" class="secondary-button" data-discard>Discard Workout</button>
        </div>
      </div>`;
    document.body.appendChild(dialog);
    dialog.querySelector("[data-resume]").addEventListener("click",()=>{
      dialog.classList.remove("active");
      openGuidedWorkout.dismissRecoveryPrompt();
      openGuidedWorkout.resumeSavedSession();
    });
    dialog.querySelector("[data-discard]").addEventListener("click",()=>{
      localStorage.removeItem("liftingAppActiveGuidedSession");
      dialog.classList.remove("active");
      openGuidedWorkout.dismissRecoveryPrompt();
    });
  }
  dialog.classList.add("active");
}

function initializeConnectionStatus() {
  const banner = document.getElementById("connection-status");
  if (!banner) return;
  const update = () => {
    if (!navigator.onLine) {
      banner.textContent = "Offline · your changes are saved on this device and will sync when you're back online.";
      banner.dataset.state = "offline";
      banner.hidden = false;
    } else if (banner.dataset.state === "offline") {
      banner.textContent = "Connection restored · syncing your changes…";
      banner.dataset.state = "syncing";
      banner.hidden = false;
      window.setTimeout(() => {
        if (navigator.onLine && banner.dataset.state === "syncing") banner.hidden = true;
      }, 3500);
    } else {
      banner.hidden = true;
    }
  };
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  update();
}

function updateSavedWorkoutHomeCard() {
  const card = document.getElementById("saved-workout-card");
  const workoutButton = document.querySelector(".nav-workout");
  if (!card || !workoutButton) return;
  const saved = openGuidedWorkout.getSavedSessionSummary();
  card.hidden = !saved;
  workoutButton.disabled = !!saved;
  workoutButton.classList.toggle("workout-disabled", !!saved);
  workoutButton.setAttribute("aria-disabled", String(!!saved));
  if (!saved) return;
  const elapsed = Math.max(0, Math.floor(saved.elapsedSeconds));
  const clock = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  card.innerHTML = `
    <div class="saved-workout-copy">
      <p class="eyebrow">WORKOUT PAUSED</p>
      <h3>Pick up where you left off</h3>
      <p>${saved.name} · ${saved.completedSets} of ${saved.totalSets} sets completed</p>
      <span class="saved-workout-time">Elapsed time · ${clock}</span>
    </div>
    <div class="saved-workout-actions">
      <button type="button" class="primary-button" data-resume-saved>Resume Workout</button>
      <button type="button" class="secondary-button" data-discard-saved>Discard</button>
    </div>`;
  card.querySelector("[data-resume-saved]").addEventListener("click", () => {
    openGuidedWorkout.dismissRecoveryPrompt();
    openGuidedWorkout.resumeSavedSession();
  });
  card.querySelector("[data-discard-saved]").addEventListener("click", () => {
    openGuidedWorkout.discardSavedSession();
    updateSavedWorkoutHomeCard();
  });
}
