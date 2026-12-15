export const STORAGE_KEY = "liftingAppWorkouts";
export const DRAFT_KEY = "liftingAppDraft";
export const DELETED_KEY = "liftingAppDeletedWorkouts";

export function createWorkoutId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `workout-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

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

export function getSavedWorkouts() {
  try {
    const workouts = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    if (!Array.isArray(workouts)) return [];
    let changed = false;
    workouts.forEach(workout => {
      if (!workout.id) {
        workout.id = createWorkoutId();
        changed = true;
      }
    });
    if (changed) localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts));
    return workouts;
  } catch (error) {
    console.error("Could not load workouts:", error);
    return [];
  }
}

export function getDeletedWorkoutIds() {
  try {
    const ids = JSON.parse(localStorage.getItem(DELETED_KEY)) || [];
    return Array.isArray(ids) ? ids : [];
  } catch {
    return [];
  }
}

export function clearDeletedWorkoutIds() {
  localStorage.removeItem(DELETED_KEY);
}

export function saveWorkouts(workouts) {
  const previous = getSavedWorkouts();
  const nextIds = new Set(workouts.map(workout => workout.id).filter(Boolean));
  const removedIds = previous.map(workout => workout.id).filter(id => id && !nextIds.has(id));
  if (removedIds.length) {
    const deleted = new Set([...getDeletedWorkoutIds(), ...removedIds]);
    localStorage.setItem(DELETED_KEY, JSON.stringify([...deleted]));
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(workouts));
  document.dispatchEvent(new Event("workouts-local-saved"));
}

export function saveDraft(draft) {
  const savedDraft = { ...draft, updatedAt: new Date().toISOString() };
  localStorage.setItem(DRAFT_KEY, JSON.stringify(savedDraft));
  document.dispatchEvent(new Event("draft-updated"));
}

export function getDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(DRAFT_KEY));
    if (draft && draft.dateKey === getLocalDateKey()) return draft;
    localStorage.removeItem(DRAFT_KEY);
    return null;
  } catch (error) {
    localStorage.removeItem(DRAFT_KEY);
    return null;
  }
}

export function clearDraft() {
  localStorage.removeItem(DRAFT_KEY);
  document.dispatchEvent(new Event("draft-cleared"));
}

export function getLocalDateKey() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}