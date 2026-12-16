export function renderNutrition() {
  const container = document.getElementById("nutrition-content");
  if (!container) return;
  container.innerHTML = `
    <div class="feature-placeholder">
      <svg class="placeholder-icon" aria-hidden="true"><use href="./icons/ui-icons.svg?v=0.2.5.2#nutrition"></use></svg>
      <h3>Nutrition is under development</h3>
      <p>Nutrition tracking tools will be available here in a future update.</p>
    </div>
  `;
}
