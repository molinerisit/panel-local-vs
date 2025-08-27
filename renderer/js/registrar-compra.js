document.addEventListener("DOMContentLoaded", () => {
  // --- 1. REFERENCIAS A ELEMENTOS DEL DOM ---
  const proveedorSelect = document.getElementById("proveedor-select");
  const nroFacturaInput = document.getElementById("nro-factura-input");
  const fechaDisplay = document.getElementById("fecha-display");
  const productoSearchInput = document.getElementById("producto-search-input");
  const suggestionsContainer = document.getElementById("search-suggestions");
  const compraTableBody = document.getElementById("compra-table-body");
  const btnRegistrarCompra = document.getElementById("btn-registrar-compra");
  const toastNotification = document.getElementById("toast-notification");
  const subtotalDisplay = document.getElementById("subtotal-display");
  const descuentoInput = document.getElementById("descuento-input");
  const recargoInput = document.getElementById("recargo-input");
  const totalCompraDisplay = document.getElementById("total-compra-display");
  const metodoPagoSelect = document.getElementById("metodo-pago-select");
  const montoAbonadoInput = document.getElementById("monto-abonado-input");
  const saldoPendienteDisplay = document.getElementById(
    "saldo-pendiente-display"
  );

  // --- 2. ESTADO GLOBAL ---
  let compraActual = [];
  let todosLosProductos = [];
  let UsuarioActivo = null;
  let toastTimeout;

  // --- 3. FUNCIONES DE UI Y UTILIDADES ---
  const formatCurrency = (n) =>
    (n || 0).toLocaleString("es-AR", { style: "currency", currency: "ARS" });

  const showToast = (message, type = "success") => {
    if (!toastNotification) return;
    clearTimeout(toastTimeout);
    toastNotification.textContent = message;
    toastNotification.className = "toast";
    toastNotification.classList.add(type, "visible");
    toastTimeout = setTimeout(() => {
      toastNotification.classList.remove("visible");
    }, 3000);
  };

  const toggleButtonLoading = (isLoading) => {
    btnRegistrarCompra.disabled = isLoading;
    btnRegistrarCompra.textContent = isLoading
      ? "Procesando..."
      : "Finalizar y Cargar Stock";
  };

  // --- 4. LÓGICA DE CÁLCULO Y RENDERIZADO ---

  // Función separada para actualizar los totales de la página
  const actualizarTotalesGenerales = () => {
    const subtotalGeneral = compraActual.reduce(
      (acc, item) => acc + (item.subtotal || 0),
      0
    );
    const descuento = parseFloat(descuentoInput.value) || 0;
    const recargo = parseFloat(recargoInput.value) || 0;
    const totalFinal = subtotalGeneral - descuento + recargo;
    const montoAbonado = parseFloat(montoAbonadoInput.value) || 0;

    subtotalDisplay.textContent = formatCurrency(subtotalGeneral);
    totalCompraDisplay.textContent = formatCurrency(totalFinal);
    saldoPendienteDisplay.textContent = formatCurrency(
      totalFinal - montoAbonado
    );
  };

  // La función de renderizado principal, se usa solo al añadir o quitar filas
  const renderizarTabla = () => {
    compraTableBody.innerHTML = "";
    compraActual.forEach((item, index) => {
      const row = document.createElement("tr");
      row.dataset.index = index;

      const variacion = item.costoUnitario - item.precioCompra;
      const porcVariacion =
        item.precioCompra > 0 ? (variacion / item.precioCompra) * 100 : 0;
      const margenNuevo =
        item.nuevoPrecioVenta > 0 && item.costoUnitario > 0
          ? ((item.nuevoPrecioVenta - item.costoUnitario) /
              item.nuevoPrecioVenta) *
            100
          : 0;

      row.innerHTML = `
                <td>${item.nombre}</td>
                <td><input type="number" class="input-calc" name="cantidad" value="${
                  item.cantidad
                }" step="any"></td>
                <td><input type="number" class="input-calc" name="costoUnitario" value="${item.costoUnitario.toFixed(
                  2
                )}" step="0.01"></td>
                <td><input type="number" class="input-calc subtotal-input" name="subtotal" value="${item.subtotal.toFixed(
                  2
                )}" step="0.01"></td>
                <td>${formatCurrency(item.precioCompra)}</td>
                <td class="${
                  porcVariacion > 0
                    ? "variacion-positiva"
                    : porcVariacion < 0
                    ? "variacion-negativa"
                    : ""
                }">${porcVariacion.toFixed(0)}%</td>
                <td>${formatCurrency(item.precioVenta)}</td>
                <td>${item.margenActual.toFixed(0)}%</td>
                <td>
                    <div class="input-group-venta">
                        <input type="number" class="input-calc" name="nuevoPrecioVenta" value="${item.nuevoPrecioVenta.toFixed(
                          2
                        )}" step="0.01">
                        <input type="checkbox" class="actualizar-precio-check" ${
                          item.actualizarPrecioVenta ? "checked" : ""
                        }>
                    </div>
                </td>
                <td class="${
                  margenNuevo < item.margenActual ? "margen-bajo" : ""
                }">${margenNuevo.toFixed(0)}%</td>
                <td><button class="btn-remove-item btn btn-danger btn-sm" title="Quitar">X</button></td>
            `;
      compraTableBody.appendChild(row);
    });
    actualizarTotalesGenerales();
  };

  const añadirProductoACompra = (producto) => {
    if (compraActual.some((p) => p.productoId === producto.id)) {
      showToast("El producto ya está en la lista de compra.", "error");
      return;
    }
    const precioCompra = producto.precioCompra || 0;
    const precioVenta = producto.precioVenta || 0;
    const margenActual =
      precioVenta > 0 && precioCompra > 0
        ? ((precioVenta - precioCompra) / precioVenta) * 100
        : 0;
    compraActual.push({
      productoId: producto.id,
      nombre: producto.nombre,
      precioCompra: precioCompra,
      precioVenta: precioVenta,
      margenActual: margenActual,
      cantidad: 1,
      costoUnitario: precioCompra,
      subtotal: precioCompra,
      nuevoPrecioVenta: precioVenta,
      actualizarPrecioVenta: true,
    });
    renderizarTabla();
    productoSearchInput.value = "";
    suggestionsContainer.innerHTML = "";
    productoSearchInput.focus();
  };

  const mostrarSugerencias = (texto) => {
    suggestionsContainer.innerHTML = "";
    if (!texto) return;
    const filtrados = todosLosProductos
      .filter((p) => p.nombre.toLowerCase().includes(texto.toLowerCase()))
      .slice(0, 5);
    filtrados.forEach((p) => {
      const div = document.createElement("div");
      div.className = "suggestion-item";
      div.textContent = p.nombre;
      div.addEventListener("click", () => {
        añadirProductoACompra(p);
      });
      suggestionsContainer.appendChild(div);
    });
  };

  // --- 5. INICIALIZACIÓN Y EVENTOS ---
  const inicializar = async () => {
    fechaDisplay.value = new Date().toLocaleDateString("es-AR");
    const sessionData = window.APP_SESSION || {};
    UsuarioActivo = sessionData.user;
    if (!UsuarioActivo) {
      showToast("Error de sesión. No se puede continuar.", "error");
      btnRegistrarCompra.disabled = true;
      return;
    }
    try {
      const proveedores = await window.electronAPI.invoke("get-proveedores");
      proveedorSelect.innerHTML =
        '<option value="">-- Seleccione un Proveedor --</option>';
      proveedores.forEach((p) => {
        proveedorSelect.innerHTML += `<option value="${p.id}">${p.nombreEmpresa}</option>`;
      });
      todosLosProductos = await window.electronAPI.invoke("get-productos");
    } catch (error) {
      showToast("Error al cargar datos iniciales.", "error");
      console.error(error);
    }
  };

  productoSearchInput.addEventListener("keydown", async (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const texto = productoSearchInput.value.trim();
      if (!texto) return;
      const producto = await window.electronAPI.invoke(
        "busqueda-inteligente",
        texto
      );
      if (producto) {
        añadirProductoACompra(producto);
      } else {
        showToast("Producto no encontrado", "error");
      }
    }
  });

  productoSearchInput.addEventListener("input", () => {
    mostrarSugerencias(productoSearchInput.value);
  });

  // EVENTO CENTRAL REESCRITO PARA NO PERDER EL FOCO
  compraTableBody.addEventListener("input", (e) => {
    const target = e.target;
    const row = target.closest("tr");
    if (!row) return;

    const index = parseInt(row.dataset.index, 10);
    const item = compraActual[index];
    if (!item) return;

    if (target.classList.contains("input-calc")) {
      const name = target.name;
      const value = parseFloat(target.value) || 0;
      item[name] = value;

      if (name === "cantidad" || name === "costoUnitario") {
        item.subtotal = item.cantidad * item.costoUnitario;
        row.querySelector('[name="subtotal"]').value = item.subtotal.toFixed(2);
      } else if (name === "subtotal") {
        if (item.cantidad > 0) {
          item.costoUnitario = item.subtotal / item.cantidad;
          row.querySelector('[name="costoUnitario"]').value =
            item.costoUnitario.toFixed(2);
        }
      }

      if (name === "costoUnitario" || name === "subtotal") {
        if (item.margenActual > 0 && item.margenActual < 100) {
          const margenDecimalInverso = 1 - item.margenActual / 100;
          item.nuevoPrecioVenta = item.costoUnitario / margenDecimalInverso;
        } else {
          item.nuevoPrecioVenta = item.costoUnitario;
        }
        row.querySelector('[name="nuevoPrecioVenta"]').value =
          item.nuevoPrecioVenta.toFixed(2);
      }
      actualizarTotalesGenerales();
    }

    if (target.classList.contains("actualizar-precio-check")) {
      item.actualizarPrecioVenta = target.checked;
    }
  });

  [descuentoInput, recargoInput, montoAbonadoInput, metodoPagoSelect].forEach(
    (input) => {
      input.addEventListener("input", actualizarTotalesGenerales);
      input.addEventListener("change", actualizarTotalesGenerales);
    }
  );

  compraTableBody.addEventListener("click", (e) => {
    if (e.target.classList.contains("btn-remove-item")) {
      const rowIndex = e.target.closest("tr").dataset.index;
      compraActual.splice(rowIndex, 1);
      renderizarTabla();
    }
  });

  btnRegistrarCompra.addEventListener("click", async () => {
    if (!proveedorSelect.value) {
      showToast("Debe seleccionar un proveedor.", "error");
      return;
    }
    if (compraActual.length === 0) {
      showToast("Debe añadir al menos un producto a la compra.", "error");
      return;
    }
    toggleButtonLoading(true);
    const data = {
      proveedorId: proveedorSelect.value,
      nroFactura: nroFacturaInput.value.trim(),
      UsuarioId: UsuarioActivo.id,
      items: compraActual,
      pago: {
        descuento: descuentoInput.value,
        recargo: recargoInput.value,
        metodoPago: metodoPagoSelect.value,
        montoAbonado: montoAbonadoInput.value,
      },
    };
    try {
      const result = await window.electronAPI.invoke(
        "registrar-compra-producto",
        data
      );
      if (result.success) {
        showToast(result.message);
        setTimeout(() => {
          window.location.href = "compras.html";
        }, 1500);
      } else {
        showToast(result.message, "error");
        toggleButtonLoading(false);
      }
    } catch (error) {
      showToast("Error crítico al registrar la compra.", "error");
      toggleButtonLoading(false);
      console.error(error);
    }
  });

  // --- ARRANQUE ---
  document.addEventListener("app-ready", inicializar);
});
