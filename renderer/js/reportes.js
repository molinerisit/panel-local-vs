document.addEventListener("DOMContentLoaded", () => {
  // --- Referencias a Elementos del DOM ---
  const filtroFecha = document.getElementById("filtro-fecha");
  const busquedaInput = document.getElementById("busqueda-producto");
  const btnAplicarFiltros = document.getElementById("btn-aplicar-filtros");
  const tablaBody = document.querySelector("#ventas-table tbody");
  const totalVentasDisplay = document.getElementById("total-ventas");
  const cantidadVentasDisplay = document.getElementById("cantidad-ventas");

  // --- Funciones Auxiliares ---
  const formatCurrency = (numero) => {
    const num = numero || 0;
    return num.toLocaleString("es-AR", {
      style: "currency",
      currency: "ARS",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return (
      date.toLocaleString("es-AR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }) + " hs"
    );
  };

  // --- Funciones Principales ---
  const cargarVentas = async () => {
    const filtros = {
      fecha: filtroFecha.value,
      busqueda: busquedaInput.value.trim(),
    };

    try {
      const ventas = await window.electronAPI.invoke("get-ventas", filtros);

      if (!Array.isArray(ventas)) {
        console.error(
          "Se esperaba un array de ventas, pero se recibió:",
          ventas
        );
        tablaBody.innerHTML =
          '<tr><td colspan="11" class="error-cell">Error: formato de datos incorrecto.</td></tr>';
        actualizarResumen([]);
        return;
      }

      renderizarTabla(ventas);
      actualizarResumen(ventas);
    } catch (error) {
      console.error("Error al cargar las ventas:", error);
      tablaBody.innerHTML = `<tr><td colspan="11" class="error-cell">Hubo un error al cargar las ventas.</td></tr>`;
    }
  };

  const renderizarTabla = (ventas) => {
    tablaBody.innerHTML = "";

    if (ventas.length === 0) {
      tablaBody.innerHTML =
        '<tr><td colspan="11" class="empty-cell">No se encontraron ventas con estos filtros.</td></tr>';
      return;
    }

    ventas.forEach((venta) => {
      const row = document.createElement("tr");

      const nombreCliente = venta.Cliente?.nombre
        ? `${venta.Cliente.nombre} ${venta.Cliente.apellido || ""}`
        : venta.dniCliente || "Consumidor Final";

      // 👇 --- LA SOLUCIÓN ESTÁ AQUÍ --- 👇
      // 1. Aseguramos que 'detallesParaRenderizar' sea siempre un array.
      // Si venta.detalles existe y no es un array, lo convertimos en un array de un solo elemento.
      // Si no existe, usamos un array vacío.
      let detallesParaRenderizar = [];
      if (venta.detalles) {
        detallesParaRenderizar = Array.isArray(venta.detalles)
          ? venta.detalles
          : [venta.detalles];
      }

      // 2. Ahora podemos usar .map() y .reduce() de forma segura.
      const detallesHtml =
        detallesParaRenderizar.length > 0
          ? `<table class="tabla-anidada">
                        <thead>
                            <tr><th>Producto</th><th>Cant.</th><th>P. Unit.</th><th>Subtotal</th></tr>
                        </thead>
                        <tbody>
                            ${detallesParaRenderizar
                              .map(
                                (d) => `
                                <tr>
                                    <td>${d.nombreProducto || "N/A"}</td>
                                    <td>${d.cantidad}</td>
                                    <td>${formatCurrency(d.precioUnitario)}</td>
                                    <td>${formatCurrency(d.subtotal)}</td>
                                </tr>`
                              )
                              .join("")}
                        </tbody>
                   </table>`
          : "<span>Sin detalles</span>";

      const subtotal = detallesParaRenderizar.reduce(
        (acc, item) => acc + (item.subtotal || 0),
        0
      );

      row.innerHTML = `
                <td>${venta.id}</td>
                <td>${formatDateTime(venta.createdAt)}</td>
                <td>${nombreCliente}</td>
                <td>${venta.metodoPago}</td>
                <td>${formatCurrency(subtotal)}</td>
                <td class="valor-negativo">${formatCurrency(
                  -venta.montoDescuento
                )}</td>
                <td class="valor-positivo">${formatCurrency(venta.recargo)}</td>
                <td class="col-total">${formatCurrency(venta.total)}</td>
                <td>${
                  venta.metodoPago === "Efectivo"
                    ? formatCurrency(venta.montoPagado)
                    : "N/A"
                }</td>
                <td>${
                  venta.metodoPago === "Efectivo"
                    ? formatCurrency(venta.vuelto)
                    : "N/A"
                }</td>
                <td class="col-detalles">${detallesHtml}</td>
            `;
      tablaBody.appendChild(row);
    });
  };

  const actualizarResumen = (ventas) => {
    const totalGeneral = ventas.reduce((acc, venta) => acc + venta.total, 0);
    totalVentasDisplay.textContent = formatCurrency(totalGeneral);
    cantidadVentasDisplay.textContent = ventas.length;
  };

  // --- EVENT LISTENERS ---
  cargarVentas();
  btnAplicarFiltros.addEventListener("click", cargarVentas);
  busquedaInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      cargarVentas();
    }
  });
  filtroFecha.addEventListener("change", cargarVentas);
});
