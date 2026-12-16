
import { getSavedWorkouts, saveWorkouts } from "./storage.js";
import { getPersonalRecordData } from "./records.js";

let pendingDeleteIndex = null;
let pendingEditWorkoutId = null;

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


function formatDateForInput(dateString) {
  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

// Change the calendar date while preserving the original time.
function updateWorkoutDate(originalDate, selectedDate) {
  const original = new Date(originalDate);

  const [year, month, day] = selectedDate.split("-").map(Number);

  const updated = new Date(
    year,
    month - 1,
    day,
    original.getHours(),
    original.getMinutes(),
    original.getSeconds(),
    original.getMilliseconds()
  );

  return updated.toISOString();
}

function createEditorInput(type, value, placeholder = "") {
  const input = document.createElement("input");
  input.type = type;
  input.value = value ?? "";
  input.placeholder = placeholder;

  if (type === "number") {
    input.min = "0";
    input.step = "any";
  }

  return input;
}

function createSetEditor(set = {}, originalIndex = null) {
  const row = document.createElement("div");
  row.className = "edit-set-row";

  if (originalIndex !== null) {
    row.dataset.originalIndex = originalIndex;
  }

  const weight = createEditorInput("number", set.weight, "Weight");
  weight.className = "edit-set-weight";
  weight.setAttribute("aria-label", "Set weight");

  const reps = createEditorInput("number", set.reps, "Reps");
  reps.className = "edit-set-reps";
  reps.min = "1";
  reps.step = "1";
  reps.setAttribute("aria-label", "Set reps");

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "edit-remove-button";
  remove.textContent = "×";
  remove.setAttribute("aria-label", "Remove set");

  remove.addEventListener("click", () => row.remove());

  row.append(weight, reps, remove);

  return row;
}

function createExerciseEditor(exercise = {}, originalIndex = null) {
  const card = document.createElement("div");
  card.className = "edit-exercise-card";

  if (originalIndex !== null) {
    card.dataset.originalIndex = originalIndex;
  }
  if (exercise.type === "cardio") card.dataset.exerciseType = "cardio";

  const header = document.createElement("div");
  header.className = "edit-exercise-header";

  const name = createEditorInput("text", exercise.name, "Exercise name");
  name.className = "edit-exercise-name";

  const removeExercise = document.createElement("button");
  removeExercise.type = "button";
  removeExercise.className = "edit-remove-exercise";
  removeExercise.textContent = "Remove";

  removeExercise.addEventListener("click", () => card.remove());

  header.append(name, removeExercise);

  if (exercise.type === "cardio") {
    const durationLabel = document.createElement("label");
    durationLabel.textContent = "Duration (minutes)";
    const equipment = document.createElement("select");
    equipment.className = "edit-cardio-equipment";
    equipment.innerHTML = '<option value="Treadmill">Treadmill</option><option value="Elliptical">Elliptical</option><option value="Step Climber">Step Climber</option>';
    equipment.value = exercise.equipment || "Treadmill";
    const duration = createEditorInput("number", exercise.durationMinutes, "Minutes");
    duration.className = "edit-cardio-duration";
    duration.min = "1";
    duration.max = "600";
    duration.step = "1";
    card.append(header, equipment, durationLabel, duration);
    return card;
  }

  const setsContainer = document.createElement("div");
  setsContainer.className = "edit-sets-container";

  const setLabels = document.createElement("div");
  setLabels.className = "edit-set-labels";
  setLabels.innerHTML = `
    <span>Weight (lb)</span>
    <span>Reps</span>
    <span></span>
  `;

  (exercise.sets || []).forEach((set, index) => {
    setsContainer.appendChild(createSetEditor(set, index));
  });

  const addSet = document.createElement("button");
  addSet.type = "button";
  addSet.className = "edit-add-set";
  addSet.textContent = "+ Add Set";

  addSet.addEventListener("click", () => {
    setsContainer.appendChild(createSetEditor());
  });

  card.append(header, setLabels, setsContainer, addSet);

  return card;
}

function openEditWorkoutDialog(workoutId) {
  const workouts = getSavedWorkouts();
  const workout = workouts.find(item => item.id === workoutId);

  if (!workout) return;

  let dialog = document.getElementById("edit-workout-dialog");

  if (!dialog) {
    dialog = document.createElement("div");
    dialog.id = "edit-workout-dialog";
    dialog.className = "edit-dialog-overlay";

    dialog.innerHTML = `
      <div class="edit-dialog" role="dialog"
           aria-modal="true" aria-labelledby="edit-dialog-title">

        <div class="edit-dialog-header">
          <h3 id="edit-dialog-title">Edit Workout</h3>
          <button type="button" class="edit-close-button"
                  aria-label="Close editor">×</button>
        </div>

        <form class="edit-workout-form">
          <label>
            Workout name
            <input class="edit-workout-name" type="text" required>
          </label>

          <label>
            Workout date
            <input class="edit-workout-date" type="date" required>
          </label>

          <div class="edit-exercises-heading">
            <h4>Exercises</h4>
            <button type="button" class="edit-add-exercise">
              + Add Exercise
            </button>
            <button type="button" class="edit-add-cardio">+ Add Cardio</button>
          </div>

          <div class="edit-exercises-container"></div>

          <label>
            Difficulty
            <select class="edit-workout-difficulty">
              <option value="">Not rated</option>
              ${Array.from({ length: 10 }, (_, i) =>
                `<option value="${i + 1}">${i + 1}/10</option>`
              ).join("")}
            </select>
          </label>

          <label>
            Workout notes
            <textarea class="edit-workout-notes"
                      rows="3" placeholder="Optional notes"></textarea>
          </label>

          <p class="edit-error" role="alert"></p>

          <div class="edit-dialog-actions">
            <button type="button" class="edit-cancel-button">
              Cancel
            </button>
            <button type="submit" class="edit-save-button">
              Save Changes
            </button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(dialog);

    const close = () => closeEditWorkoutDialog();

    dialog.querySelector(".edit-close-button")
      .addEventListener("click", close);

    dialog.querySelector(".edit-cancel-button")
      .addEventListener("click", close);

    dialog.addEventListener("click", event => {
      if (event.target === dialog) close();
    });

    dialog.querySelector(".edit-add-exercise")
      .addEventListener("click", () => {
        dialog.querySelector(".edit-exercises-container")
          .appendChild(createExerciseEditor());
      });
    dialog.querySelector(".edit-add-cardio")
      .addEventListener("click", () => {
        dialog.querySelector(".edit-exercises-container")
          .appendChild(createExerciseEditor({ type: "cardio", name: "Treadmill", equipment: "Treadmill", durationMinutes: "" }));
      });

    dialog.querySelector(".edit-workout-form")
      .addEventListener("submit", saveEditedWorkout);

    document.addEventListener("keydown", event => {
      if (
        event.key === "Escape" &&
        dialog.classList.contains("active")
      ) {
        closeEditWorkoutDialog();
      }
    });
  }

  pendingEditWorkoutId = workoutId;

  dialog.querySelector(".edit-workout-name").value = workout.name || "";

  dialog.querySelector(".edit-workout-date").value =
    formatDateForInput(workout.completedAt || workout.date);

  dialog.querySelector(".edit-workout-difficulty").value =
    workout.difficulty ?? "";

  dialog.querySelector(".edit-workout-notes").value =
    workout.notes || "";

  const exercisesContainer =
    dialog.querySelector(".edit-exercises-container");

  exercisesContainer.innerHTML = "";

  workout.exercises.forEach((exercise, index) => {
    exercisesContainer.appendChild(
      createExerciseEditor(exercise, index)
    );
  });

  dialog.querySelector(".edit-error").textContent = "";

  dialog.classList.add("active");
  dialog.querySelector(".edit-workout-name").focus();
}

function closeEditWorkoutDialog() {
  const dialog = document.getElementById("edit-workout-dialog");

  if (dialog) {
    dialog.classList.remove("active");
  }

  pendingEditWorkoutId = null;
}

function saveEditedWorkout(event) {
  event.preventDefault();

  if (!pendingEditWorkoutId) return;

  const workouts = getSavedWorkouts();
  const workoutIndex = workouts.findIndex(
    workout => workout.id === pendingEditWorkoutId
  );

  if (workoutIndex === -1) {
    closeEditWorkoutDialog();
    return;
  }

  const dialog = document.getElementById("edit-workout-dialog");
  const error = dialog.querySelector(".edit-error");

  const name = dialog.querySelector(".edit-workout-name")
    .value.trim();

  const selectedDate = dialog.querySelector(".edit-workout-date")
    .value;

  if (!name || !selectedDate) {
    error.textContent = "Please enter a workout name and date.";
    return;
  }

  const originalWorkout = workouts[workoutIndex];
  const exerciseCards = [
    ...dialog.querySelectorAll(".edit-exercise-card")
  ];

  if (exerciseCards.length === 0) {
    error.textContent = "A workout must contain at least one exercise.";
    return;
  }

  const exercises = [];
  let totalSets = 0;
  let cardioEntries = 0;

  for (const card of exerciseCards) {
    const exerciseName = card.querySelector(".edit-exercise-name")
      .value.trim();

    if (!exerciseName) {
      error.textContent = "Every exercise needs a name.";
      return;
    }

    const originalExerciseIndex = card.dataset.originalIndex;
    const originalExercise =
      originalExerciseIndex !== undefined
        ? originalWorkout.exercises[Number(originalExerciseIndex)]
        : {};

    if (card.dataset.exerciseType === "cardio" || originalExercise.type === "cardio") {
      const minutes = Number(card.querySelector(".edit-cardio-duration")?.value);
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 600) {
        error.textContent = "Cardio duration must be between 1 and 600 whole minutes.";
        return;
      }
      const equipment = card.querySelector(".edit-cardio-equipment")?.value || originalExercise.equipment || "Treadmill";
      exercises.push({ ...originalExercise, type: "cardio", name: equipment, equipment, durationMinutes: minutes, sets: [] });
      cardioEntries++;
      continue;
    }

    const setRows = [
      ...card.querySelectorAll(".edit-set-row")
    ];

    const sets = [];

    for (const row of setRows) {
      const weightValue =
        row.querySelector(".edit-set-weight").value.trim();

      const repsValue =
        row.querySelector(".edit-set-reps").value.trim();

      // Ignore completely empty rows.
      if (weightValue === "" && repsValue === "") continue;

      const weight = Number(weightValue);
      const reps = Number(repsValue);

      if (
        weightValue === "" ||
        repsValue === "" ||
        !Number.isFinite(weight) ||
        !Number.isFinite(reps) ||
        weight < 0 ||
        reps <= 0 ||
        !Number.isInteger(reps)
      ) {
        error.textContent =
          "Each set needs a valid weight and a whole-number rep count.";
        return;
      }

      const originalSetIndex = row.dataset.originalIndex;
      const originalSet =
        originalSetIndex !== undefined
          ? originalExercise.sets[Number(originalSetIndex)]
          : {};

      sets.push({
        ...originalSet,
        weight,
        reps
      });

      totalSets++;
    }

    exercises.push({
      ...originalExercise,
      name: exerciseName,
      sets
    });
  }

  if (totalSets === 0 && cardioEntries === 0) {
    error.textContent = "Add at least one completed set or cardio entry.";
    return;
  }

  const difficultyValue =
    dialog.querySelector(".edit-workout-difficulty").value;

  const notes =
    dialog.querySelector(".edit-workout-notes").value.trim();

  const updatedWorkout = {
    ...originalWorkout,
    name,
    date: updateWorkoutDate(originalWorkout.date, selectedDate),
    completedAt: updateWorkoutDate(
      originalWorkout.completedAt || originalWorkout.date,
      selectedDate
    ),
    exercises,
    difficulty: difficultyValue === "" ? null : Number(difficultyValue),
    notes
  };

  workouts[workoutIndex] = updatedWorkout;

  saveWorkouts(workouts);

  closeEditWorkoutDialog();

  document.dispatchEvent(new Event("workouts-updated"));
  showToast("Workout updated successfully");
}


export function renderHistory() {
  const container = document.getElementById("history-list");
  const allWorkouts = getSavedWorkouts();
  const workouts = allWorkouts.map((workout, index) => ({ workout, index }))
    .sort((a, b) => {
      const dateA = new Date(a.workout.date || a.workout.completedAt || 0).getTime();
      const dateB = new Date(b.workout.date || b.workout.completedAt || 0).getTime();
      if (dateA !== dateB) return dateB - dateA;
      return new Date(b.workout.completedAt || b.workout.date || 0) - new Date(a.workout.completedAt || a.workout.date || 0);
    });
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

  workouts.forEach(({ workout, index: workoutIndex }) => {
    const date = new Date(workout.date || workout.completedAt);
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

    const editButton = document.createElement("button");
    editButton.className = "edit-workout-button";
    editButton.textContent = "Edit";

    editButton.addEventListener("click", () => {
      openEditWorkoutDialog(workout.id);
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

const actions = document.createElement("div");
actions.className = "history-card-actions";

actions.append(editButton, deleteButton);
header.appendChild(actions);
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
      detail.textContent = exercise.type === "cardio"
        ? `${exercise.name}: ${exercise.durationMinutes} min`
        : `${exercise.name}: ` + exercise.sets.map(set => `${set.weight} lb × ${set.reps}`).join(", ");

      card.appendChild(detail);
    });

    container.appendChild(card);
  });
}
