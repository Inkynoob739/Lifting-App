import { getSavedWorkouts } from "./storage.js";

function getWeekKey(dateValue) {
  const date = new Date(dateValue);
  date.setHours(0, 0, 0, 0);
  const day = date.getDay();
  date.setDate(date.getDate() + (day === 0 ? -6 : 1 - day));
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

function getCurrentWeekStreak(workouts) {
  const workoutWeeks = new Set(workouts.map(workout => getWeekKey(workout.completedAt || workout.date)));
  if (!workoutWeeks.size) return 0;
  const today = new Date();
  const monday = new Date(today);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() + (monday.getDay() === 0 ? -6 : 1 - monday.getDay()));
  const currentWeek = getWeekKey(today);
  const previousWeekDate = new Date(monday);
  previousWeekDate.setDate(previousWeekDate.getDate() - 7);
  const latestWeek = workoutWeeks.has(currentWeek) ? currentWeek : getWeekKey(previousWeekDate);
  if (!workoutWeeks.has(latestWeek)) return 0;
  let streak = 0;
  const cursor = new Date(`${latestWeek}T12:00:00`);
  while (workoutWeeks.has(getWeekKey(cursor))) { streak++; cursor.setDate(cursor.getDate() - 7); }
  return streak;
}

function localDateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
}

function renderGreeting() {
  const now = new Date();
  const hour = now.getHours();
  const period = hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem("liftioPersonalization") || "{}"); } catch {}
  const name = (settings.displayName || settings.accountName || "").trim();
  const enabled = settings.greetingEnabled !== false;
  const showMessage = settings.messageEnabled !== false;
  const periodEl = document.getElementById("greeting-period");
  const title = document.getElementById("greeting-title");
  const subtitle = document.getElementById("greeting-subtitle");
  if (periodEl) periodEl.textContent = period.toUpperCase();
  if (title) title.textContent = enabled ? (name ? `${period}, ${name}!` : `${period}!`) : "Welcome to LIFTIO.";
  if (subtitle) {
    subtitle.hidden = !showMessage;
    subtitle.textContent = "Ready to make progress?";
  }
}

function renderRecentActivity(workouts) {
  const container = document.getElementById("recent-activity-content");
  if (!container) return;
  const latest = [...workouts].sort((a,b) => new Date(b.completedAt || b.date || 0) - new Date(a.completedAt || a.date || 0))[0];
  container.replaceChildren();
  if (!latest) {
    const empty = document.createElement("p");
    empty.className = "muted-copy";
    empty.textContent = "Your completed workouts will appear here.";
    container.append(empty);
    return;
  }
  const title = document.createElement("strong");
  title.textContent = latest.name || "Workout";
  const meta = document.createElement("p");
  const date = new Date(latest.completedAt || latest.date);
  const exerciseCount = (latest.exercises || []).length;
  meta.textContent = `${date.toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"})} · ${exerciseCount} exercises`;
  container.append(title, meta);
}

export function renderHome() {
  const workouts = getSavedWorkouts();
  renderGreeting();
  const streak = getCurrentWeekStreak(workouts);
  const count = document.getElementById("streak-count");
  const unit = document.getElementById("streak-unit");
  const message = document.getElementById("streak-message");
  if (count) count.textContent = streak;
  if (unit) unit.textContent = streak === 1 ? "week" : "weeks";
  if (message) message.textContent = streak > 0 ? "Keep building consistency, one week at a time." : "Complete a workout this week to start your streak.";

  const schedule = {
    0: ["Rest Day", "A chance to recover and recharge."],
    1: ["Upper A", "Upper-body strength"],
    2: ["Lower A", "Lower-body strength"],
    3: ["Push", "Chest, shoulders and triceps"],
    4: ["Pull", "Back and biceps"],
    5: ["Lower B", "Lower-body strength"],
    6: ["Recovery Day", "Light movement and recovery"]
  };
  const [name, description] = schedule[new Date().getDay()];
  const title = document.getElementById("home-workout-title");
  const detail = document.getElementById("home-workout-description");
  const completion = document.getElementById("home-completion-state");
  const start = document.getElementById("start-workout-button");
  const today = localDateKey();
  const scheduledWorkout = workouts.find(workout => {
    const date = new Date(workout.completedAt || workout.date);
    return localDateKey(date) === today && (workout.name || "").trim().toLowerCase() === name.toLowerCase();
  });
  if (title) title.textContent = name;
  if (detail) detail.textContent = description;
  if (completion) {
    completion.hidden = !scheduledWorkout;
    completion.textContent = scheduledWorkout ? `${name} completed · Great work finishing today's scheduled session.` : "";
  }
  if (start) start.hidden = !!scheduledWorkout;
  renderRecentActivity(workouts);
}
