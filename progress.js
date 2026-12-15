
// Progress js file

import { getSavedWorkouts } from "./storage.js";
import { getPersonalRecordData } from "./records.js";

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
  const workoutVolumes = [];
  const weeklyVolumes = {};

  let totalSets = 0;
  let totalVolume = 0;

  workouts.forEach(workout => {
    const workoutDate = workout.completedAt || workout.date;
    let workoutVolume = 0;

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

      // Calculate volume for this exercise
      validSets.forEach(set => {
        const weight = Number(set.weight);
        const reps = Number(set.reps);

        if (weight > 0 && reps > 0) {
          workoutVolume += weight * reps;
        }
      });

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
        date: workoutDate,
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

    // Store the total volume for this workout
    totalVolume += workoutVolume;

    workoutVolumes.push({
      date: workoutDate,
      name: workout.name || "Workout",
      volume: workoutVolume
    });

    // Add volume to the corresponding calendar week
    const weekStart = getWeekStart(workoutDate);

    if (!weeklyVolumes[weekStart]) {
      weeklyVolumes[weekStart] = 0;
    }

    weeklyVolumes[weekStart] += workoutVolume;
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
    { label: "Exercises", value: exerciseNames.length },
    { label: "Total Volume", value: formatVolume(totalVolume) }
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

  // Training volume section
  const volumeHeading = document.createElement("h2");
  volumeHeading.className = "progress-section-heading";
  volumeHeading.textContent = "Training Volume";
  container.appendChild(volumeHeading);

  // Weekly volume chart
  const weeklyCard = document.createElement("div");
  weeklyCard.className = "progress-card";

  const weeklyHeading = document.createElement("h3");
  weeklyHeading.textContent = "Weekly Volume";
  weeklyCard.appendChild(weeklyHeading);

  const weeklyDescription = document.createElement("p");
  weeklyDescription.className = "progress-volume-description";
  weeklyDescription.textContent =
    "Total weight × reps across each training week.";
  weeklyCard.appendChild(weeklyDescription);

  const weeklyEntries = Object.entries(weeklyVolumes)
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-8)
    .map(([date, volume]) => ({ date, volume }));

  weeklyCard.appendChild(createVolumeChart(weeklyEntries));
  container.appendChild(weeklyCard);

  // Recent workout volume
  const workoutCard = document.createElement("div");
  workoutCard.className = "progress-card";

  const workoutHeading = document.createElement("h3");
  workoutHeading.textContent = "Volume by Workout";
  workoutCard.appendChild(workoutHeading);

  const workoutList = document.createElement("div");
  workoutList.className = "progress-history";

  workoutVolumes.slice().reverse().slice(0, 5).forEach(workout => {
    const row = document.createElement("div");
    row.className = "progress-history-row";

    const details = document.createElement("div");
    details.className = "progress-volume-details";

    const name = document.createElement("strong");
    name.textContent = workout.name;

    const date = document.createElement("span");
    date.textContent = new Date(workout.date).toLocaleDateString();

    details.append(name, date);

    const volume = document.createElement("strong");
    volume.textContent = formatVolume(workout.volume);

    row.append(details, volume);
    workoutList.appendChild(row);
  });

  workoutCard.appendChild(workoutList);
  container.appendChild(workoutCard);

  
  // Personal Records section
  const { records } = getPersonalRecordData(workouts);

  const personalRecordsHeading = document.createElement("h2");
  personalRecordsHeading.className = "progress-section-heading";
  personalRecordsHeading.textContent = "Personal Records";
  container.appendChild(personalRecordsHeading);

  const recordNames = Object.keys(records)
    .filter(name =>
      records[name].heaviestWeight || records[name].highestReps
    )
    .sort();

  if (recordNames.length === 0) {
    const emptyRecords = document.createElement("div");
    emptyRecords.className = "empty-state";
    emptyRecords.textContent =
      "Complete weighted sets to start establishing personal records.";
    container.appendChild(emptyRecords);
  }

  recordNames.forEach(name => {
    const data = records[name];

    const card = document.createElement("div");
    card.className = "progress-card";

    const title = document.createElement("h3");
    title.textContent = name;
    card.appendChild(title);

    const recordGrid = document.createElement("div");
    recordGrid.className = "progress-records";

    if (data.heaviestWeight) {
      recordGrid.appendChild(
        createRecord(
          "Heaviest Weight",
          `${data.heaviestWeight.value} lb`,
          `${data.heaviestWeight.reps} reps · ${
            new Date(data.heaviestWeight.date).toLocaleDateString()
          }`
        )
      );
    }

    if (data.highestReps) {
      recordGrid.appendChild(
        createRecord(
          "Most Reps",
          `${data.highestReps.value} reps`,
          `${data.highestReps.weight} lb · ${
            new Date(data.highestReps.date).toLocaleDateString()
          }`
        )
      );
    }

    card.appendChild(recordGrid);
    container.appendChild(card);
  });

  // Exercise records
  const heading = document.createElement("h2");
  heading.className = "progress-section-heading";
  heading.textContent = "Exercise Records";
  container.appendChild(heading);

  exerciseNames.sort().forEach(name => {
    const data = exerciseData[name];

    const card = document.createElement("div");
    card.className = "progress-card";

    const title = document.createElement("h3");
    title.textContent = name;
    card.appendChild(title);

    const records = document.createElement("div");
    records.className = "progress-records";

    records.appendChild(
      createRecord(
        "Heaviest Set",
        `${data.bestWeight.weight} lb × ${data.bestWeight.reps}`
      )
    );

    records.appendChild(
      createRecord(
        "Most Reps",
        `${data.bestReps.reps} reps`,
        `At ${data.bestReps.weight} lb`
      )
    );

    card.appendChild(records);

    const chartHeading = document.createElement("h4");
    chartHeading.className = "progress-chart-heading";
    chartHeading.textContent = "Weight History";
    card.appendChild(chartHeading);

    card.appendChild(createWeightChart(data.sessions));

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

// Get the Monday date for the week containing a given date
function getWeekStart(dateString) {
  const date = new Date(dateString);

  // Normalize to local midnight
  date.setHours(0, 0, 0, 0);

  const day = date.getDay();
  const difference = day === 0 ? -6 : 1 - day;

  date.setDate(date.getDate() + difference);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${dayOfMonth}`;
}

// Format volume numbers
function formatVolume(volume) {
  return `${Math.round(volume).toLocaleString()} lb·reps`;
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

// Create a weekly training volume bar chart
function createVolumeChart(weeks) {
  const wrapper = document.createElement("div");
  wrapper.className = "progress-chart progress-volume-chart";

  if (weeks.length === 0) {
    wrapper.textContent = "No training volume recorded yet.";
    return wrapper;
  }

  const width = 320;
  const height = 150;
  const paddingX = 12;
  const paddingTop = 12;
  const paddingBottom = 30;

  const maximum = Math.max(...weeks.map(week => week.volume), 1);
  const chartHeight = height - paddingTop - paddingBottom;
  const chartWidth = width - paddingX * 2;
  const slotWidth = chartWidth / weeks.length;
  const barWidth = Math.min(28, slotWidth * 0.65);

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "Weekly training volume chart");

  weeks.forEach((week, index) => {
    const barHeight = week.volume > 0
      ? Math.max(2, (week.volume / maximum) * chartHeight)
      : 0;

    const x = paddingX + index * slotWidth +
      (slotWidth - barWidth) / 2;

    const y = height - paddingBottom - barHeight;

    const rect = document.createElementNS(svgNS, "rect");
    rect.setAttribute("x", x);
    rect.setAttribute("y", y);
    rect.setAttribute("width", barWidth);
    rect.setAttribute("height", barHeight);
    rect.setAttribute("rx", "4");
    rect.setAttribute("class", "progress-volume-bar");

    const title = document.createElementNS(svgNS, "title");
    title.textContent =
      `${formatVolume(week.volume)} for week of ${week.date}`;

    rect.appendChild(title);
    svg.appendChild(rect);

    const label = document.createElementNS(svgNS, "text");
    label.setAttribute("x", x + barWidth / 2);
    label.setAttribute("y", height - 9);
    label.setAttribute("text-anchor", "middle");
    label.setAttribute("class", "progress-volume-label");
    label.textContent = new Date(`${week.date}T12:00:00`)
      .toLocaleDateString(undefined, {
        month: "numeric",
        day: "numeric"
      });

    svg.appendChild(label);
  });

  wrapper.appendChild(svg);
  return wrapper;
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
