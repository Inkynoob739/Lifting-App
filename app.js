// Main App File

import { loadWorkout } from "./workout.js";
import { renderHistory } from "./history.js";
import { renderProgress } from "./progress.js";
import { addDataManagement } from "./backup.js";
import { renderHome } from "./home.js";
import { renderCalendar } from "./calendar.js";
import { renderNutrition } from "./nutrition.js";

// Navigation
document.querySelectorAll(".nav-button").forEach(button => {
  button.addEventListener("click", () => {
    showPage(button.dataset.page);
  });
});

document.getElementById("settings-button").addEventListener("click", () => {
  showPage("settings");
});

function showPage(pageName) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  document.querySelectorAll(".nav-button").forEach(button => {
    button.classList.remove("active");
  });

  document.getElementById(`${pageName}-section`).classList.add("active");

  const activeButton = document.querySelector(
    `.nav-button[data-page="${pageName}"]`
  );

  if (activeButton) activeButton.classList.add("active");

  if (pageName === "home") renderHome();
  if (pageName === "history") renderHistory();
  if (pageName === "progress") renderProgress();
  if (pageName === "calendar") renderCalendar();
  if (pageName === "nutrition") renderNutrition();
}

// Refresh data-dependent pages whenever workout data changes
document.addEventListener("workouts-updated", () => {
  renderHistory();
  renderProgress();
  renderHome();
});

// Initialize the app
const splashScreen = document.getElementById("splash-screen");

if (splashScreen) {
  if (document.documentElement.classList.contains("skip-splash")) {
    splashScreen.remove();
  } else {
    splashScreen.addEventListener("animationend", event => {
      if (event.target === splashScreen && event.animationName === "splash-exit") {
        splashScreen.remove();
      }
    });
  }
}

addDataManagement();
loadWorkout();
renderHistory();
renderHome();

// Register the service worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .catch(error => {
        console.error("Service worker registration failed:", error);
      });
  });
}
