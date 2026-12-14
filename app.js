const STORAGE_KEY = "liftingAppWorkouts";
const DRAFT_KEY = "liftingAppDraft";

// Main JS file for website

const workoutSchedule = {
  1: {
    name: "Upper A",
    exercises: [
      "Machine Chest Press",
      "Lat Pulldown",
      "Seated Cable Row",
      "Lateral Raise",
      "Biceps Curl",
      "Rope Triceps Pushdown"
    ]
  },
  2: {
    name: "Lower A",
    exercises: [
      "Hack Squat",
      "Dumbbell Romanian Deadlift",
      "Leg Press",
      "Calf Raise"
    ]
  },
  3: {
    name: "Push",
    exercises: [
      "Machine Chest Press",
      "Shoulder Press",
      "Lateral Raise",
      "Triceps Pushdown"
    ]
  },
  4: {
    name: "Pull",
    exercises: [
      "Lat Pulldown",
      "Chest-Supported Dumbbell Row",
      "Reverse Fly",
      "Face Pull",
      "Dumbbell Hammer Curl"
    ]
  },
  5: {
    name: "Lower B",
    exercises: [
      "Leg Press",
      "Dumbbell Romanian Deadlift",
      "Leg Extension",
      "Calf Raise",
      "Cable Crunch",
      "Plank"
    ]
  },
  6: {
    name: "Recovery Day",
    exercises: []
  },
  0: {
    name: "Rest Day",
    exercises: []
  }
};

let currentWorkout = null;

function getSavedWorkouts() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function getPreviousExerciseSession(exerciseName) {
  const workouts = getSavedWorkouts();

  // Newest completed workouts first
  workouts.sort((a, b) => {
    const dateA = new Date(a.completedAt || a.date);
    const dateB = new Date(b.completedAt || b.date);
    return dateB - dateA;
  });

  for (const workout of workouts) {
    const exercise = workout.exercises.find(
      item => item.name === exerciseName
    );

    if (exercise && exercise.sets.length > 0) {
      return {
        date: workout.completedAt || workout.date,
        sets: exercise.sets
      };
    }
  }

  return null;
}

function saveWorkouts(workouts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts));
}


function getLocalDateKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function saveDraft() {
  if (!currentWorkout) return;

  const exercises = [];

  document.querySelectorAll(".exercise-card").forEach(card => {
    const sets = [];

    card.querySelectorAll(".set-row").forEach(row => {
      const inputs = row.querySelectorAll("input");

      sets.push({
        weight: inputs[0].value,
        reps: inputs[1].value
      });
    });

    exercises.push({
      name: card.dataset.exercise,
      sets
    });
  });

    const difficultySlider = document.getElementById("workout-difficulty");
  const notesInput = document.getElementById("workout-notes");

  const draft = {
    dateKey: getLocalDateKey(),
    name: currentWorkout.name,
    exercises,
    difficulty: difficultySlider?.dataset.rated === "true"
      ? Number(difficultySlider.value)
      : null,
    notes: notesInput?.value || ""
  };

  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));

  document.getElementById("workout-status").textContent = "Saved";
}

function getDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));

    if (draft && draft.dateKey === getLocalDateKey()) {
      return draft;
    }

    localStorage.removeItem(DRAFT_KEY);
    return null;
  } catch {
    localStorage.removeItem(DRAFT_KEY);
    return null;
  }
}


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

  if (pageName === "history") renderHistory();
  if (pageName === "progress") renderProgress();
}

// Create today's workout

function loadWorkout() {
  const today = new Date();
  const day = today.getDay();
  const scheduledWorkout = workoutSchedule[day];
  const draft = getDraft();

  document.getElementById("day-title").textContent =
    scheduledWorkout.name;

  document.getElementById("workout-status").textContent =
    draft && draft.name === scheduledWorkout.name ? "Restored" : "Ready";

  const exerciseList = document.getElementById("exercise-list");
  exerciseList.innerHTML = "";

  if (scheduledWorkout.exercises.length === 0) {
    exerciseList.innerHTML = `
      <div class="empty-state">
        No scheduled lifting session today.<br>
        Take the opportunity to recover.
      </div>
    `;
    return;
  }

  currentWorkout = {
    date: today.toISOString(),
    name: scheduledWorkout.name
  };

  const canRestore =
    draft && draft.name === scheduledWorkout.name;

  scheduledWorkout.exercises.forEach(exercise => {
    const savedExercise = canRestore
      ? draft.exercises.find(item => item.name === exercise)
      : null;

    addExerciseCard(exercise, exerciseList, savedExercise);
  });

  addWorkoutFeedback(exerciseList, canRestore ? draft : null);

  const finishButton = document.createElement("button");
  finishButton.className = "primary-button finish-workout";
  finishButton.textContent = "Finish Workout";
  finishButton.addEventListener("click", finishWorkout);

  exerciseList.appendChild(finishButton);
}


// Create an exercise card


function addExerciseCard(exerciseName, container, savedExercise = null) {
  const card = document.createElement("div");
  card.className = "exercise-card";
  card.dataset.exercise = exerciseName;

  card.innerHTML = `
    <div class="exercise-top">
      <h3>${exerciseName}</h3>
      <span>Weight / Reps</span>
    </div>

    <div class="previous-session"></div>

    <div class="set-header">
      <span>Set</span>
      <span>Weight (lb)</span>
      <span>Reps</span>
      <span></span>
    </div>

    <div class="sets-container"></div>

    <button class="add-set">+ Add Set</button>
  `;

  // Display the previous completed session
  const previous = getPreviousExerciseSession(exerciseName);
  const previousContainer = card.querySelector(".previous-session");

  if (previous) {
    const date = new Date(previous.date);
    const formattedDate = date.toLocaleDateString();

    const heading = document.createElement("div");
    heading.className = "previous-heading";
    heading.textContent = `LAST SESSION · ${formattedDate}`;

    const results = document.createElement("div");
    results.className = "previous-results";

    results.textContent = previous.sets
      .map(set => `${set.weight} lb × ${set.reps}`)
      .join("  ·  ");

    previousContainer.append(heading, results);
  } else {
    previousContainer.textContent = "No previous session";
    previousContainer.classList.add("no-previous");
  }

  const setsContainer = card.querySelector(".sets-container");

  if (savedExercise && savedExercise.sets.length > 0) {
    savedExercise.sets.forEach(set => {
      addSetRow(setsContainer, set.weight, set.reps);
    });
  } else {
    for (let i = 0; i < 3; i++) {
      addSetRow(setsContainer);
    }
  }

  card.querySelector(".add-set").addEventListener("click", () => {
    addSetRow(setsContainer);
    saveDraft();
  });

  container.appendChild(card);
}



// Add a set row

function addSetRow(container, weight = "", reps = "") {
  const row = document.createElement("div");
  row.className = "set-row";

  row.innerHTML = `
    <span class="set-number"></span>
    <input type="number" min="0" step="0.5"
      placeholder="0" aria-label="Weight in pounds">
    <input type="number" min="0" step="1"
      placeholder="0" aria-label="Repetitions">
    <button class="remove-set" aria-label="Remove set">×</button>
  `;

  const inputs = row.querySelectorAll("input");
  inputs[0].value = weight;
  inputs[1].value = reps;

  inputs.forEach(input => {
    input.addEventListener("input", saveDraft);
  });

  row.querySelector(".remove-set").addEventListener("click", () => {
    row.remove();
    updateSetNumbers(container);
    saveDraft();
  });

  container.appendChild(row);
  updateSetNumbers(container);
}


// Keep set numbering in order
function updateSetNumbers(container) {
  container.querySelectorAll(".set-row").forEach((row, index) => {
    row.querySelector(".set-number").textContent = index + 1;
  });
}

// Workout difficulty and notes
function addWorkoutFeedback(container, draft = null) {
  const section = document.createElement("div");
  section.className = "workout-feedback";

  section.innerHTML = `
    <h3>Workout Feedback</h3>

    <div class="difficulty-container">
      <div class="difficulty-heading">
        <label for="workout-difficulty">Difficulty</label>
        <span id="difficulty-value">Not rated</span>
      </div>

      <input
        type="range"
        id="workout-difficulty"
        min="1"
        max="10"
        step="1"
        value="5"
      >

      <div class="difficulty-labels">
        <span>Very Easy</span>
        <span>Moderate</span>
        <span>Very Hard</span>
      </div>
    </div>

    <div class="notes-container">
      <label for="workout-notes">Workout Notes</label>
      <textarea
        id="workout-notes"
        placeholder="How did the workout go? Anything worth remembering?"
        rows="3"
      ></textarea>
    </div>
  `;

  container.appendChild(section);

  const slider = section.querySelector("#workout-difficulty");
  const valueDisplay = section.querySelector("#difficulty-value");
  const notesInput = section.querySelector("#workout-notes");

  function updateDifficultyDisplay() {
    const value = Number(slider.value);

    let label = "Moderate";

    if (value <= 3) label = "Very Easy";
    else if (value <= 4) label = "Easy";
    else if (value <= 6) label = "Moderate";
    else if (value <= 8) label = "Hard";
    else label = "Very Hard";

    valueDisplay.textContent = `${value}/10 · ${label}`;
  }

  if (draft?.difficulty != null) {
    slider.value = draft.difficulty;
    slider.dataset.rated = "true";
    updateDifficultyDisplay();
  } else {
    slider.dataset.rated = "false";
  }

  notesInput.value = draft?.notes || "";

  slider.addEventListener("input", () => {
    slider.dataset.rated = "true";
    updateDifficultyDisplay();
    saveDraft();
  });

  notesInput.addEventListener("input", saveDraft);
}

// Lightweight save notification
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

  // Restart the animation if another notification appears
  void toast.offsetWidth;

  toast.classList.add("show");

  clearTimeout(toast.timeout);

  toast.timeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

// Save workout
function finishWorkout() {
  
  if (!currentWorkout) return;

  const exerciseCards = document.querySelectorAll(".exercise-card");

  const exercises = [];

  exerciseCards.forEach(card => {
    const name = card.dataset.exercise;
    const sets = [];

    card.querySelectorAll(".set-row").forEach(row => {
      const inputs = row.querySelectorAll("input");
      const weight = Number(inputs[0].value);
      const reps = Number(inputs[1].value);

      if (inputs[0].value !== "" && inputs[1].value !== "") {
        sets.push({ weight, reps });
      }
    });

    if (sets.length > 0) {
      exercises.push({ name, sets });
    }
  });

  if (exercises.length === 0) {
    alert("Enter at least one completed set before saving.");
    return;
  }

  const workouts = getSavedWorkouts();

  const difficultySlider = document.getElementById("workout-difficulty");
  const notesInput = document.getElementById("workout-notes");

  const difficulty = difficultySlider?.dataset.rated === "true"
    ? Number(difficultySlider.value)
    : null;

  const notes = notesInput?.value.trim() || "";

  workouts.push({
    ...currentWorkout,
    completedAt: new Date().toISOString(),
    exercises,
    difficulty,
    notes
  });

    // Save completed workout
  saveWorkouts(workouts);

  // Clear the saved draft
  localStorage.removeItem(DRAFT_KEY);

  // Reset the workout screen with fresh, empty sets
  currentWorkout = null;
  loadWorkout();

  // Keep the saved status visible
  document.getElementById("workout-status").textContent = "Saved";

  // Refresh history
  renderHistory();

  showToast("Workout saved successfully");
}

let pendingDeleteIndex = null;

function openDeleteWorkoutDialog(index, workoutName) {
  let dialog = document.getElementById("delete-workout-dialog");

  // Create the modal the first time it is needed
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

    dialog.querySelector(".cancel-delete").addEventListener("click", closeDeleteWorkoutDialog);

    dialog.querySelector(".confirm-delete").addEventListener("click", deletePendingWorkout);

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
  renderHistory();
}

// Workout history
function renderHistory() {
  const container = document.getElementById("history-list");
  const allWorkouts = getSavedWorkouts();
  const workouts = allWorkouts.slice().reverse();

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
  deleteButton.setAttribute("aria-label", `Delete ${workout.name} workout`);

  deleteButton.addEventListener("click", () => {
  openDeleteWorkoutDialog(workoutIndex, workout.name);
});

header.append(title, deleteButton);
card.append(header, details);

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

// Progress tracking
function renderProgress() {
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

// Initialize the app
loadWorkout();
renderHistory();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .catch(error => console.error("Service worker registration failed:", error));
  });
}

