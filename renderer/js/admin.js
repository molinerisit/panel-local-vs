document.addEventListener("app-ready", () => {
  // --- 1. REFERENCIAS A ELEMENTOS DEL DOM ---
  const usersTableBody = document.querySelector("#users-table tbody");
  const userModal = document.getElementById("user-modal");
  const userForm = document.getElementById("user-form");
  const modalTitle = document.getElementById("modal-title");
  const userIdInput = document.getElementById("user-id");
  const nombreInput = document.getElementById("nombre");
  const passwordInput = document.getElementById("password");
  const rolSelect = document.getElementById("rol");
  const permisosContainer = document.getElementById("permisos-container");
  const permisosFieldset = document.getElementById("permisos-fieldset");
  const btnNuevoUsuario = document.getElementById("btn-nuevo-Usuario");
  const btnCancelarModal = document.getElementById("btn-cancelar");
  const facturacionToggle = document.getElementById("facturacion-toggle");
  const toastNotification = document.getElementById("toast-notification");
  const btnTestPrint = document.getElementById("btn-test-print"); // Referencia al botón de prueba

  // Referencias de Mercado Pago
  const mpForm = document.getElementById("mp-config-form");
  const accessTokenInput = document.getElementById("mp-access-token");
  const mpUserIdInput = document.getElementById("mp-user-id");
  const posIdInput = document.getElementById("mp-pos-id");
  const btnVerifyMP = document.getElementById("btn-verify-mp");

  // Resto de referencias
  const balanzaForm = document.getElementById("balanza-config-form"),
    balanzaPrefijo = document.getElementById("balanza-prefijo"),
    balanzaTipoValor = document.getElementById("balanza-tipo-valor"),
    balanzaValorDivisor = document.getElementById("balanza-valor-divisor"),
    balanzaCodigoInicio = document.getElementById("balanza-codigo-inicio"),
    balanzaCodigoLongitud = document.getElementById("balanza-codigo-longitud"),
    balanzaValorInicio = document.getElementById("balanza-valor-inicio"),
    balanzaValorLongitud = document.getElementById("balanza-valor-longitud"),
    visPrefijo = document.getElementById("vis-prefijo"),
    visCodigo = document.getElementById("vis-codigo"),
    visValor = document.getElementById("vis-valor");
     // --- AÑADIR ESTAS LÍNEAS ---
  const syncConfigForm = document.getElementById("sync-config-form");
  const syncApiUrlInput = document.getElementById("sync-api-url");
  const syncEnabledToggle = document.getElementById("sync-enabled-toggle");
  const subscriptionStatusDisplay = document.getElementById("subscription-status-display");
  // --- FIN DE LAS LÍNEAS A AÑADIR ---
    visResultado = document.getElementById("visualizador-resultado");
  const generalConfigForm = document.getElementById("general-config-form"),
    recargoCreditoInput = document.getElementById("recargo-credito"),
    descuentoEfectivoInput = document.getElementById("descuento-efectivo");
  const hardwareForm = document.getElementById("hardware-config-form"),
    scannerPortSelect = document.getElementById("scanner-port"),
    printerNameSelect = document.getElementById("printer-name"),
    btnRefreshPorts = document.getElementById("btn-refresh-ports");
  const businessInfoForm = document.getElementById("business-info-form"),
    businessNameInput = document.getElementById("business-name"),
    businessSloganInput = document.getElementById("business-slogan"),
    ticketFooterInput = document.getElementById("ticket-footer"),
    logoUploadInput = document.getElementById("logo-upload"),
    previewLogo = document.getElementById("preview-logo"),
    previewName = document.getElementById("preview-name"),
    previewSlogan = document.getElementById("preview-slogan"),
    previewFooter = document.getElementById("preview-footer");
  const empleadosContainer = document.getElementById("empleados-container"),
    btnNuevoEmpleado = document.getElementById("btn-nuevo-empleado"),
    empleadoModal = document.getElementById("empleado-modal"),
    empleadoModalTitle = document.getElementById("empleado-modal-title"),
    empleadoForm = document.getElementById("empleado-form"),
    empleadoIdInput = document.getElementById("empleado-id"),
    empleadoNombreInput = document.getElementById("empleado-nombre"),
    empleadoFuncionInput = document.getElementById("empleado-funcion"),
    empleadoSueldoInput = document.getElementById("empleado-sueldo"),
    btnCancelarEmpleado = document.getElementById("btn-cancelar-empleado");
  const gastosContainer = document.getElementById("gastos-fijos-container"),
    gastoForm = document.getElementById("gasto-fijo-form"),
    gastoNombreInput = document.getElementById("gasto-nombre"),
    gastoMontoInput = document.getElementById("gasto-monto");
  const afipForm = document.getElementById("afip-config-form"),
    afipCuitInput = document.getElementById("afip-cuit"),
    afipPtoVtaInput = document.getElementById("afip-pto-vta"),
    afipCertFileInput = document.getElementById("afip-cert-file"),
    afipKeyFileInput = document.getElementById("afip-key-file"),
    certFilePathDisplay = document.getElementById("cert-file-path"),
    keyFilePathDisplay = document.getElementById("key-file-path");
  const arqueoToggle = document.getElementById("arqueo-toggle"),
    horariosArqueoContainer = document.getElementById(
      "horarios-arqueo-container"
    ),
    arqueoConfigForm = document.getElementById("arqueo-config-form"),
    horarioAperturaT1Input = document.getElementById("horario-apertura-t1"),
    horarioCierreT1Input = document.getElementById("horario-cierre-t1"),
    horarioAperturaT2Input = document.getElementById("horario-apertura-t2"),
    horarioCierreT2Input = document.getElementById("horario-cierre-t2");
  const btnCopyCurl = document.getElementById("btn-copy-curl");

  // --- 2. ESTADO GLOBAL Y FUNCIONES DE UI ---
  let allModules = [],
    newLogoBase64 = null,
    toastTimeout;

  function showToast(message, type = "success") {
    if (!toastNotification) return;
    clearTimeout(toastTimeout);
    toastNotification.textContent = message;
    toastNotification.className = "toast";
    toastNotification.classList.add(type, "visible");
    toastTimeout = setTimeout(() => {
      toastNotification.classList.remove("visible");
    }, 3000);
  }

  // ✅ MEJORA: Se añade la función 'toggleButtonLoading' que faltaba.
  const toggleButtonLoading = (button, isLoading, originalText) => {
    if (button) {
      if (!button.dataset.originalText && originalText) {
        button.dataset.originalText = originalText;
      }
      button.disabled = isLoading;
      button.textContent = isLoading
        ? "Procesando..."
        : button.dataset.originalText || originalText;
    }
  };

  const closeModal = () => {
    if (userModal) userModal.classList.remove("visible");
  };

  const togglePermisosFieldset = () => {
    if (permisosFieldset)
      permisosFieldset.disabled = rolSelect.value === "administrador";
  };

  const openModal = (user = null) => {
    userForm.reset();
    if (user) {
      modalTitle.textContent = "Editar Usuario";
      userIdInput.value = user.id;
      nombreInput.value = user.nombre;
      rolSelect.value = user.rol;
      passwordInput.placeholder = "Dejar en blanco para no cambiar";
      const userPermissions =
        typeof user.permisos === "string"
          ? JSON.parse(user.permisos)
          : user.permisos || [];
      permisosContainer
        .querySelectorAll('input[type="checkbox"]')
        .forEach((c) => (c.checked = userPermissions.includes(c.value)));
    } else {
      modalTitle.textContent = "Nuevo Usuario";
      userIdInput.value = "";
      passwordInput.placeholder = "Contraseña obligatoria";
    }
    togglePermisosFieldset();
    userModal.classList.add("visible");
  };

  const openEmpleadoModal = (empleado = null) => {
    if (!empleadoForm) return;
    empleadoForm.reset();
    if (empleado) {
      empleadoModalTitle.textContent = "Editar Empleado";
      empleadoIdInput.value = empleado.id;
      empleadoNombreInput.value = empleado.nombre;
      empleadoFuncionInput.value = empleado.funcion;
      empleadoSueldoInput.value = empleado.sueldo;
    } else {
      empleadoModalTitle.textContent = "Nuevo Empleado";
      empleadoIdInput.value = "";
    }
    empleadoModal.classList.add("visible");
  };

  const closeEmpleadoModal = () => {
    if (empleadoModal) empleadoModal.classList.remove("visible");
  };

  function toggleArqueoFields() {
    if (!arqueoToggle || !horariosArqueoContainer) return;
    horariosArqueoContainer.style.display = arqueoToggle.checked
      ? "block"
      : "none";
  }

  // --- FUNCIONES DE CARGA ---
  const loadUsers = async () => {
    try {
      const users = await window.electronAPI.invoke("get-all-users");
      usersTableBody.innerHTML = "";
      users.forEach((user) => {
        const row = document.createElement("tr");
        row.innerHTML = `<td>${user.nombre}</td><td>${user.rol}</td><td class="acciones-btn"><button class="btn btn-info btn-edit" data-id="${user.id}">✏️</button><button class="btn btn-danger btn-eliminar" data-id="${user.id}">🗑️</button></td>`;
        usersTableBody.appendChild(row);
      });
    } catch (e) {
      console.error("Error al cargar Usuarios:", e);
    }
  };

 function toggleArqueoFields() {
    if (!arqueoToggle || !horariosArqueoContainer) return;
    horariosArqueoContainer.style.display = arqueoToggle.checked
      ? "block"
      : "none";
  }

  // --- AÑADIR ESTA FUNCIÓN ---
  function displaySubscriptionStatus(status) {
    if (!subscriptionStatusDisplay) return;

    if (!status) {
        subscriptionStatusDisplay.textContent = "Sincronización desactivada o sin información.";
        subscriptionStatusDisplay.className = "status-display";
        return;
    }

    // El objeto status tendrá una estructura como: { status: 'active', message: 'Activa hasta...' }
    subscriptionStatusDisplay.textContent = status.message || "Estado desconocido.";
    subscriptionStatusDisplay.className = 'status-display'; // Limpia clases previas
    
    // Aplicamos la clase de color correspondiente
    if (status.status === 'active') {
        subscriptionStatusDisplay.classList.add('active');
    } else if (status.status === 'warning') {
        subscriptionStatusDisplay.classList.add('warning');
    } else { // 'expired', 'disabled', o cualquier otro estado no activo
        subscriptionStatusDisplay.classList.add('error');
    }
  }
  // --- FIN DE LA FUNCIÓN A AÑADIR ---


  const loadModules = async () => {
    try {
      allModules = await window.electronAPI.invoke("get-app-modules");
      permisosContainer.innerHTML = "";
      allModules.forEach((module) => {
        const div = document.createElement("div");
        div.className = "permiso-item";
        div.innerHTML = `<input type="checkbox" id="permiso-${module.id}" value="${module.id}"><label for="permiso-${module.id}">${module.nombre}</label>`;
        permisosContainer.appendChild(div);
      });
    } catch (e) {
      console.error("Error al cargar módulos:", e);
    }
  };

  const loadAvailablePorts = async () => {
    try {
      const { serialPorts, printers } = await window.electronAPI.invoke(
        "get-available-ports"
      );
      const currentScanner = scannerPortSelect.value;
      const currentPrinter = printerNameSelect.value;
      scannerPortSelect.innerHTML =
        '<option value="">-- No seleccionado --</option>';
      printerNameSelect.innerHTML =
        '<option value="">-- No seleccionada --</option>';
      serialPorts.forEach((port) =>
        scannerPortSelect.add(new Option(port, port))
      );
      printers.forEach((printer) =>
        printerNameSelect.add(new Option(printer, printer))
      );
      scannerPortSelect.value = currentScanner;
      printerNameSelect.value = currentPrinter;
    } catch (e) {
      console.error("Error al cargar puertos y impresoras:", e);
    }
  };

  const loadEmpleados = async () => {
    try {
      const empleados = await window.electronAPI.invoke("get-empleados");
      empleadosContainer.innerHTML = "";
      if (empleados && empleados.length > 0) {
        empleados.forEach((emp) => {
          const card = document.createElement("div");
          card.className = "empleado-card";
          card.innerHTML = `<h4>${emp.nombre}</h4><p class="funcion">${
            emp.funcion || "Sin función"
          }</p><p class="sueldo">$${(emp.sueldo || 0).toFixed(
            2
          )}</p><div class="card-actions"><button class="btn btn-info btn-sm btn-edit-empleado" data-id="${
            emp.id
          }">Editar</button><button class="btn btn-danger btn-sm btn-delete-empleado" data-id="${
            emp.id
          }">Eliminar</button></div>`;
          empleadosContainer.appendChild(card);
        });
      }
    } catch (e) {
      console.error("Error al cargar empleados:", e);
    }
  };

  const loadGastosFijos = async () => {
    try {
      const gastos = await window.electronAPI.invoke("get-gastos-fijos");
      gastosContainer.innerHTML = "";
      if (gastos && gastos.length > 0) {
        gastos.forEach((gasto) => {
          const item = document.createElement("div");
          item.className = "gasto-item";
          item.innerHTML = `<span class="nombre">${
            gasto.nombre
          }</span><div class="d-flex align-items-center" style="gap: 5px;"><span class="monto">$${(
            gasto.monto || 0
          ).toFixed(
            2
          )}</span><button class="btn btn-danger btn-sm btn-delete-gasto" data-id="${
            gasto.id
          }">🗑️</button></div>`;
          gastosContainer.appendChild(item);
        });
      }
    } catch (e) {
      console.error("Error al cargar gastos:", e);
    }
  };

  const loadAdminConfig = async () => {
    try {
      const config = await window.electronAPI.invoke("get-admin-config");
      if (!config) return;

      if (facturacionToggle)
        facturacionToggle.checked = config.facturacion_activa || false;
      if (afipForm) {
        afipCuitInput.value = config.afip_cuit || "";
        afipPtoVtaInput.value = config.afip_pto_vta || "";
        certFilePathDisplay.textContent =
          config.afip_cert_path || "No seleccionado";
        keyFilePathDisplay.textContent =
          config.afip_key_path || "No seleccionado";
      }
      if (businessInfoForm) {
        businessNameInput.value = config.nombre_negocio || "";
        businessSloganInput.value = config.slogan_negocio || "";
        ticketFooterInput.value = config.footer_ticket || "";
        if (config.logo_url) {
          const logoSrc = `app:///${config.logo_url.replace(
            /\\/g,
            "/"
          )}?${new Date().getTime()}`;
          previewLogo.src = logoSrc;
          previewLogo.style.display = "block";
        } else {
          previewLogo.style.display = "none";
        }
      }
      if (hardwareForm) {
        scannerPortSelect.value = config.config_puerto_scanner || "";
        printerNameSelect.value = config.config_puerto_impresora || "";
      }
      if (mpForm) {
        accessTokenInput.value = config.mp_access_token || "";
        mpUserIdInput.value = config.mp_user_id || "";
        if (config.mp_pos_id) {
          posIdInput.innerHTML = `<option value="${config.mp_pos_id}">Guardado: ${config.mp_pos_id}</option>`;
          posIdInput.value = config.mp_pos_id;
        }
      }
      if (balanzaForm) {
        const bc = config.config_balanza || {};
        balanzaPrefijo.value = bc.prefijo || "20";
        balanzaTipoValor.value = bc.tipo_valor || "peso";
        balanzaValorDivisor.value = bc.valor_divisor || 1000;
        balanzaCodigoInicio.value = bc.codigo_inicio || 3;
        balanzaCodigoLongitud.value = bc.codigo_longitud || 5;
        balanzaValorInicio.value = bc.valor_inicio || 8;
        balanzaValorLongitud.value = bc.valor_longitud || 5;
      }
      if (generalConfigForm) {
        recargoCreditoInput.value = config.config_recargo_credito || 0;
        descuentoEfectivoInput.value = config.config_descuento_efectivo || 0;
      }
      if (arqueoToggle) {
        const arqueoConfig = config.config_arqueo_caja || {};
        arqueoToggle.checked = arqueoConfig.habilitado || false;
        const horarios = arqueoConfig.horarios || {};
        const turno1 = horarios.turno1 || {};
        const turno2 = horarios.turno2 || {};
        horarioAperturaT1Input.value = turno1.apertura || "";
        horarioCierreT1Input.value = turno1.cierre || "";
        horarioAperturaT2Input.value = turno2.apertura || "";
        horarioCierreT2Input.value = turno2.cierre || "";
        toggleArqueoFields();
      }

        // --- AÑADIR ESTE BLOQUE AL FINAL DE LA FUNCIÓN ---
      if (syncConfigForm) {
          syncEnabledToggle.checked = config.sync_enabled || false;
          // Si no hay URL guardada, ponemos la de por defecto.
          syncApiUrlInput.value = config.sync_api_url || 'https://servidor-api-ventasimple-production.up.railway.app';
          displaySubscriptionStatus(config.subscription_status); // Usamos la nueva función
      }
      
      updateTicketPreview();
      actualizarVisualizador();
    } catch (e) {
      console.error("Error al cargar config de admin:", e);
      showToast("No se pudo cargar la configuración guardada.", "error");
    }
  };

  const updateTicketPreview = () => {
    if (previewName)
      previewName.textContent = businessNameInput.value || "Nombre del Negocio";
    if (previewSlogan)
      previewSlogan.textContent =
        businessSloganInput.value || "Slogan del Negocio";
    if (previewFooter)
      previewFooter.textContent =
        ticketFooterInput.value || "¡Gracias por su compra!";
    if (previewLogo && previewLogo.src) previewLogo.style.display = "block";
  };

  const actualizarVisualizador = () => {
    const config = leerConfigBalanza();
    const codigoEjemplo = "12345";
    const valorEjemplo = config.tipo_valor === "peso" ? "01500" : "12550"; // 1.5kg o $125.50
    const digitoEjemplo = "7";
    const codigoCompleto = `${config.prefijo}${codigoEjemplo}${valorEjemplo}${digitoEjemplo}`;

    if (visPrefijo) visPrefijo.textContent = config.prefijo;
    if (visCodigo) visCodigo.textContent = "C".repeat(config.codigo_longitud);
    if (visValor) visValor.textContent = "V".repeat(config.valor_longitud);

    const resultado = `De un código como "${codigoCompleto}", se extraería:\nPLU: ${codigoCompleto.substring(
      config.codigo_inicio - 1,
      config.codigo_inicio - 1 + config.codigo_longitud
    )}\nValor: ${
      parseFloat(
        codigoCompleto.substring(
          config.valor_inicio - 1,
          config.valor_inicio - 1 + config.valor_longitud
        )
      ) / config.valor_divisor
    }`;
    if (visResultado) visResultado.textContent = resultado;
  };

  const leerConfigBalanza = () => {
    return {
      prefijo: balanzaPrefijo.value,
      tipo_valor: balanzaTipoValor.value,
      valor_divisor: parseInt(balanzaValorDivisor.value) || 1000,
      codigo_inicio: parseInt(balanzaCodigoInicio.value) || 3,
      codigo_longitud: parseInt(balanzaCodigoLongitud.value) || 5,
      valor_inicio: parseInt(balanzaValorInicio.value) || 8,
      valor_longitud: parseInt(balanzaValorLongitud.value) || 5,
    };
  };

  // --- 3. FUNCIÓN DE INICIALIZACIÓN Y EVENT LISTENERS ---
  async function init() {
    await Promise.all([
      loadUsers(),
      loadModules(),
      loadAvailablePorts(),
      loadEmpleados(),
      loadGastosFijos(),
    ]);
    await loadAdminConfig();

    // --- EVENT LISTENERS ---
    if (btnNuevoUsuario)
      btnNuevoUsuario.addEventListener("click", () => openModal());
    if (btnCancelarModal)
      btnCancelarModal.addEventListener("click", closeModal);
    if (rolSelect) rolSelect.addEventListener("change", togglePermisosFieldset);

    if (userForm) {
      userForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const permissions = [];
        if (rolSelect.value === "cajero") {
          permisosContainer
            .querySelectorAll("input:checked")
            .forEach((c) => permissions.push(c.value));
        }
        const data = {
          id: userIdInput.value || null,
          nombre: nombreInput.value,
          password: passwordInput.value,
          rol: rolSelect.value,
          permisos,
        };
        const result = await window.electronAPI.invoke("save-user", data);
        if (result.success) {
          showToast("Usuario guardado.");
          closeModal();
          loadUsers();
        } else {
          showToast(result.message, "error");
        }
      });
    }

    if (usersTableBody) {
      usersTableBody.addEventListener("click", async (e) => {
        const btn = e.target.closest("button");
        if (!btn) return;
        const id = btn.dataset.id;
        if (!id) return;
        if (btn.classList.contains("btn-edit")) {
          const user = await window.electronAPI.invoke("get-user-by-id", id);
          if (user) openModal(user);
          else showToast("No se encontró el usuario para editar.", "error");
        }
        if (btn.classList.contains("btn-eliminar")) {
          if (confirm("¿Estás seguro de que quieres eliminar este usuario?")) {
            const result = await window.electronAPI.invoke("delete-user", id);
            if (result.success) {
              showToast("Usuario eliminado.");
              loadUsers();
            } else {
              showToast(result.message, "error");
            }
          }
        }
      });
    }

    if (facturacionToggle) {
      facturacionToggle.addEventListener("change", async (e) => {
        const isEnabled = e.target.checked;
        const result = await window.electronAPI.invoke(
          "save-facturacion-status",
          isEnabled
        );
        if (result.success) showToast("Configuración del módulo guardada.");
        else {
          showToast(result.message, "error");
          e.target.checked = !isEnabled;
        }
      });
    }

    if (btnVerifyMP) {
      btnVerifyMP.addEventListener("click", async () => {
        const accessToken = accessTokenInput.value.trim();
        if (!accessToken) {
          return showToast("Por favor, ingresa el Access Token.", "error");
        }
        btnVerifyMP.disabled = true;
        btnVerifyMP.textContent = "Verificando...";
        try {
          const result = await window.electronAPI.invoke("get-mp-pos-list", {
            accessToken,
          });
          if (result.success) {
            posIdInput.innerHTML =
              '<option value="">-- Selecciona una caja --</option>';
            if (result.data && result.data.length > 0) {
              result.data.forEach((pos) => {
                if (pos.external_id) {
                  const option = document.createElement("option");
                  option.value = pos.external_id;
                  option.textContent = `${pos.name} (ID Externo: ${pos.external_id})`;
                  posIdInput.appendChild(option);
                }
              });
              showToast("Cajas cargadas exitosamente.", "success");
            } else {
              posIdInput.innerHTML =
                '<option value="">-- No se encontraron cajas --</option>';
              showToast(
                "No se encontraron Puntos de Venta (cajas) con ID Externo.",
                "info"
              );
            }
          } else {
            showToast(`Error: ${result.message}`, "error");
            posIdInput.innerHTML =
              '<option value="">-- Verificación fallida --</option>';
          }
        } catch (error) {
          showToast("Error de comunicación al verificar.", "error");
        } finally {
          btnVerifyMP.disabled = false;
          btnVerifyMP.textContent = "Verificar y Cargar Cajas";
        }
      });
    }

    if (mpForm) {
      mpForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const data = {
          accessToken: accessTokenInput.value.trim(),
          userId: mpUserIdInput.value.trim(),
          posId: posIdInput.value,
        };
        if (!data.posId) {
          return showToast(
            "Debes seleccionar una caja (Punto de Venta).",
            "error"
          );
        }
        const result = await window.electronAPI.invoke("save-mp-config", data);
        if (result.success) showToast("Configuración de MP guardada.");
        else showToast(result.message, "error");
      });
    }

    if (btnNuevoEmpleado)
      btnNuevoEmpleado.addEventListener("click", () => openEmpleadoModal());
    if (btnCancelarEmpleado)
      btnCancelarEmpleado.addEventListener("click", closeEmpleadoModal);

    if (empleadoForm) {
      empleadoForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const data = {
          id: empleadoIdInput.value || null,
          nombre: empleadoNombreInput.value,
          funcion: empleadoFuncionInput.value,
          sueldo: parseFloat(empleadoSueldoInput.value) || 0,
        };
        const result = await window.electronAPI.invoke("save-empleado", data);
        if (result.success) {
          showToast("Empleado guardado.");
          closeEmpleadoModal();
          loadEmpleados();
        } else {
          showToast(result.message, "error");
        }
      });
    }

    if (empleadosContainer) {
      empleadosContainer.addEventListener("click", async (e) => {
        const editBtn = e.target.closest(".btn-edit-empleado");
        const deleteBtn = e.target.closest(".btn-delete-empleado");
        if (editBtn) {
          const id = editBtn.dataset.id;
          const empleados = await window.electronAPI.invoke("get-empleados");
          const empleado = empleados.find((emp) => emp.id == id);
          if (empleado) openEmpleadoModal(empleado);
        }
        if (deleteBtn) {
          if (confirm("¿Estás seguro de que quieres eliminar este empleado?")) {
            const result = await window.electronAPI.invoke(
              "delete-empleado",
              deleteBtn.dataset.id
            );
            if (result.success) {
              showToast("Empleado eliminado.");
              loadEmpleados();
            } else {
              showToast(result.message, "error");
            }
          }
        }
      });
    }

    if (gastoForm) {
      gastoForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const data = {
          nombre: gastoNombreInput.value,
          monto: parseFloat(gastoMontoInput.value) || 0,
        };
        const result = await window.electronAPI.invoke("save-gasto-fijo", data);
        if (result.success) {
          showToast("Gasto guardado.");
          gastoForm.reset();
          loadGastosFijos();
        } else {
          showToast(result.message, "error");
        }
      });
    }

    if (gastosContainer) {
      gastosContainer.addEventListener("click", async (e) => {
        const deleteBtn = e.target.closest(".btn-delete-gasto");
        if (deleteBtn) {
          if (confirm("¿Estás seguro de que quieres eliminar este gasto?")) {
            const result = await window.electronAPI.invoke(
              "delete-gasto-fijo",
              deleteBtn.dataset.id
            );
            if (result.success) {
              showToast("Gasto eliminado.");
              loadGastosFijos();
            } else {
              showToast(result.message, "error");
            }
          }
        }
      });
    }

    if (afipForm) {
      afipCertFileInput.addEventListener("change", () => {
        if (afipCertFileInput.files.length > 0)
          certFilePathDisplay.textContent = afipCertFileInput.files[0].path;
      });
      afipKeyFileInput.addEventListener("change", () => {
        if (afipKeyFileInput.files.length > 0)
          keyFilePathDisplay.textContent = afipKeyFileInput.files[0].path;
      });
      afipForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const data = {
          cuit: afipCuitInput.value,
          ptoVta: afipPtoVtaInput.value,
          certPath:
            afipCertFileInput.files[0]?.path || certFilePathDisplay.textContent,
          keyPath:
            afipKeyFileInput.files[0]?.path || keyFilePathDisplay.textContent,
        };
        const result = await window.electronAPI.invoke(
          "save-afip-config",
          data
        );
        if (result.success) showToast("Configuración de AFIP guardada.");
        else showToast("Error: " + result.message, "error");
      });
    }

    if (hardwareForm) {
      btnRefreshPorts.addEventListener("click", loadAvailablePorts);
      hardwareForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const result = await window.electronAPI.invoke("save-hardware-config", {
          scannerPort: scannerPortSelect.value,
          printerName: printerNameSelect.value,
        });
        if (result.success) showToast("Configuración de hardware guardada.");
        else showToast("Error al guardar hardware.", "error");
      });
    }

    // ✅ MEJORA: Listener para el nuevo botón de prueba de impresión
    if (btnTestPrint) {
      btnTestPrint.addEventListener("click", async () => {
        const selectedPrinter = printerNameSelect.value;
        if (!selectedPrinter) {
          showToast(
            "Por favor, selecciona una impresora de la lista.",
            "error"
          );
          return;
        }
        toggleButtonLoading(btnTestPrint, true, "Imprimiendo...");
        try {
          const result = await window.electronAPI.invoke(
            "test-print",
            selectedPrinter
          );
          if (result.success) {
            showToast("Página de prueba enviada a la impresora.", "success");
          } else {
            showToast(`Error de impresión: ${result.message}`, "error");
          }
        } catch (error) {
          showToast("Error de comunicación al imprimir.", "error");
        } finally {
          toggleButtonLoading(btnTestPrint, false, "Imprimir Página de Prueba");
        }
      });
    }

    if (balanzaForm) {
      balanzaTipoValor.addEventListener("change", () => {
        balanzaValorDivisor.readOnly = balanzaTipoValor.value === "precio";
        balanzaValorDivisor.value =
          balanzaTipoValor.value === "peso" ? 1000 : 100;
        actualizarVisualizador();
      });
      const inputsBalanza = [
        balanzaPrefijo,
        balanzaCodigoInicio,
        balanzaCodigoLongitud,
        balanzaValorInicio,
        balanzaValorLongitud,
        balanzaValorDivisor,
      ];
      inputsBalanza.forEach((input) =>
        input.addEventListener("input", actualizarVisualizador)
      );
      balanzaForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const configData = leerConfigBalanza();
        const result = await window.electronAPI.invoke(
          "save-balanza-config",
          configData
        );
        if (result.success) showToast("Configuración de balanza guardada.");
        else showToast(result.message, "error");
      });
    }

    if (generalConfigForm) {
      generalConfigForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const data = {
          recargoCredito: recargoCreditoInput.value,
          descuentoEfectivo: descuentoEfectivoInput.value,
        };
        const result = await window.electronAPI.invoke(
          "save-general-config",
          data
        );
        if (result.success) showToast("Configuración general guardada.");
        else showToast(result.message, "error");
      });
    }

    if (businessInfoForm) {
      [businessNameInput, businessSloganInput, ticketFooterInput].forEach(
        (input) => input.addEventListener("input", updateTicketPreview)
      );
      logoUploadInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            newLogoBase64 = event.target.result;
            previewLogo.src = newLogoBase64;
            updateTicketPreview();
          };
          reader.readAsDataURL(file);
        }
      });
      businessInfoForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const data = {
          nombre: businessNameInput.value,
          slogan: businessSloganInput.value,
          footer: ticketFooterInput.value,
          logoBase64: newLogoBase64,
        };
        const result = await window.electronAPI.invoke(
          "save-business-info",
          data
        );
        if (result.success) {
          showToast("Información del negocio guardada.");
          const sidebarName = document.getElementById("sidebar-business-name");
          const sidebarLogo = document.getElementById("sidebar-logo");
          if (sidebarName) sidebarName.textContent = data.nombre;
          if (sidebarLogo && newLogoBase64) {
            sidebarLogo.src = newLogoBase64;
            sidebarLogo.style.display = "block";
          }
          newLogoBase64 = null;
          logoUploadInput.value = "";
        } else {
          showToast(result.message, "error");
        }
      });
    }

    if (btnCopyCurl) {
      btnCopyCurl.addEventListener("click", () => {
        const curlCommandCode = document.getElementById("curl-command");
        if (curlCommandCode) {
          navigator.clipboard
            .writeText(curlCommandCode.textContent)
            .then(() => showToast("Comando copiado."))
            .catch(() => showToast("No se pudo copiar.", "error"));
        }
      });
    }

    if (arqueoToggle)
      arqueoToggle.addEventListener("change", toggleArqueoFields);

// --- AÑADIR ESTE EVENT LISTENER ---
    if (syncConfigForm) {
      syncConfigForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const data = {
          sync_enabled: syncEnabledToggle.checked,
          sync_api_url: syncApiUrlInput.value.trim(),
        };
        // Llamamos al nuevo handler que creamos en el backend
        const result = await window.electronAPI.invoke("save-sync-config", data);
        if (result.success) {
          showToast("Configuración de sincronización guardada.");
        } else {
          showToast(result.message, "error");
        }
      });
    }
    // --- FIN DEL EVENT LISTENER A AÑADIR ---

    if (arqueoConfigForm) {
      arqueoConfigForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const configData = {
          habilitado: arqueoToggle.checked,
          horarios: {
            turno1: {
              apertura: horarioAperturaT1Input.value,
              cierre: horarioCierreT1Input.value,
            },
            turno2: {
              apertura: horarioAperturaT2Input.value,
              cierre: horarioCierreT2Input.value,
            },
          },
        };
        const result = await window.electronAPI.invoke(
          "save-arqueo-config",
          configData
        );
        if (result.success) showToast("Configuración de caja guardada.");
        else showToast(`Error: ${result.message}`, "error");
      });
    }
  }

  // --- ARRANQUE ---
  init();
});
