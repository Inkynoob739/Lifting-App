export function renderCalendar() {
  const container = document.getElementById("calendar-content");
  if (!container) return;
  container.innerHTML = `
    <div class="feature-placeholder">
      <div class="placeholder-icon" aria-hidden="true">▦</div>
      <h3>Calendar is under development</h3>
      <p>Your workout schedule and training history will live here.</p>
    </div>
  `;
}
