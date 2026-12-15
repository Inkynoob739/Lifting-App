import { getSavedWorkouts } from "./storage.js";

function getWeekKey(dateValue) {
  const date = new Date(dateValue);
  date.setHours(0, 0, 0, 0);
  const day = date.getDay();
  date.setDate(date.getDate() + (day === 0 ? -6 : 1 - day));
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function getCurrentWeekStreak(workouts) {
  const workoutWeeks = new Set(
    workouts.map(workout => getWeekKey(workout.completedAt || workout.date))
  );
  if (workoutWeeks.size === 0) return 0;

  const today = new Date();
  const monday = new Date(today);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() + (monday.getDay() === 0 ? -6 : 1 - monday.getDay()));

  const currentWeek = getWeekKey(today);
  const previousWeekDate = new Date(monday);
  previousWeekDate.setDate(previousWeekDate.getDate() - 7);
  const previousWeek = getWeekKey(previousWeekDate);

  const latestWeek = workoutWeeks.has(currentWeek)
    ? currentWeek
    : previousWeek;

  if (!workoutWeeks.has(latestWeek)) return 0;

  let streak = 0;
  const cursor = new Date(`${latestWeek}T12:00:00`);
  while (workoutWeeks.has(getWeekKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}

export function renderHome() {
  const workouts = getSavedWorkouts();
  const streak = getCurrentWeekStreak(workouts);
  const count = document.getElementById("streak-count");
  const unit = document.getElementById("streak-unit");
  const message = document.getElementById("streak-message");

  if (count) count.textContent = streak;
  if (unit) unit.textContent = streak === 1 ? "week" : "weeks";
  if (message) {
    message.textContent = streak > 0
      ? "Keep building consistency, one week at a time."
      : "Complete a workout this week to start your streak.";
  }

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
  if (title) title.textContent = name;
  if (detail) detail.textContent = description;
}
