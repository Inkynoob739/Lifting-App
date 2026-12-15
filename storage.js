
export const STORAGE_KEY = "liftingAppWorkouts";
export const DRAFT_KEY = "liftingAppDraft";

// Generate a unique ID for each completed workout
export function createWorkoutId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return `workout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

// Identify older workouts that don't have IDs
export function getWorkoutLegacySignature(workout) {
  return JSON.stringify({
    date: workout.date,
    completedAt: workout.completedAt || null,
    name: workout.name,
    exercises: workout.exercises,
    difficulty: workout.difficulty ?? null,
    notes: workout.notes || ""
  });
}

// Retrieve saved workouts and assign IDs to older records
export function getSavedWorkouts() {
  try {
    const workouts = JSON.parse(
      localStorage.getItem(STORAGE_KEY)
    ) || [];

    if (!Array.isArray(workouts)) return [];

    let changed = false;

    workouts.forEach(workout => {
      if (!workout.id) {
        workout.id = createWorkoutId();
        changed = true;
      }
    });

    if (changed) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts));
    }

    return workouts;

  } catch (error) {
    console.error("Could not load workouts:", error);
    return [];
  }
}

// Save completed workouts
export function saveWorkouts(workouts) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts));
}

// Save an in-progress workout
export function saveDraft(draft) {
  localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

// Retrieve today's saved draft
export function getDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));

    if (draft && draft.dateKey === getLocalDateKey()) {
      return draft;
    }

    localStorage.removeItem(DRAFT_KEY);
    return null;

  } catch (error) {
    localStorage.removeItem(DRAFT_KEY);
    return null;
  }
}

// Remove the current draft
export function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
}

// Get today's local date in YYYY-MM-DD format
export function getLocalDateKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}
