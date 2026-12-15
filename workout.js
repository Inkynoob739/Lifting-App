
import {
  createWorkoutId,
  getSavedWorkouts,
  saveWorkouts,
  saveDraft as storeDraft,
  getDraft,
  clearDraft,
  getLocalDateKey
} from "./storage.js";

import { getPersonalRecordData } from "./records.js";

let currentWorkout = null;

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

// Save the current workout as a draft
function saveWorkoutDraft() {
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

  storeDraft(draft);

  document.getElementById("workout-status").textContent = "Saved";
}

// Find the most recent completed session for an exercise
function getPreviousExerciseSession(exerciseName) {
  const workouts = getSavedWorkouts();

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

// Load today's scheduled workout
export function loadWorkout() {
  const today = new Date();
  const day = today.getDay();
  const scheduledWorkout = workoutSchedule[day];
  const draft = getDraft();

  currentWorkout = null;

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
    saveWorkoutDraft();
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
    input.addEventListener("input", saveWorkoutDraft);
  });

  row.querySelector(".remove-set").addEventListener("click", () => {
    row.remove();
    updateSetNumbers(container);
    saveWorkoutDraft();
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

// Add workout difficulty and notes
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
    saveWorkoutDraft();
  });

  notesInput.addEventListener("input", saveWorkoutDraft);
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

  void toast.offsetWidth;

  toast.classList.add("show");

  clearTimeout(toast.timeout);

  toast.timeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

// Save the completed workout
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

  
  const completedWorkout = {
    id: createWorkoutId(),
    ...currentWorkout,
    completedAt: new Date().toISOString(),
    exercises,
    difficulty,
    notes
  };

  const updatedWorkouts = [...workouts, completedWorkout];

  // Identify new records before saving
  const { workoutPRs } = getPersonalRecordData(updatedWorkouts);
  const newPRs = workoutPRs.get(completedWorkout.id) || [];

  saveWorkouts(updatedWorkouts);
  clearDraft();

  currentWorkout = null;
  loadWorkout();

  document.getElementById("workout-status").textContent = "Saved";

  document.dispatchEvent(new Event("workouts-updated"));

  if (newPRs.length > 0) {
    const prCount = newPRs.length;
    showToast(`New personal record${prCount > 1 ? "s" : ""}! ${prCount} achieved`);
  } else {
    showToast("Workout saved successfully");
  }
}

