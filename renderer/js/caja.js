// renderer/js/caja.js (VERSIÓN FINAL CON TODAS LAS MEJORAS INTEGRADAS)

document.addEventListener("app-ready", () => {
  // --- 1. REFERENCIAS Y ESTADO ---
  const CajaState = {
    ventaActual: [],
    clienteActual: null,
    metodoPagoSeleccionado: null,
    ultimoReciboTexto: null,
    sesion: null,
    arqueoActual: null,
    barcodeBuffer: [],
    barcodeTimer: null,
    isRendering: false,
    ultimoMPPaymentId: null,
    ultimaExternalReference: null,
  };

  // Referencias a elementos del DOM (principales)
  const mainInput = document.getElementById("main-input");
  const tablaBody = document.getElementById("tabla-productos");
  const totalDisplay = document.getElementById("total-display");
  const itemsCountDisplay = document.getElementById("items-count-display");
  const subtotalDisplay = document.getElementById("subtotal-display");
  const descuentoDisplay = document.getElementById("descuento-display");
  const descuentoFila = document.querySelector(".descuento-fila");
  const descuentoEfectivoDisplay = document.getElementById(
    "descuento-efectivo-display"
  );
  const descuentoEfectivoFila = document.querySelector(
    ".descuento-efectivo-fila"
  );
  const recargoDisplay = document.getElementById("recargo-display");
  const recargoFila = document.querySelector(".recargo-fila");
  const dniInput = document.getElementById("dni-cliente");
  const btnBuscarCliente = document.getElementById("btn-buscar-cliente");
  const clienteInfo = document.getElementById("cliente-info");
  const paymentButtons = document.querySelectorAll(".payment-methods button");
  const efectivoArea = document.getElementById("efectivo-area");
  const montoPagadoInput = document.getElementById("monto-pagado");
  const vueltoDisplay = document.getElementById("vuelto-display");
  const btnRegistrarVenta = document.getElementById("registrar-venta-btn");
  const btnCancelarVenta = document.getElementById("cancelar-venta-btn");
  const btnImprimirTicket = document.getElementById("imprimir-ticket-btn");
  const generarFacturaCheckbox = document.getElementById(
    "generar-factura-check"
  );

  // Referencias a modales y notificaciones
  const modalContainer = document.getElementById("modal-container");
  const modalMessage = document.getElementById("modal-message");
  const modalAcceptBtn = document.getElementById("modal-accept-btn");
  const toastNotification = document.getElementById("toast-notification");
  const bloqueoSuperposicion = document.getElementById(
    "bloqueo-panel-superposicion"
  );

  // Referencias para el nuevo modal de venta exitosa
  const ventaExitosaModal = document.getElementById("venta-exitosa-modal");
  const exTotal = document.getElementById("ex-total");
  const exMetodoPago = document.getElementById("ex-metodo-pago");
  const resumenPagoMP = document.getElementById("resumen-pago-mp");
  const exMpId = document.getElementById("ex-mp-id");
  const exBtnImprimirMP = document.getElementById("ex-btn-imprimir-mp");
  const exBtnCerrar = document.getElementById("ex-btn-cerrar");

  // Referencias a modales de Arqueo
  const abrirCajaBtn = document.getElementById("abrir-caja-btn");
  const cerrarCajaBtn = document.getElementById("cerrar-caja-btn");
  const aperturaCajaModal = document.getElementById("apertura-caja-modal");
  const aperturaCajaForm = document.getElementById("apertura-caja-form");
  const montoInicialInput = document.getElementById("monto-inicial");
  const cancelarAperturaBtn = document.getElementById("cancelar-apertura-btn");
  const cierreCajaModal = document.getElementById("cierre-caja-modal");
  const resumenCierreCaja = document.getElementById("resumen-cierre-caja");
  const cierreCajaForm = document.getElementById("cierre-caja-form");
  const montoFinalRealInput = document.getElementById("monto-final-real");
  const observacionesCierreInput = document.getElementById(
    "observaciones-cierre"
  );
  const cancelarCierreBtn = document.getElementById("cancelar-cierre-btn");

  // --- 2. FUNCIONES DE UI Y AUXILIARES ---
  const formatCurrency = (value) =>
    (value || 0).toLocaleString("es-AR", {
      style: "currency",
      currency: "ARS",
    });

  const showErrorModal = (message) => {
    if (modalContainer) {
      modalMessage.textContent = message;
      modalContainer.classList.remove("oculto");
      modalAcceptBtn.focus();
    }
  };

  const hideErrorModal = () => {
    if (modalContainer) {
      modalContainer.classList.add("oculto");
      mainInput.focus();
    }
  };

  const showToast = (message, type = "success") => {
    if (toastNotification) {
      toastNotification.textContent = message;
      toastNotification.className = `toast ${type} visible`;
      setTimeout(() => {
        toastNotification.classList.remove("visible");
      }, 3000);
    }
  };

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

  const mostrarModalVentaExitosa = (result) => {
    if (!ventaExitosaModal) return;
    exTotal.textContent = formatCurrency(result.datosRecibo.total);
    exMetodoPago.textContent = result.datosRecibo.metodoPago;
    if (result.datosPagoMP) {
      exMpId.textContent = result.datosPagoMP.id;
      resumenPagoMP.classList.remove("oculto");
    } else {
      resumenPagoMP.classList.add("oculto");
    }
    ventaExitosaModal.classList.add("visible");
  };

  const bloquearUI = (mensaje) => {
    if (bloqueoSuperposicion) {
      bloqueoSuperposicion.querySelector("p").textContent = mensaje;
      bloqueoSuperposicion.classList.remove("oculto");
      mainInput.disabled = true;
      document
        .querySelectorAll(
          ".acciones-panel button, .venta-panel input, .venta-panel button"
        )
        .forEach((el) => {
          if (!el.closest(".arqueo-actions")) el.disabled = true;
        });
    }
  };

  const desbloquearUI = () => {
    if (bloqueoSuperposicion) {
      bloqueoSuperposicion.classList.add("oculto");
      mainInput.disabled = false;
      document
        .querySelectorAll(
          ".acciones-panel button, .venta-panel input, .venta-panel button"
        )
        .forEach((el) => (el.disabled = false));
      mainInput.focus();
    }
  };

  const actualizarEstadoVisualCaja = () => {
    const arqueoHabilitado =
      CajaState.sesion?.config?.config_arqueo_caja?.habilitado === true;
    if (!arqueoHabilitado) {
      if (abrirCajaBtn) abrirCajaBtn.classList.add("oculto");
      if (cerrarCajaBtn) cerrarCajaBtn.classList.add("oculto");
      desbloquearUI();
      return;
    }
    if (CajaState.arqueoActual) {
      if (abrirCajaBtn) abrirCajaBtn.classList.add("oculto");
      if (cerrarCajaBtn) cerrarCajaBtn.classList.remove("oculto");
      desbloquearUI();
    } else {
      if (abrirCajaBtn) abrirCajaBtn.classList.remove("oculto");
      if (cerrarCajaBtn) cerrarCajaBtn.classList.add("oculto");
      bloquearUI("Debes realizar la apertura de caja para comenzar a vender.");
    }
  };

  const actualizarCalculoVuelto = () => {
    if (CajaState.metodoPagoSeleccionado !== "Efectivo") {
      if (vueltoDisplay) vueltoDisplay.textContent = formatCurrency(0);
      return;
    }
    const totalString = totalDisplay.textContent || "$0";
    const totalNumerico =
      parseFloat(totalString.replace(/[^\d,]/g, "").replace(",", ".")) || 0;
    const pagado = parseFloat(montoPagadoInput.value) || 0;
    const vuelto = pagado > totalNumerico ? pagado - totalNumerico : 0;
    if (vueltoDisplay) vueltoDisplay.textContent = formatCurrency(vuelto);
  };

  // --- 3. LÓGICA DE NEGOCIO ---
  const renderizarVenta = () => {
    if (CajaState.isRendering) return;
    CajaState.isRendering = true;
    requestAnimationFrame(() => {
      if (!tablaBody) {
        CajaState.isRendering = false;
        return;
      }
      tablaBody.innerHTML = "";
      const totalItems = CajaState.ventaActual.reduce(
        (acc, item) => acc + item.cantidad,
        0
      );
      itemsCountDisplay.textContent = totalItems;
      let subtotal = 0;
      CajaState.ventaActual.forEach((item, index) => {
        const itemSubtotal = item.precioUnitario * item.cantidad;
        subtotal += itemSubtotal;
        const row = document.createElement("tr");
        const imagenSrc = item.producto?.imagen_url
          ? `app://${item.producto.imagen_url.replace(/\\/g, "/")}`
          : "app://images/logo.png";
        row.innerHTML = `<td><img src="${imagenSrc}" alt="${
          item.nombreProducto
        }" width="40" height="40" style="object-fit: cover; border-radius: 4px;" onerror="this.style.display='none';"></td><td>${
          item.nombreProducto
        }</td><td><input type="number" class="cantidad-input" value="${
          item.cantidad
        }" data-index="${index}" min="0.01" step="any" style="width: 70px;"></td><td>${formatCurrency(
          item.precioUnitario
        )}</td><td>${formatCurrency(
          itemSubtotal
        )}</td><td><button data-index="${index}" class="btn-delete-item" title="Quitar item">X</button></td>`;
        tablaBody.appendChild(row);
      });
      let descuentoCliente = 0;
      if (CajaState.clienteActual?.descuento > 0) {
        descuentoCliente = subtotal * (CajaState.clienteActual.descuento / 100);
        descuentoFila.classList.remove("oculto");
      } else {
        descuentoFila.classList.add("oculto");
      }
      let descuentoEfectivo = 0;
      if (
        CajaState.metodoPagoSeleccionado === "Efectivo" &&
        CajaState.sesion.config.config_descuento_efectivo > 0
      ) {
        const subtotalPostCliente = subtotal - descuentoCliente;
        descuentoEfectivo =
          subtotalPostCliente *
          (CajaState.sesion.config.config_descuento_efectivo / 100);
        descuentoEfectivoFila.classList.remove("oculto");
      } else {
        descuentoEfectivoFila.classList.add("oculto");
      }
      const totalDescuentos = descuentoCliente + descuentoEfectivo;
      let recargo = 0;
      if (
        CajaState.metodoPagoSeleccionado === "Crédito" &&
        CajaState.sesion.config.config_recargo_credito > 0
      ) {
        recargo =
          (subtotal - totalDescuentos) *
          (CajaState.sesion.config.config_recargo_credito / 100);
        recargoFila.classList.remove("oculto");
      } else {
        recargoFila.classList.add("oculto");
      }
      const total = subtotal - totalDescuentos + recargo;
      subtotalDisplay.textContent = formatCurrency(subtotal);
      descuentoDisplay.textContent = `-${formatCurrency(descuentoCliente)}`;
      descuentoEfectivoDisplay.textContent = `-${formatCurrency(
        descuentoEfectivo
      )}`;
      recargoDisplay.textContent = `+${formatCurrency(recargo)}`;
      totalDisplay.textContent = formatCurrency(total);
      actualizarCalculoVuelto();
      CajaState.isRendering = false;
    });
  };

  const agregarProductoALaVenta = (
    producto,
    cantidad = 1,
    precioOverride = null
  ) => {
    // ✅ MEJORA FINAL: Limpiar estado de la venta anterior al añadir el primer producto
    if (CajaState.ventaActual.length === 0) {
      CajaState.ultimoReciboTexto = null;
      CajaState.ultimoMPPaymentId = null;
      btnImprimirTicket.disabled = true;
    }
    if (!producto || (producto.id && !producto.activo)) {
      showErrorModal(
        `El producto "${producto.nombre}" no está activo o no existe.`
      );
      return;
    }
    const itemExistente = CajaState.ventaActual.find(
      (item) =>
        item.producto &&
        item.producto.id === producto.id &&
        precioOverride === null
    );
    if (itemExistente) {
      itemExistente.cantidad += cantidad;
    } else {
      CajaState.ventaActual.push({
        producto: producto,
        nombreProducto: producto.nombre,
        precioUnitario:
          precioOverride !== null ? precioOverride : producto.precioVenta,
        cantidad,
      });
    }
    renderizarVenta();
  };

  const agregarIngresoManual = (monto) => {
    // ✅ MEJORA FINAL: Limpiar estado de la venta anterior al añadir el primer producto
    if (CajaState.ventaActual.length === 0) {
      CajaState.ultimoReciboTexto = null;
      CajaState.ultimoMPPaymentId = null;
      btnImprimirTicket.disabled = true;
    }
    CajaState.ventaActual.push({
      producto: null,
      nombreProducto: "Ingreso Manual",
      precioUnitario: monto,
      cantidad: 1,
    });
    renderizarVenta();
  };

  const procesarEntrada = async (valor) => {
    if (!valor) return;
    try {
      const productoEncontrado = await window.electronAPI.invoke(
        "busqueda-inteligente",
        valor
      );
      if (productoEncontrado) {
        agregarProductoALaVenta(
          productoEncontrado,
          productoEncontrado.cantidad || 1,
          productoEncontrado.precioVenta
        );
      } else {
        const monto = parseFloat(valor);
        if (!isNaN(monto) && monto > 0) {
          agregarIngresoManual(monto);
        } else {
          showErrorModal(`Producto no encontrado para: "${valor}"`);
        }
      }
    } catch (error) {
      console.error("Error en procesarEntrada:", error);
      showErrorModal("Ocurrió un error al buscar el producto.");
    }
    mainInput.value = "";
  };

  const generarReciboTexto = (ventaId, datosRecibo) => {
    // ✅ CORRECCIÓN: Se asignan valores por defecto para evitar 'undefined'
    const {
      nombreNegocio = "Mi Negocio", // Valor por defecto si no está configurado
      sloganNegocio = "",
      footerTicket = "¡Gracias por su compra!",
    } = CajaState.sesion.config;

    const cajero = CajaState.sesion.user ? CajaState.sesion.user.nombre : "N/A";

    let texto = ""; // Empezamos con un string vacío

    if (nombreNegocio) texto += `${nombreNegocio}\n`;
    if (sloganNegocio) texto += `${sloganNegocio}\n`;

    texto += `--------------------------------\n`;
    texto += `COMPROBANTE NRO: ${String(ventaId).padStart(6, "0")}\n`;
    texto += `FECHA: ${new Date().toLocaleString("es-AR")}\n`;
    texto += `CAJERO: ${cajero}\n`;
    if (datosRecibo.dniCliente)
      texto += `CLIENTE DNI: ${datosRecibo.dniCliente}\n`;
    texto += `--------------------------------\n`;

    let subtotalRecibo = 0;
    datosRecibo.items.forEach((item) => {
      const nombre = item.nombreProducto.padEnd(20, " ").substring(0, 20);
      const subtotalItem = item.cantidad * item.precioUnitario;
      subtotalRecibo += subtotalItem;
      texto += `${nombre}\n ${item.cantidad} x ${formatCurrency(
        item.precioUnitario
      )} = ${formatCurrency(subtotalItem)}\n`;
    });

    texto += `--------------------------------\n`;
    texto += `SUBTOTAL: ${formatCurrency(subtotalRecibo)}\n`;
    if (datosRecibo.descuento > 0)
      texto += `DESCUENTO: -${formatCurrency(datosRecibo.descuento)}\n`;
    if (datosRecibo.recargo > 0)
      texto += `RECARGO: +${formatCurrency(datosRecibo.recargo)}\n`;
    texto += `TOTAL: ${formatCurrency(datosRecibo.total)}\n`;
    texto += `METODO PAGO: ${datosRecibo.metodoPago}\n`;
    if (datosRecibo.metodoPago === "Efectivo") {
      texto += `PAGA CON: ${formatCurrency(datosRecibo.montoPagado)}\n`;
      texto += `VUELTO: ${formatCurrency(datosRecibo.vuelto)}\n`;
    }

    // ✅ CORRECCIÓN: Se añade el footer solo si existe, y el punto final para el corte
    if (footerTicket) texto += `\n${footerTicket}\n`;
    texto += `\n.`; // Punto final para el corte de papel

    return texto;
  };

  // ✅ MEJORA FINAL: resetearVenta ya no deshabilita el botón de imprimir
  const resetearVenta = () => {
    CajaState.ventaActual = [];
    CajaState.metodoPagoSeleccionado = null;
    CajaState.clienteActual = null;
    CajaState.ultimaExternalReference = null;
    // NO se limpian: ultimoReciboTexto y ultimoMPPaymentId
    mainInput.value = "";
    dniInput.value = "";
    clienteInfo.textContent = "";
    montoPagadoInput.value = "";
    paymentButtons.forEach((btn) => btn.classList.remove("active"));
    efectivoArea.classList.add("oculto");
    btnRegistrarVenta.disabled = false;
    generarFacturaCheckbox.checked = false;
    toggleButtonLoading(btnRegistrarVenta, false, "Registrar Venta");
    renderizarVenta();
    mainInput.focus();
  };

  // --- 4. INICIALIZACIÓN DE LA PÁGINA ---
  const inicializarPagina = async () => {
    try {
      if (!window.APP_SESSION) {
        showErrorModal("Error crítico: La sesión no se ha cargado.");
        return bloquearUI("Error de sesión.");
      }
      CajaState.sesion = window.APP_SESSION;
      const configArqueo = CajaState.sesion.config.config_arqueo_caja;
      if (configArqueo && configArqueo.habilitado) {
        const estadoCaja = await window.electronAPI.invoke("get-estado-caja");
        if (estadoCaja.error) throw new Error(estadoCaja.error);
        CajaState.arqueoActual = estadoCaja.cajaAbierta;
      } else {
        CajaState.arqueoActual = true;
      }
      actualizarEstadoVisualCaja();
      resetearVenta();
    } catch (e) {
      console.error("Error fatal durante la inicialización de la caja:", e);
      showErrorModal(`Error crítico al iniciar: ${e.message}.`);
      bloquearUI("Error de inicialización.");
    }
  };

  // --- 5. EVENT LISTENERS ---

  // ✅ MEJORA FINAL: Listener de 'keydown' ahora maneja la tecla Enter en el modal de éxito
  document.addEventListener("keydown", (event) => {
    if (modalContainer && !modalContainer.classList.contains("oculto")) {
      if (event.key === "Enter") {
        event.preventDefault();
        modalAcceptBtn.click();
      }
      return;
    }
    if (ventaExitosaModal && ventaExitosaModal.classList.contains("visible")) {
      if (event.key === "Enter") {
        event.preventDefault();
        exBtnCerrar.click();
      }
      return;
    }
    let isHotkey = true;
    switch (event.key) {
      case ",":
        document.querySelector('button[data-metodo="Efectivo"]')?.click();
        break;
      case ".":
        document.querySelector('button[data-metodo="Débito"]')?.click();
        break;
      case "-":
        document.querySelector('button[data-metodo="Crédito"]')?.click();
        break;
      case "ArrowUp":
        document.querySelector('button[data-metodo="QR"]')?.click();
        break;
      case "ñ":
      case "Ñ":
        if (!btnRegistrarVenta.disabled) btnRegistrarVenta.click();
        break;
      case "{":
        if (!btnImprimirTicket.disabled) btnImprimirTicket.click();
        break;
      case "}":
        btnCancelarVenta.click();
        break;
      case "+":
      case "´":
        dniInput.focus();
        break;
      default:
        isHotkey = false;
        break;
    }
    if (isHotkey) {
      event.preventDefault();
      return;
    }
    const activeElement = document.activeElement;
    const isTypingInAnyInput =
      activeElement.tagName === "INPUT" || activeElement.tagName === "TEXTAREA";
    if (event.key === "Enter") {
      event.preventDefault();
      const mainInputValue = mainInput.value.trim();
      const barcodeValue = CajaState.barcodeBuffer.join("");
      if (activeElement.id === "main-input" && mainInputValue) {
        procesarEntrada(mainInputValue);
      } else if (activeElement.id === "monto-pagado") {
        btnRegistrarVenta.click();
      } else if (activeElement.id === "dni-cliente") {
        btnBuscarCliente.click();
      } else if (barcodeValue.length > 2) {
        procesarEntrada(barcodeValue);
      }
      CajaState.barcodeBuffer = [];
      clearTimeout(CajaState.barcodeTimer);
      return;
    }
    if (isTypingInAnyInput) return;
    if (event.key.length > 1) return;
    mainInput.focus();
    CajaState.barcodeBuffer.push(event.key);
    clearTimeout(CajaState.barcodeTimer);
    CajaState.barcodeTimer = setTimeout(() => {
      if (CajaState.barcodeBuffer.length > 2) {
        procesarEntrada(CajaState.barcodeBuffer.join(""));
      }
      CajaState.barcodeBuffer = [];
    }, 200);
  });

  modalAcceptBtn.addEventListener("click", hideErrorModal);

  btnBuscarCliente.addEventListener("click", async () => {
    const dni = dniInput.value.trim();
    if (!dni) {
      CajaState.clienteActual = null;
      clienteInfo.textContent = "";
      renderizarVenta();
      return;
    }
    toggleButtonLoading(btnBuscarCliente, true, "Buscar");
    try {
      const cliente = await window.electronAPI.invoke(
        "get-cliente-by-dni",
        dni
      );
      if (cliente) {
        CajaState.clienteActual = cliente;
        clienteInfo.textContent = `Cliente: ${cliente.nombre || dni} (${
          cliente.descuento || 0
        }% desc.)`;
      } else {
        CajaState.clienteActual = null;
        clienteInfo.textContent = `Cliente no encontrado: ${dni}`;
      }
    } catch (error) {
      console.error("Error buscando cliente:", error);
      showErrorModal("No se pudo buscar el cliente.");
      CajaState.clienteActual = null;
      clienteInfo.textContent = "";
    } finally {
      toggleButtonLoading(btnBuscarCliente, false, "Buscar");
      renderizarVenta();
    }
  });

  tablaBody.addEventListener("input", (event) => {
    if (event.target.classList.contains("cantidad-input")) {
      const index = parseInt(event.target.dataset.index, 10);
      const nuevaCantidad = parseFloat(event.target.value);
      if (!isNaN(nuevaCantidad) && nuevaCantidad >= 0) {
        if (nuevaCantidad === 0) {
          CajaState.ventaActual.splice(index, 1);
        } else {
          CajaState.ventaActual[index].cantidad = nuevaCantidad;
        }
      } else {
        event.target.value = CajaState.ventaActual[index].cantidad;
      }
      renderizarVenta();
    }
  });

  tablaBody.addEventListener("click", (event) => {
    if (event.target.classList.contains("btn-delete-item")) {
      const index = parseInt(event.target.dataset.index, 10);
      CajaState.ventaActual.splice(index, 1);
      renderizarVenta();
    }
  });

  paymentButtons.forEach((button) => {
    button.addEventListener("click", async () => {
      const metodo = button.dataset.metodo;
      if (metodo === "QR") {
        const totalString = totalDisplay.textContent || "$0";
        const cleanString = totalString.replace(/[^\d,]/g, "");
        const numericString = cleanString.replace(",", ".");
        const total = parseFloat(numericString) || 0;
        if (total <= 0) {
          showErrorModal("No hay un monto para cobrar.");
          return;
        }
        toggleButtonLoading(button, true, "QR");
        try {
          const result = await window.electronAPI.invoke("create-mp-order", {
            total,
          });
          if (result.success) {
            window.electronAPI.send("open-qr-modal", {
              total,
              externalReference: result.externalReference,
            });
          } else {
            showErrorModal(`Error MP: ${result.message}`);
          }
        } catch (error) {
          console.error("Error creando orden MP:", error);
          showErrorModal("Error de comunicación con Mercado Pago.");
        } finally {
          toggleButtonLoading(button, false, "QR");
        }
        return;
      }
      CajaState.metodoPagoSeleccionado = metodo;
      paymentButtons.forEach((btn) => btn.classList.remove("active"));
      button.classList.add("active");
      efectivoArea.classList.toggle("oculto", metodo !== "Efectivo");
      if (metodo === "Efectivo") montoPagadoInput.focus();
      renderizarVenta();
    });
  });

  montoPagadoInput.addEventListener("input", actualizarCalculoVuelto);
  btnCancelarVenta.addEventListener("click", resetearVenta);

  btnRegistrarVenta.addEventListener("click", async () => {
    if (CajaState.ventaActual.length === 0) {
      showErrorModal("No hay productos en la venta.");
      return;
    }
    if (!CajaState.metodoPagoSeleccionado) {
      showErrorModal("Por favor, selecciona un método de pago.");
      return;
    }

    const debeFacturar = generarFacturaCheckbox.checked;
    if (debeFacturar && !CajaState.clienteActual) {
      showErrorModal("Para generar una factura, debe asignar un cliente.");
      return;
    }

    toggleButtonLoading(btnRegistrarVenta, true, "Registrar Venta");
    const ventaData = {
      detalles: CajaState.ventaActual.map((item) => ({
        ProductoId: item.producto ? item.producto.id : null,
        cantidad: item.cantidad,
        precioUnitario: item.precioUnitario,
        nombreProducto: item.nombreProducto,
      })),
      metodoPago: CajaState.metodoPagoSeleccionado,
      ClienteId: CajaState.clienteActual ? CajaState.clienteActual.id : null,
      dniCliente: CajaState.clienteActual ? CajaState.clienteActual.dni : null,
      montoPagado: parseFloat(montoPagadoInput.value) || 0,
      UsuarioId: CajaState.sesion.user ? CajaState.sesion.user.id : null,
      externalReference: CajaState.ultimaExternalReference,
    };
    try {
      const result = debeFacturar
        ? await window.electronAPI.invoke(
            "registrar-venta-y-facturar",
            ventaData
          )
        : await window.electronAPI.invoke("registrar-venta", ventaData);

      if (result.success) {
        if (result.datosRecibo) {
          CajaState.ultimoReciboTexto = generarReciboTexto(
            result.ventaId,
            result.datosRecibo
          );
          btnImprimirTicket.disabled = false;
        }
        if (result.datosPagoMP) {
          CajaState.ultimoMPPaymentId = result.datosPagoMP.id;
        }

        btnRegistrarVenta.disabled = true; // Deshabilitamos el botón de registrar para evitar dobles ventas
        mostrarModalVentaExitosa(result);
      } else {
        showErrorModal(`Error: ${result.message}`);
        toggleButtonLoading(btnRegistrarVenta, false, "Registrar Venta");
      }
    } catch (error) {
      console.error("Fallo al registrar venta:", error);
      showErrorModal("Ocurrió un error crítico al registrar la venta.");
      toggleButtonLoading(btnRegistrarVenta, false, "Registrar Venta");
    }
  });

btnImprimirTicket.addEventListener("click", async () => {
  if (!CajaState.ultimoReciboTexto) {
    showErrorModal("No hay recibo para imprimir.");
    return;
  }

  const impresora = CajaState.sesion.config.config_puerto_impresora;
  if (!impresora) {
    showErrorModal("La impresora no está configurada.");
    return;
  }

  toggleButtonLoading(btnImprimirTicket, true, "Imprimiendo...");

  try {
    const result = await window.electronAPI.invoke("imprimir-ticket", {
      recibo: CajaState.ultimoReciboTexto,
      nombreImpresora: impresora,
    });

    if (result.success) {
      showToast("✅ Ticket enviado a la impresora.", "success");
    } else {
      showErrorModal(`Error de impresión: ${result.message}`);
    }
  } catch (error) {
    console.error("Fallo en imprimir-ticket:", error);
    showErrorModal("Ocurrió un error crítico con el sistema de impresión.");
  } finally {
    toggleButtonLoading(btnImprimirTicket, false, "Imprimir Ticket");
    mainInput.focus();
  }
});


  window.electronAPI.on("mp-payment-approved", (externalReference) => {
    showToast("✅ ¡Pago Aprobado! Registrando la venta...", "success");
    CajaState.metodoPagoSeleccionado = "QR";
    CajaState.ultimaExternalReference = externalReference;

    paymentButtons.forEach((btn) => btn.classList.remove("active"));
    const qrButton = document.querySelector('button[data-metodo="QR"]');
    if (qrButton) qrButton.classList.add("active");

    setTimeout(() => {
      btnRegistrarVenta.click();
    }, 300);
  });

  window.electronAPI.on("mp-payment-cancelled", () => {
    showErrorModal("El cobro con QR fue cancelado.");
    CajaState.metodoPagoSeleccionado = null;
    paymentButtons.forEach((btn) => btn.classList.remove("active"));
  });

  if (exBtnCerrar) {
    exBtnCerrar.addEventListener("click", () => {
      ventaExitosaModal.classList.remove("visible");
      resetearVenta();
    });
  }

  if (exBtnImprimirMP) {
    exBtnImprimirMP.addEventListener("click", async () => {
      if (!CajaState.ultimoMPPaymentId) return;
      toggleButtonLoading(exBtnImprimirMP, true, "Imprimiendo...");
      try {
        const result = await window.electronAPI.invoke(
          "imprimir-comprobante-mp",
          { paymentId: CajaState.ultimoMPPaymentId }
        );
        if (result.success) {
          showToast("Comprobante enviado a la impresora.", "success");
        } else {
          showErrorModal(`Error al imprimir: ${result.message}`);
        }
      } catch (error) {
        showErrorModal("Error de comunicación al imprimir el comprobante.");
      } finally {
        toggleButtonLoading(exBtnImprimirMP, false, "Imprimir Comprobante MP");
      }
    });
  }

  if (abrirCajaBtn) {
    abrirCajaBtn.addEventListener("click", () => {
      if (montoInicialInput) montoInicialInput.value = "";
      if (aperturaCajaModal) {
        aperturaCajaModal.classList.remove("oculto");
        montoInicialInput.focus();
      }
    });
  }

  if (cancelarAperturaBtn) {
    cancelarAperturaBtn.addEventListener("click", () => {
      if (aperturaCajaModal) aperturaCajaModal.classList.add("oculto");
    });
  }

  if (aperturaCajaForm) {
    aperturaCajaForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const montoInicial = parseFloat(montoInicialInput.value);
      if (isNaN(montoInicial) || montoInicial < 0) {
        showToast("Por favor, ingresa un monto inicial válido.", "error");
        return;
      }
      const result = await window.electronAPI.invoke("abrir-caja", {
        montoInicial,
        usuarioId: CajaState.sesion.user.id,
      });
      if (result.success) {
        CajaState.arqueoActual = result.arqueo;
        aperturaCajaModal.classList.add("oculto");
        actualizarEstadoVisualCaja();
        showToast("Caja abierta exitosamente.");
      } else {
        showErrorModal(result.message);
      }
    });
  }

  if (cancelarCierreBtn) {
    cancelarCierreBtn.addEventListener("click", () => {
      if (cierreCajaModal) cierreCajaModal.classList.add("oculto");
    });
  }

  if (cierreCajaForm) {
    cierreCajaForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const montoFinalReal = parseFloat(montoFinalRealInput.value);
      if (isNaN(montoFinalReal) || montoFinalReal < 0) {
        showToast(
          "Por favor, ingresa un monto final en efectivo válido.",
          "error"
        );
        return;
      }
      const result = await window.electronAPI.invoke("cerrar-caja", {
        arqueoId: CajaState.arqueoActual.id,
        montoFinalReal,
        observaciones: observacionesCierreInput.value.trim(),
      });
      if (result.success) {
        CajaState.arqueoActual = null;
        cierreCajaModal.classList.add("oculto");
        actualizarEstadoVisualCaja();
        showToast("Caja cerrada exitosamente.");
      } else {
        showErrorModal(result.message);
      }
    });
  }

  if (cerrarCajaBtn) {
    cerrarCajaBtn.addEventListener("click", async () => {
      if (!CajaState.arqueoActual) return;
      resumenCierreCaja.innerHTML = `<p>Calculando resumen...</p>`;
      montoFinalRealInput.value = "";
      observacionesCierreInput.value = "";
      cierreCajaModal.classList.remove("oculto");
      const result = await window.electronAPI.invoke(
        "get-resumen-cierre",
        CajaState.arqueoActual.id
      );
      if (result.success) {
        const { resumen } = result;
        resumenCierreCaja.innerHTML = `<p><strong>Monto Inicial:</strong> <span>${formatCurrency(
          resumen.montoInicial
        )}</span></p><p><strong>Ventas en Efectivo:</strong> <span>${formatCurrency(
          resumen.totalEfectivo
        )}</span></p><p><strong>Total Estimado en Caja:</strong> <span>${formatCurrency(
          resumen.montoEstimado
        )}</span></p><hr><p><strong>Ventas (Otros Métodos):</strong> <span>${formatCurrency(
          resumen.totalDebito + resumen.totalCredito + resumen.totalQR
        )}</span></p>`;
        montoFinalRealInput.value = resumen.montoEstimado.toFixed(2);
      } else {
        resumenCierreCaja.innerHTML = `<p style="color:red;">Error al calcular: ${result.message}</p>`;
      }
      montoFinalRealInput.focus();
    });
  }

  // --- ARRANQUE ---
  inicializarPagina();
});
