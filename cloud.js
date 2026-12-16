import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import {
  getSavedWorkouts, saveWorkouts, getDraft, saveDraft, clearDraft,
  getDeletedWorkoutIds, clearDeletedWorkoutIds, getLocalDateKey
} from "./storage.js";

const SUPABASE_URL = "https://kgqdmssbxeteyklffusz.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_E6u_BuvKZufNIHvV3VECkg_lKoIpsr2";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

let syncInProgress = false;
let syncTimer = null;

function setSyncStatus(message, state = "") {
  const status = document.getElementById("account-sync-status");
  if (!status) return;
  status.textContent = message;
  status.dataset.state = state;
}

function newerTimestamp(localValue, remoteValue) {
  const localTime = Date.parse(localValue || "");
  const remoteTime = Date.parse(remoteValue || "");
  if (!Number.isFinite(localTime)) return false;
  if (!Number.isFinite(remoteTime)) return true;
  return localTime >= remoteTime;
}

async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user;
}

export async function syncCloudData() {
  if (syncInProgress) return;
  syncInProgress = true;
  setSyncStatus("Syncing your workouts…", "busy");

  try {
    const user = await getCurrentUser();
    if (!user) {
      setSyncStatus("Sign in to sync your workouts.");
      return;
    }

    const [remoteWorkoutsResult, remoteDraftResult] = await Promise.all([
      supabase.from("workouts")
        .select("workout_id, workout_data, updated_at")
        .eq("user_id", user.id),
      supabase.from("workout_drafts")
        .select("draft_data, updated_at")
        .eq("user_id", user.id)
        .maybeSingle()
    ]);

    if (remoteWorkoutsResult.error) throw remoteWorkoutsResult.error;
    if (remoteDraftResult.error) throw remoteDraftResult.error;

    const deletedIds = new Set(getDeletedWorkoutIds());
    const remoteRows = remoteWorkoutsResult.data || [];
    const remoteTombstones = new Map(
      remoteRows
        .filter(row => row.workout_data?.__deleted === true)
        .map(row => [row.workout_id, row.updated_at])
    );
    const merged = new Map();

    getSavedWorkouts().forEach(workout => {
      if (!workout?.id) return;
      const remoteDeletionTime = remoteTombstones.get(workout.id);
      if (deletedIds.has(workout.id)) return;
      if (remoteDeletionTime && !newerTimestamp(workout.updatedAt, remoteDeletionTime)) return;
      merged.set(workout.id, {
        ...workout,
        updatedAt: workout.updatedAt || new Date().toISOString()
      });
    });

    remoteRows.forEach(row => {
      const id = row.workout_id;
      if (row.workout_data?.__deleted === true || deletedIds.has(id)) return;
      const remoteWorkout = {
        ...row.workout_data,
        id,
        updatedAt: row.updated_at
      };
      const localWorkout = merged.get(id);
      if (!localWorkout || newerTimestamp(remoteWorkout.updatedAt, localWorkout.updatedAt)) {
        merged.set(id, remoteWorkout);
      }
    });

    const mergedWorkouts = [...merged.values()];
    saveWorkouts(mergedWorkouts);

    const rowsToUpsert = mergedWorkouts.map(workout => ({
      user_id: user.id,
      workout_id: workout.id,
      workout_data: workout,
      updated_at: workout.updatedAt || new Date().toISOString()
    }));

    const tombstoneIds = new Set([
      ...deletedIds,
      ...[...remoteTombstones.entries()]
        .filter(([id, remoteTime]) => {
          const local = merged.get(id);
          return !local || !newerTimestamp(local.updatedAt, remoteTime);
        })
        .map(([id]) => id)
    ]);

    tombstoneIds.forEach(id => rowsToUpsert.push({
      user_id: user.id,
      workout_id: id,
      workout_data: { __deleted: true },
      updated_at: new Date().toISOString()
    }));

    if (rowsToUpsert.length) {
      const { error } = await supabase.from("workouts").upsert(rowsToUpsert, {
        onConflict: "user_id,workout_id"
      });
      if (error) throw error;
    }

    clearDeletedWorkoutIds();

    const localDraft = getDraft();
    const remoteDraft = remoteDraftResult.data?.draft_data || null;
    const remoteDraftTime = remoteDraftResult.data?.updated_at || remoteDraft?.updatedAt;
    let chosenDraft = null;

    if (localDraft && remoteDraft) {
      chosenDraft = newerTimestamp(localDraft.updatedAt, remoteDraftTime)
        ? localDraft
        : remoteDraft;
    } else {
      chosenDraft = localDraft || remoteDraft;
    }

    if (chosenDraft && chosenDraft.dateKey === getLocalDateKey()) {
      const draftToSave = {
        ...chosenDraft,
        updatedAt: chosenDraft.updatedAt || remoteDraftTime || new Date().toISOString()
      };
      saveDraft(draftToSave);
      const { error } = await supabase.from("workout_drafts").upsert({
        user_id: user.id,
        draft_data: draftToSave,
        updated_at: draftToSave.updatedAt
      }, { onConflict: "user_id" });
      if (error) throw error;
    } else if (remoteDraftResult.data) {
      const { error } = await supabase.from("workout_drafts")
        .delete().eq("user_id", user.id);
      if (error) throw error;
      if (localDraft) clearDraft();
    }

    setSyncStatus(`Synced · ${mergedWorkouts.length} workouts`, "success");
    document.dispatchEvent(new Event("cloud-workouts-loaded"));
  } catch (error) {
    console.error("Cloud sync failed:", error);
    setSyncStatus(error.message || "Sync failed. Check your connection.", "error");
  } finally {
    syncInProgress = false;
  }
}

async function syncDraftToCloud() {
  try {
    const user = await getCurrentUser();
    if (!user) return;
    const draft = getDraft();
    if (!draft) return;
    const { error } = await supabase.from("workout_drafts").upsert({
      user_id: user.id,
      draft_data: draft,
      updated_at: draft.updatedAt || new Date().toISOString()
    }, { onConflict: "user_id" });
    if (error) throw error;
    setSyncStatus("Draft saved to cloud", "success");
  } catch (error) {
    console.error("Draft cloud save failed:", error);
    setSyncStatus("Draft is saved on this device; cloud sync will retry.", "error");
  }
}

export function initializeCloudSync() {
  const retryCloudSync = () => {
    if (navigator.onLine) syncCloudData();
  };
  window.addEventListener("online", retryCloudSync);
  window.addEventListener("focus", retryCloudSync);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") retryCloudSync();
  });

  document.addEventListener("workouts-updated", () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncCloudData, 500);
  });

  document.addEventListener("workouts-local-saved", () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(retryCloudSync, 900);
  });

  document.addEventListener("draft-updated", () => {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncDraftToCloud, 1200);
  });

  document.addEventListener("draft-cleared", async () => {
    try {
      const user = await getCurrentUser();
      if (!user) return;
      const { error } = await supabase.from("workout_drafts")
        .delete().eq("user_id", user.id);
      if (error) throw error;
    } catch (error) {
      console.error("Could not clear cloud draft:", error);
    }
  });
}

export async function getSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}