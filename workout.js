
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
        reps: inputs[1].value,
        completed: row.dataset.completed === "true"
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
    addManualEntrySection(exerciseList);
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
  addManualEntrySection(exerciseList);
}

// Manual logging for workouts completed outside the guided session
function addManualEntrySection(container) {
  const section = document.createElement("section");
  section.className = "manual-entry-card";
  section.innerHTML = `
    <div class="manual-entry-heading">
      <div>
        <p class="eyebrow">MISSED THE APP?</p>
        <h3>Already completed a workout?</h3>
        <p>Manual Entry: Log a session you did earlier.</p>
      </div>
    </div>
    <button type="button" class="manual-entry-toggle" data-manual-toggle>＋ Add Manual Entry</button>
    <form class="manual-entry-form" data-manual-form hidden>
      <label>Workout name
        <input name="workoutName" type="text" maxlength="60" placeholder="e.g. Upper Body" required>
      </label>
      <div class="manual-entry-grid">
        <label>Workout date
          <input name="workoutDate" type="date" value="${getLocalDateKey()}" required>
        </label>
        <label>Duration (minutes)
          <input name="duration" type="number" min="1" max="600" step="1" placeholder="Optional">
        </label>
      </div>
      <div class="manual-entry-exercises" data-manual-exercises></div>
      <button type="button" class="manual-add-exercise" data-add-exercise>＋ Add Exercise</button>
      <div class="manual-entry-feedback">
        <h4>Workout Feedback <span>(optional)</span></h4>
        <div class="difficulty-heading">
          <label for="manual-difficulty">Difficulty</label>
          <span data-manual-difficulty-value>Not rated</span>
        </div>
        <input type="range" id="manual-difficulty" min="1" max="10" step="1" value="5" data-rated="false">
        <div class="difficulty-labels"><span>Very Easy</span><span>Moderate</span><span>Very Hard</span></div>
        <label for="manual-notes">Notes</label>
        <textarea id="manual-notes" rows="3" placeholder="Anything worth remembering?"></textarea>
      </div>
      <button type="submit" class="primary-button">Save Manual Workout</button>
    </form>
  `;
  container.appendChild(section);

  const form = section.querySelector("[data-manual-form]");
  const exercises = section.querySelector("[data-manual-exercises]");
  const toggle = section.querySelector("[data-manual-toggle]");
  const slider = section.querySelector("#manual-difficulty");
  const difficultyValue = section.querySelector("[data-manual-difficulty-value]");

  toggle.addEventListener("click", () => {
    form.hidden = !form.hidden;
    toggle.textContent = form.hidden ? "＋ Add Manual Entry" : "− Close Manual Entry";
  });

  function addManualSet(setContainer) {
    const row = document.createElement("div");
    row.className = "manual-set-row";
    row.innerHTML = `
      <input type="number" min="0" step="0.5" placeholder="Weight (lb)" aria-label="Set weight">
      <input type="number" min="1" step="1" placeholder="Reps" aria-label="Set reps">
      <button type="button" aria-label="Remove set">×</button>
    `;
    row.querySelector("button").addEventListener("click", () => row.remove());
    setContainer.appendChild(row);
  }

  function addManualExercise() {
    const card = document.createElement("div");
    card.className = "manual-exercise-card";
    card.innerHTML = `
      <div class="manual-exercise-title">
        <input type="text" maxlength="60" placeholder="Exercise name" aria-label="Exercise name" required>
        <button type="button" class="manual-remove-exercise" aria-label="Remove exercise">Remove</button>
      </div>
      <div class="manual-set-list"></div>
      <button type="button" class="manual-add-set">＋ Add Set</button>
    `;
    const setList = card.querySelector(".manual-set-list");
    card.querySelector(".manual-add-set").addEventListener("click", () => addManualSet(setList));
    card.querySelector(".manual-remove-exercise").addEventListener("click", () => card.remove());
    addManualSet(setList);
    exercises.appendChild(card);
  }

  section.querySelector("[data-add-exercise]").addEventListener("click", addManualExercise);
  addManualExercise();

  slider.addEventListener("input", () => {
    slider.dataset.rated = "true";
    const value = Number(slider.value);
    const label = value <= 3 ? "Very Easy" : value === 4 ? "Easy" : value <= 6 ? "Moderate" : value <= 8 ? "Hard" : "Very Hard";
    difficultyValue.textContent = `${value}/10 · ${label}`;
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    const name = form.elements.workoutName.value.trim();
    const date = form.elements.workoutDate.value;
    if (!name || !date) {
      showToast("Enter a workout name and date.");
      return;
    }

    const loggedExercises = [];
    let invalid = false;
    exercises.querySelectorAll(".manual-exercise-card").forEach(card => {
      const exerciseName = card.querySelector(".manual-exercise-title input").value.trim();
      const sets = [];
      card.querySelectorAll(".manual-set-row").forEach(row => {
        const inputs = row.querySelectorAll("input");
        const weight = inputs[0].value.trim();
        const reps = inputs[1].value.trim();
        if (!weight && !reps) return;
        if (!exerciseName || !weight || !reps || !Number.isFinite(Number(weight)) ||
            Number(weight) < 0 || !Number.isInteger(Number(reps)) || Number(reps) <= 0) {
          invalid = true;
          return;
        }
        sets.push({ weight: Number(weight), reps: Number(reps) });
      });
      if (sets.length) loggedExercises.push({ name: exerciseName, sets });
    });

    if (invalid) {
      showToast("Check each exercise name, weight, and rep count.");
      return;
    }
    if (!loggedExercises.length) {
      showToast("Add at least one exercise with a completed set.");
      return;
    }

    const workoutDate = new Date(`${date}T12:00:00`).toISOString();
    const duration = Number(form.elements.duration.value);
    const workout = {
      id: createWorkoutId(),
      name,
      date: workoutDate,
      completedAt: workoutDate,
      exercises: loggedExercises,
      difficulty: slider.dataset.rated === "true" ? Number(slider.value) : null,
      notes: section.querySelector("#manual-notes").value.trim()
    };
    if (Number.isFinite(duration) && duration > 0) workout.durationSeconds = duration * 60;

    const updated = [...getSavedWorkouts(), workout];
    const { workoutPRs } = getPersonalRecordData(updated);
    const newPRs = workoutPRs.get(workout.id) || [];
    saveWorkouts(updated);
    document.dispatchEvent(new Event("workouts-updated"));
    showToast(newPRs.length
      ? `Manual workout saved · ${newPRs.length} new personal record${newPRs.length > 1 ? "s" : ""}!`
      : "Manual workout saved successfully.");

    form.reset();
    form.elements.workoutDate.value = getLocalDateKey();
    slider.value = 5;
    slider.dataset.rated = "false";
    difficultyValue.textContent = "Not rated";
    exercises.innerHTML = "";
    addManualExercise();
    form.hidden = true;
    toggle.textContent = "＋ Add Manual Entry";
  });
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
      addSetRow(
      setsContainer,
      set.weight,
      set.reps,
      set.completed === true
    );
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

function triggerHaptic(type = "set") {
  if (!("vibrate" in navigator)) return;

  if (type === "finish") {
    navigator.vibrate([50, 40, 100]);
  } else {
    navigator.vibrate(30);
  }
}

// Add a set row

function addSetRow(container, weight = "", reps = "", completed = false) {
  const row = document.createElement("div");
  row.className = "set-row";
  row.dataset.completed = completed ? "true" : "false";

  row.innerHTML = `
    <span class="set-number"></span>

    <input type="number" min="0" step="0.5"
      placeholder="0" aria-label="Weight in pounds">

    <input type="number" min="1" step="1"
      placeholder="0" aria-label="Repetitions">

    <span class="set-summary"></span>

    <div class="set-actions">
      <button type="button" class="confirm-set">OK</button>
      <button type="button" class="reopen-set">Edit</button>
      <button type="button" class="remove-set"
        aria-label="Remove set">×</button>
    </div>
  `;

  const inputs = row.querySelectorAll("input");
  const confirmButton = row.querySelector(".confirm-set");
  const reopenButton = row.querySelector(".reopen-set");
  const summary = row.querySelector(".set-summary");

  inputs[0].value = weight;
  inputs[1].value = reps;

  function updateCompletedState() {
    const isCompleted = row.dataset.completed === "true";

    row.classList.toggle("completed", isCompleted);

    inputs.forEach(input => {
      input.disabled = isCompleted;
    });

    confirmButton.hidden = isCompleted;
    reopenButton.hidden = !isCompleted;

    summary.textContent = isCompleted
      ? `${inputs[0].value} lb × ${inputs[1].value} reps`
      : "";
  }

  inputs.forEach(input => {
    input.addEventListener("input", saveWorkoutDraft);
  });

  confirmButton.addEventListener("click", () => {
    const weightValue = inputs[0].value.trim();
    const repsValue = inputs[1].value.trim();

    const weightNumber = Number(weightValue);
    const repsNumber = Number(repsValue);

    if (
      weightValue === "" ||
      repsValue === "" ||
      !Number.isFinite(weightNumber) ||
      !Number.isFinite(repsNumber) ||
      weightNumber < 0 ||
      repsNumber <= 0 ||
      !Number.isInteger(repsNumber)
    ) {
      showToast("Enter a valid weight and rep count");
      return;
    }

    row.dataset.completed = "true";
    updateCompletedState();
    saveWorkoutDraft();

    triggerHaptic("set");
  });

  reopenButton.addEventListener("click", () => {
    row.dataset.completed = "false";
    updateCompletedState();
    saveWorkoutDraft();
  });

  row.querySelector(".remove-set").addEventListener("click", () => {
    row.remove();
    updateSetNumbers(container);
    saveWorkoutDraft();
  });

  container.appendChild(row);

  updateCompletedState();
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
  let incompleteSet = false;
  if (!currentWorkout) return;

  const exerciseCards = document.querySelectorAll(".exercise-card");
  const exercises = [];

  exerciseCards.forEach(card => {
    const name = card.dataset.exercise;
    const sets = [];

    if (incompleteSet) {
      showToast("Please confirm or clear all entered sets");
      return;
    }
    
   card.querySelectorAll(".set-row").forEach(row => {
  const inputs = row.querySelectorAll("input");

  const weightValue = inputs[0].value.trim();
  const repsValue = inputs[1].value.trim();

  if (weightValue === "" && repsValue === "") return;

  if (row.dataset.completed !== "true") {
    incompleteSet = true;
    return;
  }

  sets.push({
    weight: Number(weightValue),
    reps: Number(repsValue)
  });
});
    if (sets.length > 0) {
      exercises.push({ name, sets });
    }
  });

  if (exercises.length === 0) {
    showToast("Enter at least one completed set before saving");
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
  triggerHaptic("finish");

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

