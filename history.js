
import { getSavedWorkouts, saveWorkouts } from "./storage.js";
import { getPersonalRecordData } from "./records.js";

let pendingDeleteIndex = null;

function showToast(message) {
  let toast = document.getElementById("app-toast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "app-toast";
    toast.className = "app-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.classList.remove("show");
  void toast.offsetWidth;
  toast.classList.add("show");

  clearTimeout(toast.timeout);

  toast.timeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

export function openDeleteWorkoutDialog(index, workoutName) {
  let dialog = document.getElementById("delete-workout-dialog");

  if (!dialog) {
    dialog = document.createElement("div");
    dialog.id = "delete-workout-dialog";
    dialog.className = "delete-dialog-overlay";

    dialog.innerHTML = `
      <div class="delete-dialog" role="dialog"
           aria-modal="true" aria-labelledby="delete-dialog-title">
        <h3 id="delete-dialog-title">Delete Workout?</h3>
        <p class="delete-dialog-message"></p>

        <div class="delete-dialog-actions">
          <button class="cancel-delete">Cancel</button>
          <button class="confirm-delete">Delete Workout</button>
        </div>
      </div>
    `;

    document.body.appendChild(dialog);

    dialog.querySelector(".cancel-delete")
      .addEventListener("click", closeDeleteWorkoutDialog);

    dialog.querySelector(".confirm-delete")
      .addEventListener("click", deletePendingWorkout);

    dialog.addEventListener("click", event => {
      if (event.target === dialog) {
        closeDeleteWorkoutDialog();
      }
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        closeDeleteWorkoutDialog();
      }
    });
  }

  pendingDeleteIndex = index;

  dialog.querySelector(".delete-dialog-message").textContent =
    `Are you sure you want to delete "${workoutName}"? This action cannot be undone.`;

  dialog.classList.add("active");
  dialog.querySelector(".cancel-delete").focus();
}

function closeDeleteWorkoutDialog() {
  const dialog = document.getElementById("delete-workout-dialog");

  if (dialog) {
    dialog.classList.remove("active");
  }

  pendingDeleteIndex = null;
}

function deletePendingWorkout() {
  if (pendingDeleteIndex === null) return;

  const workouts = getSavedWorkouts();

  if (pendingDeleteIndex < 0 || pendingDeleteIndex >= workouts.length) {
    closeDeleteWorkoutDialog();
    return;
  }

  workouts.splice(pendingDeleteIndex, 1);

  saveWorkouts(workouts);

  closeDeleteWorkoutDialog();
  document.dispatchEvent(new Event("workouts-updated"));
  showToast("Workout deleted");
}

export function renderHistory() {
  const container = document.getElementById("history-list");
  const allWorkouts = getSavedWorkouts();
  const workouts = allWorkouts.slice().reverse();
  const { workoutPRs } = getPersonalRecordData(allWorkouts);

  container.innerHTML = "";

  if (workouts.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        Your completed workouts will appear here.
      </div>
    `;
    return;
  }

  workouts.forEach((workout, displayIndex) => {
    const workoutIndex = allWorkouts.length - 1 - displayIndex;
    const date = new Date(workout.completedAt || workout.date);
    const exerciseCount = workout.exercises.length;

    const setCount = workout.exercises.reduce(
      (total, exercise) => total + exercise.sets.length, 0
    );

    const card = document.createElement("div");
    card.className = "history-card";

    const title = document.createElement("h3");
    title.textContent = workout.name;

    const details = document.createElement("p");
    details.textContent =
      `${date.toLocaleDateString()} · ${exerciseCount} exercises · ${setCount} sets`;

    const header = document.createElement("div");
    header.className = "history-card-header";

    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-workout-button";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute(
      "aria-label",
      `Delete ${workout.name} workout`
    );

    deleteButton.addEventListener("click", () => {
      openDeleteWorkoutDialog(workoutIndex, workout.name);
    });

    const personalRecords = workoutPRs.get(workout.id) || [];

if (personalRecords.length > 0) {
  const badge = document.createElement("span");
  badge.className = "pr-badge";
  badge.textContent = "NEW PR";
  header.append(title, badge);
} else {
  header.appendChild(title);
}

header.appendChild(deleteButton);
card.append(header, details);

// Display the records achieved in this workout
if (personalRecords.length > 0) {
  const prDetails = document.createElement("div");
  prDetails.className = "pr-details";

  personalRecords.forEach(record => {
    const line = document.createElement("p");

    if (record.type === "weight") {
      line.textContent =
        `${record.exercise}: New heaviest weight — ${record.value} lb`;
    } else {
      line.textContent =
        `${record.exercise}: New rep record — ${record.value} reps at ${record.weight} lb`;
    }

    prDetails.appendChild(line);
  });

  card.appendChild(prDetails);
}

    if (workout.difficulty != null) {
      const difficulty = document.createElement("p");
      difficulty.className = "history-feedback";
      difficulty.textContent = `Difficulty: ${workout.difficulty}/10`;
      card.appendChild(difficulty);
    }

    if (workout.notes) {
      const notes = document.createElement("p");
      notes.className = "history-notes";
      notes.textContent = `Notes: ${workout.notes}`;
      card.appendChild(notes);
    }

    workout.exercises.forEach(exercise => {
      const detail = document.createElement("p");
      detail.textContent =
        `${exercise.name}: ` +
        exercise.sets.map(set => `${set.weight} lb × ${set.reps}`).join(", ");

      card.appendChild(detail);
    });

    container.appendChild(card);
  });
}
