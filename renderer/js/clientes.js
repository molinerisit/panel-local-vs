// renderer/js/clientes.js (VERSIÓN FINAL CON NOTIFICACIONES NO BLOQUEANTES)
document.addEventListener("app-ready", () => { // Cambiado a app-ready por consistencia
  // --- REFERENCIAS ---
  const tablaBody = document.querySelector("#clientes-table tbody");
  const modal = document.getElementById("cliente-modal");
  const modalTitulo = document.getElementById("modal-titulo");
  const clienteForm = document.getElementById("cliente-form");
  const btnNuevoCliente = document.getElementById("btn-nuevo-cliente");
  const btnCancelarModal = document.getElementById("btn-cancelar-modal");
  const inputId = document.getElementById("cliente-id");
  const inputDni = document.getElementById("dni");
  const inputNombre = document.getElementById("nombre");
  const inputDescuento = document.getElementById("descuento");
  const toast = document.getElementById('toast-notification');
  let toastTimer;

  // --- FUNCIONES ---
  const showNotification = (message, type = "success") => {
    if (!toast) return;
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.className = 'toast';
    toast.classList.add(type);
    toast.classList.add('visible');
    toastTimer = setTimeout(() => {
        toast.classList.remove('visible');
    }, 3000);
  };

  const cerrarModal = () => {
    modal.classList.remove("visible");
  };

  const cargarClientes = async () => {
    try {
      const listaDeClientes = await window.electronAPI.invoke("get-clientes");
      if (!listaDeClientes || listaDeClientes.length === 0) {
        tablaBody.innerHTML =
          '<tr><td colspan="4" class="text-center">No se encontraron clientes.</td></tr>';
        return;
      }
      tablaBody.innerHTML = listaDeClientes
        .map(
          (c) => `
                <tr>
                    <td>${c.dni}</td>
                    <td>${c.nombre}</td>
                    <td>${c.descuento || 0}%</td>
                    <td class="acciones-btn">
                        <button class="btn-edit btn btn-info" data-id="${c.id}" title="Editar">✏️</button>
                        <button class="btn-delete btn btn-danger" data-id="${c.id}" title="Eliminar">🗑️</button>
                    </td>
                </tr>
            `
        )
        .join("");
    } catch (error) {
      console.error("Error al cargar clientes:", error);
      showNotification("No se pudieron cargar los clientes.", "error");
    }
  };

  const abrirModal = (cliente = null) => {
    clienteForm.reset();
    if (cliente) {
      modalTitulo.textContent = "Editar Cliente";
      inputId.value = cliente.id;
      inputDni.value = cliente.dni;
      inputNombre.value = cliente.nombre;
      inputDescuento.value = cliente.descuento || 0;
    } else {
      modalTitulo.textContent = "Nuevo Cliente";
      inputId.value = "";
    }
    modal.classList.add("visible");
  };

  // --- EVENT LISTENERS ---
  btnNuevoCliente.addEventListener("click", () => abrirModal());
  btnCancelarModal.addEventListener("click", cerrarModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) cerrarModal();
  });

  clienteForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btnGuardar = document.querySelector('#cliente-form + .modal-acciones button[type="submit"]');
    btnGuardar.disabled = true;

    const clienteData = {
      dni: inputDni.value.trim(),
      nombre: inputNombre.value.trim(),
      descuento: parseFloat(inputDescuento.value) || 0,
    };
    if (inputId.value) {
      clienteData.id = inputId.value;
    }

    try {
        const result = await window.electronAPI.invoke("guardar-cliente", clienteData);
        if (result.success) {
          showNotification("Cliente guardado con éxito.");
          cerrarModal();
          await cargarClientes();
        } else {
          showNotification(`Error al guardar: ${result.message}`, "error");
        }
    } catch (error) {
        showNotification("Ocurrió un error inesperado al guardar.", "error");
    } finally {
        btnGuardar.disabled = false;
    }
  });

  tablaBody.addEventListener("click", async (event) => {
    const target = event.target.closest("button");
    if (!target) return;

    const clienteId = target.dataset.id;
    if (!clienteId || clienteId === "null" || clienteId === "undefined") return;

    if (target.classList.contains("btn-edit")) {
      const clienteAEditar = await window.electronAPI.invoke("get-cliente-by-id", clienteId);
      if (clienteAEditar) abrirModal(clienteAEditar);
      else showNotification("No se encontró el cliente.", "error");
    }

    if (target.classList.contains("btn-delete")) {
      if (confirm("¿Estás seguro de que quieres eliminar este cliente?")) {
        target.disabled = true;
        try {
            const result = await window.electronAPI.invoke("eliminar-cliente", clienteId);
            if (result.success) {
              showNotification("Cliente eliminado.");
              await cargarClientes();
            } else {
              showNotification(`Error al eliminar: ${result.message}`, "error");
            }
        } catch(error) {
            showNotification("Ocurrió un error inesperado al eliminar.", "error");
        } finally {
            target.disabled = false;
        }
      }
    }
  });

  // --- ARRANQUE ---
  cargarClientes();
});