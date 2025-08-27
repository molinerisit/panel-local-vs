// renderer/js/subscription.js
(function () {
  const form = document.getElementById("sync-config-form");
  if (!form) return;

  const urlInput = document.getElementById("sync-api-url");
  const toggle = document.getElementById("sync-enabled-toggle");
  const display = document.getElementById("subscription-status-display");

  // Agregamos botón "Verificar ahora" al pie del form, sin romper tu HTML
  const actions = form.querySelector(".form-actions");
  const btnForce = document.createElement("button");
  btnForce.type = "button";
  btnForce.textContent = "Verificar ahora";
  btnForce.className = "btn btn-secundario";
  btnForce.style.marginLeft = "10px";
  actions.appendChild(btnForce);

  function renderStatus(data) {
    if (!data || !data.success) {
      display.textContent = "No disponible.";
      return;
    }
    const sub = data.subscription || data.last_status || null;
    if (!sub) {
      display.textContent = "Sin datos de suscripción.";
      return;
    }

    const plan = sub.plan || "-";
    const status = (sub.status || "inactive").toUpperCase();
    const days = typeof sub.days_left === "number" ? sub.days_left : (sub.daysLeft ?? "-");
    const exp  = sub.expires_at || sub.expiresAt || null;

    display.innerHTML = `
      <div style="display:grid; gap:6px;">
        <div><b>Estado:</b> ${status}</div>
        <div><b>Plan:</b> ${plan}</div>
        <div><b>Días restantes:</b> ${days}</div>
        <div><b>Vence:</b> ${exp ? new Date(exp).toLocaleString() : "-"}</div>
      </div>
    `;
  }

  async function load() {
    display.textContent = "Cargando...";
    try {
      const data = await window.electronAPI.invoke("get-subscription");
      if (data?.admin) {
        if (typeof data.admin.sync_enabled === "boolean") toggle.checked = data.admin.sync_enabled;
        if (data.admin.sync_api_url) urlInput.value = data.admin.sync_api_url;
      }
      renderStatus(data);
    } catch (e) {
      display.textContent = "Error al cargar.";
      console.error(e);
    }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    display.textContent = "Guardando...";
    try {
      const res = await window.electronAPI.invoke("save-sync-config", {
        apiUrl: urlInput.value.trim(),
        enabled: toggle.checked,
      });
      renderStatus(res);
      // toast simple
      window.electronAPI?.send?.("show-toast", null); // no hace nada si no está soportado
    } catch (e) {
      display.textContent = "Error guardando la configuración.";
      console.error(e);
    }
  });

  btnForce.addEventListener("click", async () => {
    display.textContent = "Verificando...";
    try {
      const res = await window.electronAPI.invoke("force-sync-now");
      renderStatus(res);
    } catch (e) {
      display.textContent = "Error al verificar.";
      console.error(e);
    }
  });

  load();
})();
