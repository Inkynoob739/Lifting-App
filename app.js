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

document.querySelectorAll(".nav-button").forEach(button => {
  button.addEventListener("click", () => {
    if (button.classList.contains("nav-workout")) {
      openGuidedWorkout();
      return;
    }
    showPage(button.dataset.page);
  });
});

const openGuidedWorkout = initializeGuidedWorkout(() => showPage("workout", true));

document.getElementById("settings-button").addEventListener("click", () => {
  showPage("settings");
});

document.getElementById("home-button").addEventListener("click", () => {
  showPage("home");
});

function showPage(pageName, openManualEntry = false) {
  document.querySelectorAll(".page").forEach(page => page.classList.remove("active"));
  document.querySelectorAll(".nav-button").forEach(button => button.classList.remove("active"));
  document.getElementById(`${pageName}-section`).classList.add("active");
  const activeButton = document.querySelector(`.nav-button[data-page="${pageName}"]`);
  if (activeButton) activeButton.classList.add("active");
  if (pageName === "home") renderHome();
  if (pageName === "history") renderHistory();
  if (pageName === "progress") renderProgress();
  if (pageName === "calendar") renderCalendar();
  if (pageName === "nutrition") renderNutrition();
  if (pageName === "workout" && openManualEntry) {
    const manualToggle = document.querySelector("[data-manual-toggle]");
    if (manualToggle) {
      const manualForm = document.querySelector("[data-manual-form]");
      if (manualForm?.hidden) manualToggle.click();
      document.querySelector(".manual-entry-card")?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }
}

document.addEventListener("workouts-updated", refreshWorkoutViews);
document.addEventListener("cloud-workouts-loaded", refreshWorkoutViews);

function refreshWorkoutViews() {
  renderHistory();
  renderProgress();
  renderHome();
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
loadWorkout();
renderHistory();
renderHome();
initializeAuth();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(error => {
      console.error("Service worker registration failed:", error);
    });
  });
}