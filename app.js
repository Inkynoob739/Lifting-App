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
import { initializePersonalization } from "./personalization.js";
import { initializeOnboarding } from "./onboarding.js";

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

// Keep the app's code version aligned with index.html and the active service worker.
const APP_VERSION = "0.3.0";

// Manual update check. The active worker must confirm its version before we report success.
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
      if (!("serviceWorker" in navigator)) {
        showRefreshStatus("Service-worker updates aren't supported in this browser.");
        return;
      }

      const registration = await navigator.serviceWorker.getRegistration("./");
      if (!registration) {
        showRefreshStatus("LIFTIO's update service isn't registered yet. Close and reopen the app while online, then try again.");
        return;
      }

      const previousController = navigator.serviceWorker.controller;
      await registration.update();

      let worker = registration.installing || registration.waiting;
      if (worker) {
        showRefreshStatus("Update found. Installing the latest LIFTIO…");

        if (registration.waiting === worker) {
          worker.postMessage({ type: "SKIP_WAITING" });
        }

        await waitForWorkerActivation(worker);
      }

      const activeWorker = registration.active || navigator.serviceWorker.controller;
      const activeVersion = activeWorker ? await readWorkerVersion(activeWorker) : null;

      if (activeWorker && previousController && activeWorker !== previousController) {
        await waitForController(activeWorker, 8000);
        if (navigator.serviceWorker.controller === activeWorker) {
          showRefreshStatus("Update installed. Reloading LIFTIO…");
          window.location.reload();
          return;
        }
      }

      if (activeVersion === APP_VERSION) {
        showRefreshStatus(`LIFTIO is up to date (v${APP_VERSION}).`);
      } else if (activeVersion) {
        showRefreshStatus(`The active app worker reports v${activeVersion}, but this page expects v${APP_VERSION}. Close LIFTIO completely and reopen it while online.`);
      } else {
        showRefreshStatus("The update check finished, but iOS didn't confirm the active app version. Close LIFTIO completely and reopen it while online.");
      }
    } catch (error) {
      console.error("Manual app update failed:", error);
      showRefreshStatus("Couldn't verify or install the update. Please try again when your connection is stable.");
    } finally {
      refreshAppButton.disabled = false;
      refreshAppButton.classList.remove("is-refreshing");
      refreshAppButton.textContent = "↻ Check for updates";
    }
  });
}

function readWorkerVersion(worker) {
  return new Promise(resolve => {
    if (!worker || typeof MessageChannel === "undefined") {
      resolve(null);
      return;
    }

    const channel = new MessageChannel();
    const timeout = window.setTimeout(() => {
      channel.port1.close();
      resolve(null);
    }, 2500);

    channel.port1.onmessage = event => {
      window.clearTimeout(timeout);
      channel.port1.close();
      resolve(event.data?.version || null);
    };

    try {
      worker.postMessage({ type: "GET_VERSION" }, [channel.port2]);
    } catch (error) {
      window.clearTimeout(timeout);
      channel.port1.close();
      resolve(null);
    }
  });
}

function waitForWorkerActivation(worker) {
  return new Promise((resolve, reject) => {
    if (worker.state === "activated") {
      resolve();
      return;
    }
    if (worker.state === "redundant") {
      reject(new Error("The update worker became redundant"));
      return;
    }

    const timeout = window.setTimeout(() => {
      worker.removeEventListener("statechange", onStateChange);
      reject(new Error("Update installation timed out"));
    }, 30000);

    const onStateChange = () => {
      if (worker.state === "activated") {
        window.clearTimeout(timeout);
        worker.removeEventListener("statechange", onStateChange);
        resolve();
      } else if (worker.state === "redundant") {
        window.clearTimeout(timeout);
        worker.removeEventListener("statechange", onStateChange);
        reject(new Error("The update could not be installed"));
      }
    };

    worker.addEventListener("statechange", onStateChange);
    onStateChange();
  });
}

function waitForController(worker, timeoutMs) {
  if (navigator.serviceWorker.controller === worker) return Promise.resolve();

  return new Promise(resolve => {
    const timeout = window.setTimeout(() => {
      navigator.serviceWorker.removeEventListener("controllerchange", onChange);
      resolve();
    }, timeoutMs);

    const onChange = () => {
      if (navigator.serviceWorker.controller === worker) {
        window.clearTimeout(timeout);
        navigator.serviceWorker.removeEventListener("controllerchange", onChange);
        resolve();
      }
    };

    navigator.serviceWorker.addEventListener("controllerchange", onChange);
  });
}
document.getElementById("start-workout-button")?.addEventListener("click", () => openGuidedWorkout());
document.getElementById("recent-activity-link")?.addEventListener("click", () => showPage("history"));
document.addEventListener("liftio-open-account", () => {
  showPage("settings");
  document.getElementById("settings-account")?.scrollIntoView({ behavior: "smooth", block: "start" });
});

const recommendationSetting = document.getElementById("recommendations-setting");
if (recommendationSetting) {
  recommendationSetting.checked = localStorage.getItem("liftioRecommendExercises") !== "false";
  recommendationSetting.addEventListener("change", () => localStorage.setItem("liftioRecommendExercises", String(recommendationSetting.checked)));
}

function getAppVersion() {
  return document.querySelector(".app-version")?.textContent || "current release";
}

function showRefreshStatus(message) {
  const status = document.getElementById("update-status");
  if (status) status.textContent = message;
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

document.addEventListener("refresh-dashboard", renderHome);
document.addEventListener("personalization-updated", renderHome);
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
window.setInterval(renderHome, 60000);
updateSavedWorkoutHomeCard();
initializeAuth();
initializePersonalization();
initializeOnboarding();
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
    showSavedWorkoutDiscardConfirmation(() => {
      openGuidedWorkout.discardSavedSession();
      updateSavedWorkoutHomeCard();
      showSavedWorkoutDiscardToast();
    });
  });
}


function showSavedWorkoutDiscardToast() {
  let toast = document.getElementById("saved-workout-discard-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "saved-workout-discard-toast";
    toast.className = "app-toast app-toast-warning";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }
  toast.textContent = "Saved workout discarded.";
  toast.classList.remove("show");
  void toast.offsetWidth;
  toast.classList.add("show");
  clearTimeout(toast.timeout);
  toast.timeout = window.setTimeout(() => toast.classList.remove("show"), 3000);
}


function showSavedWorkoutDiscardConfirmation(onConfirm) {
  let dialog = document.getElementById("saved-workout-discard-confirmation");
  if (!dialog) {
    dialog = document.createElement("div");
    dialog.id = "saved-workout-discard-confirmation";
    dialog.className = "saved-workout-confirm-overlay";
    dialog.innerHTML = `
      <section class="saved-workout-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="saved-workout-confirm-title" aria-describedby="saved-workout-confirm-message">
        <p class="eyebrow">CONFIRM ACTION</p>
        <h2 id="saved-workout-confirm-title">Discard saved workout?</h2>
        <p id="saved-workout-confirm-message">Are you sure you want to discard this workout? Your saved progress will be permanently deleted.</p>
        <div class="saved-workout-confirm-actions">
          <button type="button" class="secondary-button" data-cancel-discard>Cancel</button>
          <button type="button" class="confirm-delete" data-confirm-discard>Discard Workout</button>
        </div>
      </section>`;
    document.body.appendChild(dialog);
    const close = () => dialog.classList.remove("active");
    dialog.querySelector("[data-cancel-discard]").addEventListener("click", close);
    dialog.addEventListener("click", event => {
      if (event.target === dialog) close();
    });
    dialog.addEventListener("keydown", event => {
      if (event.key === "Escape") close();
    });
    dialog.querySelector("[data-confirm-discard]").addEventListener("click", () => {
      close();
      if (typeof dialog._onConfirm === "function") dialog._onConfirm();
    });
  }
  dialog._onConfirm = onConfirm;
  dialog.classList.add("active");
  dialog.querySelector("[data-cancel-discard]").focus();
}
