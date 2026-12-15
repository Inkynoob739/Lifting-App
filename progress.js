// Progress js file

import { getSavedWorkouts } from "./storage.js";

export function renderProgress() {
  const container = document.getElementById("progress-content");
  const workouts = getSavedWorkouts().slice().sort((a, b) => {
    return new Date(a.completedAt || a.date) -
      new Date(b.completedAt || b.date);
  });

  container.innerHTML = "";

  if (workouts.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        Complete a workout to start tracking your progress.
      </div>
    `;
    return;
  }

  const exerciseData = {};

  let totalSets = 0;

  workouts.forEach(workout => {
    if (!Array.isArray(workout.exercises)) return;

    workout.exercises.forEach(exercise => {
      if (!Array.isArray(exercise.sets) || exercise.sets.length === 0) {
        return;
      }

      if (!exerciseData[exercise.name]) {
        exerciseData[exercise.name] = {
          sessions: [],
          bestWeight: null,
          bestReps: null
        };
      }

      const validSets = exercise.sets.filter(set =>
        Number.isFinite(Number(set.weight)) &&
        Number.isFinite(Number(set.reps))
      );

      if (validSets.length === 0) return;

      totalSets += validSets.length;

      const sessionBest = validSets.reduce((best, set) => {
        const current = {
          weight: Number(set.weight),
          reps: Number(set.reps)
        };

        if (
          !best ||
          current.weight > best.weight ||
          (current.weight === best.weight && current.reps > best.reps)
        ) {
          return current;
        }

        return best;
      }, null);

      const sessionMostReps = validSets.reduce((best, set) => {
        const current = {
          weight: Number(set.weight),
          reps: Number(set.reps)
        };

        if (
          !best ||
          current.reps > best.reps ||
          (current.reps === best.reps && current.weight > best.weight)
        ) {
          return current;
        }

        return best;
      }, null);

      const data = exerciseData[exercise.name];

      data.sessions.push({
        date: workout.completedAt || workout.date,
        bestSet: sessionBest
      });

      if (
        !data.bestWeight ||
        sessionBest.weight > data.bestWeight.weight ||
        (
          sessionBest.weight === data.bestWeight.weight &&
          sessionBest.reps > data.bestWeight.reps
        )
      ) {
        data.bestWeight = sessionBest;
      }

      if (
        !data.bestReps ||
        sessionMostReps.reps > data.bestReps.reps ||
        (
          sessionMostReps.reps === data.bestReps.reps &&
          sessionMostReps.weight > data.bestReps.weight
        )
      ) {
        data.bestReps = sessionMostReps;
      }
    });
  });

  const exerciseNames = Object.keys(exerciseData);

  if (exerciseNames.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        Complete a workout with recorded sets to start tracking progress.
      </div>
    `;
    return;
  }

  // Overall statistics
  const summary = document.createElement("div");
  summary.className = "progress-summary";

  const summaryItems = [
    { label: "Workouts", value: workouts.length },
    { label: "Total Sets", value: totalSets },
    { label: "Exercises", value: exerciseNames.length }
  ];

  summaryItems.forEach(item => {
    const stat = document.createElement("div");
    stat.className = "progress-stat";

    const value = document.createElement("strong");
    value.textContent = item.value;

    const label = document.createElement("span");
    label.textContent = item.label;

    stat.append(value, label);
    summary.appendChild(stat);
  });

  container.appendChild(summary);

  const heading = document.createElement("h2");
  heading.className = "progress-section-heading";
  heading.textContent = "Exercise Records";
  container.appendChild(heading);

  // Individual exercise records
  exerciseNames.sort().forEach(name => {
    const data = exerciseData[name];

    const card = document.createElement("div");
    card.className = "progress-card";

    const title = document.createElement("h3");
    title.textContent = name;
    card.appendChild(title);

    const records = document.createElement("div");
    records.className = "progress-records";

    // Heaviest set
    records.appendChild(
      createRecord(
        "Heaviest Set",
        `${data.bestWeight.weight} lb × ${data.bestWeight.reps}`
      )
    );

    // Highest reps
    records.appendChild(
      createRecord(
        "Most Reps",
        `${data.bestReps.reps} reps`,
        `At ${data.bestReps.weight} lb`
      )
    );

    card.appendChild(records);

    // Weight history chart
    const chartHeading = document.createElement("h4");
    chartHeading.className = "progress-chart-heading";
    chartHeading.textContent = "Weight History";
    card.appendChild(chartHeading);

    card.appendChild(createWeightChart(data.sessions));

    // Recent recorded sessions
    const recentHeading = document.createElement("h4");
    recentHeading.className = "progress-chart-heading";
    recentHeading.textContent = "Recent Sessions";
    card.appendChild(recentHeading);

    const recentList = document.createElement("div");
    recentList.className = "progress-history";

    data.sessions.slice().reverse().slice(0, 5).forEach(session => {
      const row = document.createElement("div");
      row.className = "progress-history-row";

      const date = document.createElement("span");
      date.textContent = new Date(session.date).toLocaleDateString();

      const result = document.createElement("strong");
      result.textContent =
        `${session.bestSet.weight} lb × ${session.bestSet.reps}`;

      row.append(date, result);
      recentList.appendChild(row);
    });

    card.appendChild(recentList);
    container.appendChild(card);
  });
}

// Create an individual record display
function createRecord(labelText, valueText, detailText = "") {
  const record = document.createElement("div");
  record.className = "progress-record";

  const label = document.createElement("span");
  label.textContent = labelText;

  const value = document.createElement("strong");
  value.textContent = valueText;

  record.append(label, value);

  if (detailText) {
    const detail = document.createElement("small");
    detail.textContent = detailText;
    record.appendChild(detail);
  }

  return record;
}

// Create a simple SVG weight history chart
function createWeightChart(sessions) {
  const wrapper = document.createElement("div");
  wrapper.className = "progress-chart";

  const recentSessions = sessions.slice(-8);
  const values = recentSessions.map(session => session.bestSet.weight);

  const width = 320;
  const height = 120;
  const paddingX = 12;
  const paddingY = 12;

  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const range = maximum - minimum || 1;

  const points = values.map((value, index) => {
    const x = recentSessions.length === 1
      ? width / 2
      : paddingX + index * (
          (width - paddingX * 2) / (recentSessions.length - 1)
        );

    const y = height - paddingY -
      ((value - minimum) / range) * (height - paddingY * 2);

    return { x, y, value };
  });

  const svgNS = "http://www.w3.org/2000/svg";

  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("role", "img");
  svg.setAttribute(
    "aria-label",
    `Weight history ranging from ${minimum} to ${maximum} pounds`
  );

  if (points.length > 1) {
    const line = document.createElementNS(svgNS, "polyline");

    line.setAttribute(
      "points",
      points.map(point => `${point.x},${point.y}`).join(" ")
    );

    line.setAttribute("class", "progress-chart-line");
    svg.appendChild(line);
  }

  points.forEach(point => {
    const circle = document.createElementNS(svgNS, "circle");

    circle.setAttribute("cx", point.x);
    circle.setAttribute("cy", point.y);
    circle.setAttribute("r", "4");
    circle.setAttribute("class", "progress-chart-point");

    svg.appendChild(circle);
  });

  wrapper.appendChild(svg);

  const labels = document.createElement("div");
  labels.className = "progress-chart-labels";

  const firstDate = document.createElement("span");
  firstDate.textContent =
    new Date(recentSessions[0].date).toLocaleDateString();

  const lastDate = document.createElement("span");
  lastDate.textContent =
    new Date(recentSessions[recentSessions.length - 1].date)
      .toLocaleDateString();

  labels.append(firstDate, lastDate);
  wrapper.appendChild(labels);

  return wrapper;
}
