
import { getSavedWorkouts } from "./storage.js";

export function renderProgress() {
  const container = document.getElementById("progress-content");
  const workouts = getSavedWorkouts();

  container.innerHTML = "";

  const bestLifts = {};

  workouts.forEach(workout => {
    workout.exercises.forEach(exercise => {
      exercise.sets.forEach(set => {
        if (
          bestLifts[exercise.name] === undefined ||
          set.weight > bestLifts[exercise.name]
        ) {
          bestLifts[exercise.name] = set.weight;
        }
      });
    });
  });

  if (Object.keys(bestLifts).length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        Complete a workout to start tracking your progress.
      </div>
    `;
    return;
  }

  Object.entries(bestLifts).forEach(([name, weight]) => {
    const card = document.createElement("div");
    card.className = "progress-card";

    const title = document.createElement("h3");
    title.textContent = name;

    const result = document.createElement("p");
    result.textContent = `Highest recorded weight: ${weight} lb`;

    card.append(title, result);
    container.appendChild(card);
  });
}
