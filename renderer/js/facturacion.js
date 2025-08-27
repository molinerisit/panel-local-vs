document.addEventListener('DOMContentLoaded', () => {
    // --- 1. REFERENCIAS A ELEMENTOS DEL DOM ---
    const tablaBody = document.getElementById('tabla-ventas-facturacion');
    const facturaModal = document.getElementById('factura-modal'); // Asumiendo que el modal está en tu HTML
    const btnCancelarFactura = document.getElementById('btn-cancelar-factura');
    const btnConfirmarFactura = document.getElementById('btn-confirmar-factura');
    const modalVentaId = document.getElementById('modal-venta-id');
    const modalVentaTotal = document.getElementById('modal-venta-total');
    const modalTipoCompSelect = document.getElementById('modal-tipo-comp');
    const toastNotification = document.getElementById('toast-notification');

    // --- 2. FUNCIONES DE UI Y FEEDBACK ---
    let toastTimeout;
    function showToast(message, type = 'success') {
        if (!toastNotification) { console.error("Toast notification element not found!"); return; }
        clearTimeout(toastTimeout);
        toastNotification.textContent = message;
        toastNotification.className = 'toast';
        toastNotification.classList.add(type, 'visible');
        toastTimeout = setTimeout(() => {
            toastNotification.classList.remove('visible');
        }, 5000);
    }

    const formatCurrency = (n) => (n || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
    const formatDateTime = (d) => new Date(d).toLocaleString('es-AR');
    
    // --- 3. LÓGICA PRINCIPAL ---
    const renderVentas = (ventas) => {
        tablaBody.innerHTML = '';
        if (!ventas || ventas.length === 0) {
            tablaBody.innerHTML = '<tr><td colspan="6" class="empty-cell">No se encontraron ventas.</td></tr>';
            return;
        }
        ventas.forEach(venta => {
            const row = document.createElement('tr');
            let estadoHtml = venta.facturada 
                ? `<span class="status status-success">Facturada (CAE: ${venta.Factura?.cae || 'N/A'})</span>`
                : `<span class="status status-warning">Pendiente</span>`;
            let accionesHtml = venta.facturada
                ? `<button class="btn btn-secundario btn-sm" disabled>Ver PDF</button>`
                : `<button class="btn btn-primario btn-sm btn-facturar" data-venta-id="${venta.id}" data-total="${venta.total}">Facturar</button>`;
            const nombreCliente = venta.Cliente?.nombre ? `${venta.Cliente.nombre} ${venta.Cliente.apellido || ''}` : (venta.dniCliente || 'Consumidor Final');
            row.innerHTML = `
                <td>${venta.id}</td>
                <td>${formatDateTime(venta.createdAt)}</td>
                <td>${nombreCliente}</td>
                <td>${formatCurrency(venta.total)}</td>
                <td>${estadoHtml}</td>
                <td style="text-align: right;">${accionesHtml}</td>
            `;
            tablaBody.appendChild(row);
        });
    };

    const loadVentas = async () => {
        try {
            // Usamos el handler que trae todos los datos necesarios
            const ventas = await window.electronAPI.invoke('get-ventas-con-factura'); 
            if (!Array.isArray(ventas)) {
                console.error("Error: se esperaba un array de ventas.");
                renderVentas([]);
                return;
            }
            renderVentas(ventas);
        } catch (error) {
            console.error("Error al cargar ventas para facturar:", error);
            showToast("Error al cargar las ventas.", "error");
        }
    };

    const openFacturaModal = (ventaId, total) => {
        if (!facturaModal) { // Fallback por si el modal no está en el HTML
            const tipoComp = prompt("Ingrese tipo de comprobante (6=B, 11=C):", "6");
            if (tipoComp) {
                btnConfirmarFactura.dataset.ventaId = ventaId;
                modalTipoCompSelect.value = tipoComp; // Simulación
                btnConfirmarFactura.click();
            }
            return;
        }
        modalVentaId.textContent = ventaId;
        modalVentaTotal.textContent = formatCurrency(total);
        btnConfirmarFactura.dataset.ventaId = ventaId;
        facturaModal.classList.add('visible');
    };
    const closeFacturaModal = () => {
        if (facturaModal) facturaModal.classList.remove('visible');
    };

    // --- 4. FUNCIÓN DE INICIALIZACIÓN DE LA PÁGINA ---
    const inicializarFacturacion = () => {
        // Asignamos los listeners solo después de que la app esté lista
        if (btnCancelarFactura) btnCancelarFactura.addEventListener('click', closeFacturaModal);
    
        tablaBody.addEventListener('click', (e) => {
            const facturarBtn = e.target.closest('.btn-facturar');
            if (facturarBtn) {
                openFacturaModal(facturarBtn.dataset.ventaId, parseFloat(facturarBtn.dataset.total));
            }
        });
        
        if (btnConfirmarFactura) {
            btnConfirmarFactura.addEventListener('click', async () => {
                const ventaId = btnConfirmarFactura.dataset.ventaId;
                const tipoComp = parseInt(modalTipoCompSelect.value, 10);
                
                btnConfirmarFactura.textContent = 'Procesando...';
                btnConfirmarFactura.disabled = true;

                try {
                    const result = await window.electronAPI.invoke('facturar-venta', { ventaId, tipoComp });
                    if (result.success) {
                        showToast(result.message);
                        loadVentas();
                    } else {
                        showToast(`Error: ${result.message}`, 'error');
                    }
                } catch (error) {
                    console.error('Error fatal al facturar:', error);
                    showToast('Ocurrió un error inesperado.', 'error');
                } finally {
                    closeFacturaModal();
                    btnConfirmarFactura.textContent = 'Confirmar y Facturar';
                    btnConfirmarFactura.disabled = false;
                }
            });
        }
        
        // La primera carga de ventas se hace aquí, cuando todo está listo
        loadVentas();
    };

    // --- 5. ARRANQUE ---
    // Esperamos la señal de 'navbar-loader.js' antes de hacer nada.
    document.addEventListener('app-ready', inicializarFacturacion);
});