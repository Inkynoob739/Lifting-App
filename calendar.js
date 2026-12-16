export function renderCalendar() {
  const container = document.getElementById("calendar-content");
  if (!container) return;
  container.innerHTML = `
    <div class="feature-placeholder">
      <svg class="placeholder-icon" aria-hidden="true"><use href="./icons/ui-icons.svg?v=0.2.5.2#calendar"></use></svg>
      <h3>Calendar is under development</h3>
      <p>Your workout schedule and training history will live here.</p>
    </div>
  `;
}
