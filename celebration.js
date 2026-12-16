const CONFETTI_COLORS = ["#60a5fa", "#34d399", "#fbbf24", "#f472b6", "#a78bfa", "#fb923c", "#f8fafc"];

export function celebrateWorkout(isFullyComplete = true, container = null) {
  playFanfare();
  try {
    if (typeof navigator.vibrate === "function") navigator.vibrate([45, 35, 65, 35, 110]);
  } catch {}

  const existing = document.querySelector(".workout-celebration");
  if (existing) existing.remove();

  const layer = document.createElement("div");
  const inline = !!container;
  layer.className = inline ? "workout-celebration workout-celebration-inline" : "workout-celebration";
  layer.setAttribute("aria-hidden", "true");
  if (!inline) {
    layer.setAttribute("role", "status");
    layer.setAttribute("aria-live", "polite");
    layer.innerHTML = `
      <div class="workout-celebration-copy">
        <span class="celebration-emoji" aria-hidden="true">🏆</span>
        <h2>${isFullyComplete ? "WORKOUT COMPLETE!" : "SESSION WRAPPED UP!"}</h2>
        <p>${isFullyComplete ? "Great work. You showed up and got it done." : "Nice work putting in the effort today."}</p>
      </div>`;
  }

  for (let i = 0; i < 54; i++) {
    const piece = document.createElement("span");
    piece.className = "workout-confetti";
    piece.style.setProperty("--confetti-left", Math.random() * 100 + "%");
    piece.style.setProperty("--confetti-color", CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
    piece.style.setProperty("--confetti-duration", (1.65 + Math.random() * 1.1) + "s");
    piece.style.setProperty("--confetti-delay", (Math.random() * 0.42) + "s");
    piece.style.setProperty("--confetti-drift", (Math.random() * 180 - 90) + "px");
    piece.style.setProperty("--confetti-spin", (Math.random() * 900 - 450) + "deg");
    layer.appendChild(piece);
  }
  (container || document.body).appendChild(layer);
  window.setTimeout(() => layer.remove(), 3200);
}

function playFanfare() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    const context = new AudioContextClass();
    const now = context.currentTime;
    const notes = [
      { frequency: 523.25, at: 0, length: 0.16 },
      { frequency: 659.25, at: 0.14, length: 0.16 },
      { frequency: 783.99, at: 0.28, length: 0.18 },
      { frequency: 1046.5, at: 0.46, length: 0.34 },
      { frequency: 783.99, at: 0.82, length: 0.14 },
      { frequency: 1046.5, at: 0.96, length: 0.42 }
    ];
    const master = context.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.075, now + 0.035);
    master.gain.setValueAtTime(0.075, now + 1.12);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
    master.connect(context.destination);

    notes.forEach(note => {
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(note.frequency, now + note.at);
      envelope.gain.setValueAtTime(0.0001, now + note.at);
      envelope.gain.exponentialRampToValueAtTime(0.52, now + note.at + 0.025);
      envelope.gain.setValueAtTime(0.52, now + note.at + note.length * 0.65);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + note.at + note.length);
      oscillator.connect(envelope);
      envelope.connect(master);
      oscillator.start(now + note.at);
      oscillator.stop(now + note.at + note.length + 0.02);
    });
    window.setTimeout(() => context.close().catch(() => {}), 1900);
  } catch (error) {
    console.warn("Workout fanfare could not play:", error);
  }
}
