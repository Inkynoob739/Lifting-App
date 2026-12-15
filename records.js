
 // Personal records and historical PR detection

export function getPersonalRecordData(workouts) {
  const sortedWorkouts = workouts.slice().sort((a, b) => {
    return new Date(a.completedAt || a.date) -
      new Date(b.completedAt || b.date);
  });

  const records = {};
  const workoutPRs = new Map();

  sortedWorkouts.forEach(workout => {
    const events = [];

    if (!Array.isArray(workout.exercises)) return;

    workout.exercises.forEach(exercise => {
      if (!Array.isArray(exercise.sets)) return;

      if (!records[exercise.name]) {
        records[exercise.name] = {
          heaviestWeight: null,
          highestReps: null
        };
      }

      const record = records[exercise.name];

      exercise.sets.forEach(set => {
        const weight = Number(set.weight);
        const reps = Number(set.reps);

        if (
          !Number.isFinite(weight) ||
          !Number.isFinite(reps) ||
          weight <= 0 ||
          reps <= 0
        ) {
          return;
        }

        // Check for a new heaviest weight
        if (
          record.heaviestWeight === null ||
          weight > record.heaviestWeight.value
        ) {
          if (record.heaviestWeight !== null) {
            events.push({
              exercise: exercise.name,
              type: "weight",
              value: weight,
              previous: record.heaviestWeight.value
            });
          }

          record.heaviestWeight = {
            value: weight,
            reps,
            date: workout.completedAt || workout.date
          };
        }

        // Check for a new highest rep count
        if (
          record.highestReps === null ||
          reps > record.highestReps.value
        ) {
          if (record.highestReps !== null) {
            events.push({
              exercise: exercise.name,
              type: "reps",
              value: reps,
              weight,
              previous: record.highestReps.value
            });
          }

          record.highestReps = {
            value: reps,
            weight,
            date: workout.completedAt || workout.date
          };
        }
      });
    });

    if (workout.id && events.length > 0) {
      workoutPRs.set(workout.id, events);
    }
  });

  return { records, workoutPRs };
}
