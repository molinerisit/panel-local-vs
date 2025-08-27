// renderer/js/sidebar-toggle.js
document.addEventListener("DOMContentLoaded", () => {
  const container = document.querySelector(".container");
  const toggleBtn = document.getElementById("toggle-sidebar-btn");
  const toggleIcon = document.getElementById("toggle-icon");

  if (!toggleBtn || !toggleIcon) return;

  toggleBtn.addEventListener("click", () => {
    container.classList.toggle("sidebar-collapsed");
  });

  // 🔑 Inicialización del ícono según estado actual
  if (container.classList.contains("sidebar-collapsed")) {
    toggleIcon.textContent = "▶";
  } else {
    toggleIcon.textContent = "◀";
  }
});
