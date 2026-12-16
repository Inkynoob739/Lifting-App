
import {
  getSavedWorkouts,
  saveWorkouts,
  createWorkoutId,
  getWorkoutLegacySignature,
  getLocalDateKey
} from "./storage.js";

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

export function addDataManagement() {
  const settings = document.getElementById("settings-data") || document.getElementById("settings-section");

  if (!settings || document.getElementById("data-management")) return;

  const section = document.createElement("div");
  section.id = "data-management";
  section.className = "data-management";

  section.innerHTML = `
    <h2>Data Management</h2>
    <p>Protect your workout history with a backup.</p>

    <button id="export-workouts" class="primary-button">
      ↓ Export Workout Data
    </button>

    <button id="import-workouts" class="secondary-button">
      ↑ Import Workout Data
    </button>

    <input
      type="file"
      id="backup-file"
      accept=".json,application/json"
      hidden
    >

    <div id="backup-status" class="backup-status" role="status"></div>
  `;

  settings.appendChild(section);

  document.getElementById("export-workouts")
    .addEventListener("click", exportWorkouts);

  document.getElementById("import-workouts")
    .addEventListener("click", () => {
      document.getElementById("backup-file").click();
    });

  document.getElementById("backup-file")
    .addEventListener("change", handleBackupImport);
}

function exportWorkouts() {
  const workouts = getSavedWorkouts();

  const backup = {
    app: "Lifting App",
    version: 1,
    exportedAt: new Date().toISOString(),
    workouts
  };

  const blob = new Blob(
    [JSON.stringify(backup, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `lifting-app-backup-${getLocalDateKey()}.json`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);

  showToast("Backup downloaded");
}

function isValidBackup(backup) {
  if (
    !backup ||
    backup.app !== "Lifting App" ||
    backup.version !== 1 ||
    !Array.isArray(backup.workouts)
  ) {
    return false;
  }

  return backup.workouts.every(workout => {
    if (
      !workout ||
      typeof workout.name !== "string" ||
      typeof workout.date !== "string" ||
      !Array.isArray(workout.exercises)
    ) {
      return false;
    }

    if (
      workout.difficulty != null &&
      (
        !Number.isInteger(workout.difficulty) ||
        workout.difficulty < 1 ||
        workout.difficulty > 10
      )
    ) {
      return false;
    }

    if (
      workout.notes != null &&
      typeof workout.notes !== "string"
    ) {
      return false;
    }

    return workout.exercises.every(exercise => {
      if (
        !exercise ||
        typeof exercise.name !== "string" ||
        !Array.isArray(exercise.sets)
      ) {
        return false;
      }

      return exercise.sets.every(set =>
        set &&
        Number.isFinite(Number(set.weight)) &&
        Number.isFinite(Number(set.reps))
      );
    });
  });
}

async function handleBackupImport(event) {
  const file = event.target.files[0];

  if (!file) return;

  try {
    const contents = await file.text();
    const backup = JSON.parse(contents);

    if (!isValidBackup(backup)) {
      showToast("Invalid backup file");
      event.target.value = "";
      return;
    }

    showImportConfirmation(backup);

  } catch (error) {
    console.error("Backup import failed:", error);
    showToast("Could not read backup file");
  }

  event.target.value = "";
}

function showImportConfirmation(backup) {
  let dialog = document.getElementById("import-dialog");

  if (!dialog) {
    dialog = document.createElement("div");
    dialog.id = "import-dialog";
    dialog.className = "delete-dialog-overlay";

    dialog.innerHTML = `
      <div class="delete-dialog" role="dialog"
           aria-modal="true" aria-labelledby="import-dialog-title">
        <h3 id="import-dialog-title">Restore Backup</h3>
        <p class="import-dialog-message"></p>

        <div class="import-dialog-actions">
          <button class="cancel-import">Cancel</button>
          <button class="merge-import">Merge Histories</button>
          <button class="replace-import">Replace Everything</button>
        </div>
      </div>
    `;

    document.body.appendChild(dialog);

    dialog.querySelector(".cancel-import")
      .addEventListener("click", () => {
        dialog.classList.remove("active");
        dialog.backup = null;
      });

    function restoreBackup(mode) {
      if (!dialog.backup) return;

      const backupToRestore = dialog.backup;
      dialog.backup = null;
      dialog.classList.remove("active");

      try {
        const currentWorkouts = getSavedWorkouts();

        const importedWorkouts = backupToRestore.workouts.map(workout => ({
          ...workout,
          id: workout.id || createWorkoutId()
        }));

        let workouts;

        if (mode === "merge") {
          const existingIds = new Set(
            currentWorkouts.map(workout => workout.id)
          );

          const existingSignatures = new Set(
            currentWorkouts.map(getWorkoutLegacySignature)
          );

          const additions = [];

          backupToRestore.workouts.forEach((original, index) => {
            const imported = importedWorkouts[index];

            if (original.id) {
              if (!existingIds.has(imported.id)) {
                additions.push(imported);
                existingIds.add(imported.id);
              }
            } else {
              const signature = getWorkoutLegacySignature(imported);

              if (!existingSignatures.has(signature)) {
                additions.push(imported);
                existingSignatures.add(signature);
              }
            }
          });

          workouts = [...currentWorkouts, ...additions];

        } else {
          workouts = importedWorkouts;
        }

        saveWorkouts(workouts);

        showToast(
          mode === "merge"
            ? `Merged ${workouts.length - currentWorkouts.length} new workouts`
            : "Backup restored successfully"
        );

        document.dispatchEvent(new Event("workouts-updated"));

      } catch (error) {
        console.error("Restore failed:", error);
        showToast("Could not save restored data");
      }
    }

    dialog.querySelector(".merge-import")
      .addEventListener("click", () => restoreBackup("merge"));

    dialog.querySelector(".replace-import")
      .addEventListener("click", () => restoreBackup("replace"));

    dialog.addEventListener("click", event => {
      if (event.target === dialog) {
        dialog.classList.remove("active");
        dialog.backup = null;
      }
    });
  }

  dialog.backup = backup;

  const currentCount = getSavedWorkouts().length;
  const backupCount = backup.workouts.length;

  dialog.querySelector(".import-dialog-message").textContent =
    `Your backup contains ${backupCount} workouts, and you currently have ${currentCount} saved workouts. Choose whether to combine both histories or replace your current history.`;

  dialog.classList.add("active");
  dialog.querySelector(".cancel-import").focus();
}
