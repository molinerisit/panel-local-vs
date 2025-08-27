document.addEventListener('DOMContentLoaded', () => {
    // --- REFERENCIAS AL DOM ---
    const tabs = document.querySelectorAll('.tab-button');
    const tabContents = document.querySelectorAll('.tab-content');
    const clientesTbody = document.getElementById('clientes-deuda-tbody');
    const proveedoresTbody = document.getElementById('proveedores-deuda-tbody');

    // Modal de Pago
    const pagoModal = document.getElementById('pago-modal');
    const pagoModalTitulo = document.getElementById('pago-modal-titulo');
    const pagoModalEntidad = document.getElementById('pago-modal-entidad');
    const pagoModalDeudaActual = document.getElementById('pago-modal-deuda-actual');
    const pagoModalMonto = document.getElementById('pago-modal-monto');
    const pagoModalCancelar = document.getElementById('pago-modal-cancelar');
    const pagoModalConfirmar = document.getElementById('pago-modal-confirmar');

    const formatearMoneda = (valor) => (valor || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });

    // --- CARGA DE DATOS ---
    const cargarClientesConDeuda = async () => {
        try {
            const { success, data } = await window.electronAPI.invoke('get-clientes-con-deuda');
            clientesTbody.innerHTML = '';
            if (success && data.length > 0) {
                data.forEach(cliente => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>${cliente.apellido || ''}, ${cliente.nombre || ''}</td>
                        <td>${cliente.dni}</td>
                        <td>${formatearMoneda(cliente.deuda)}</td>
                        <td style="text-align: right;">
                            <button class="btn btn-success btn-sm btn-pagar-cliente" data-id="${cliente.id}" data-nombre="${cliente.apellido}, ${cliente.nombre}" data-deuda="${cliente.deuda}">Registrar Pago</button>
                        </td>
                    `;
                    clientesTbody.appendChild(row);
                });
            } else {
                clientesTbody.innerHTML = '<tr class="empty-row"><td colspan="4">No hay clientes con deudas pendientes.</td></tr>';
            }
        } catch (error) {
            console.error("Error al cargar deudas de clientes:", error);
            clientesTbody.innerHTML = '<tr class="empty-row"><td colspan="4">Error al cargar los datos.</td></tr>';
        }
    };

    const cargarProveedoresConDeuda = async () => {
        try {
            const { success, data } = await window.electronAPI.invoke('get-proveedores-con-deuda');
            proveedoresTbody.innerHTML = '';
            if (success && data.length > 0) {
                data.forEach(proveedor => {
                    const row = document.createElement('tr');
                    row.innerHTML = `
                        <td>${proveedor.nombreEmpresa}</td>
                        <td>${proveedor.nombreRepartidor || 'N/A'}</td>
                        <td>${formatearMoneda(proveedor.deuda)}</td>
                        <td style="text-align: right;">
                            <button class="btn btn-success btn-sm btn-abonar-proveedor" data-id="${proveedor.id}" data-nombre="${proveedor.nombreEmpresa}" data-deuda="${proveedor.deuda}">Registrar Abono</button>
                        </td>
                    `;
                    proveedoresTbody.appendChild(row);
                });
            } else {
                proveedoresTbody.innerHTML = '<tr class="empty-row"><td colspan="4">No hay deudas pendientes con proveedores.</td></tr>';
            }
        } catch (error) {
            console.error("Error al cargar deudas de proveedores:", error);
            proveedoresTbody.innerHTML = '<tr class="empty-row"><td colspan="4">Error al cargar los datos.</td></tr>';
        }
    };

    // --- MANEJO DE PESTAÑAS (VERSIÓN CORREGIDA) ---
    tabs.forEach(clickedTab => {
        clickedTab.addEventListener('click', () => {
            // Quita la clase 'active' de todos los botones
            tabs.forEach(tab => tab.classList.remove('active'));
            // Añade 'active' solo al botón que fue clickeado
            clickedTab.classList.add('active');

            // Oculta todo el contenido de las pestañas
            tabContents.forEach(content => content.classList.remove('active'));

            // Muestra el contenido correspondiente al botón clickeado
            const targetContentId = clickedTab.dataset.tab;
            const targetContent = document.getElementById(`tab-${targetContentId}`);
            if (targetContent) {
                targetContent.classList.add('active');
            }
        });
    });

    // --- MANEJO DEL MODAL DE PAGO/ABONO ---
    let pagoEnCurso = null;

    const abrirModal = (tipo, id, nombre, deuda) => {
        pagoEnCurso = { tipo, id };
        pagoModalTitulo.textContent = tipo === 'cliente' ? 'Registrar Pago de Cliente' : 'Registrar Abono a Proveedor';
        pagoModalEntidad.textContent = nombre;
        pagoModalDeudaActual.textContent = formatearMoneda(deuda);
        pagoModalMonto.value = '';
        pagoModalMonto.max = deuda;
        pagoModal.classList.add('visible');
        pagoModalMonto.focus();
    };

    const cerrarModal = () => {
        pagoModal.classList.remove('visible');
        pagoEnCurso = null;
    };

    pagoModalCancelar.addEventListener('click', cerrarModal);

    pagoModalConfirmar.addEventListener('click', async () => {
        const monto = parseFloat(pagoModalMonto.value);
        if (!monto || monto <= 0) {
            alert('Por favor, ingrese un monto válido.');
            return;
        }

        let result;
        if (pagoEnCurso.tipo === 'cliente') {
            result = await window.electronAPI.invoke('registrar-pago-cliente', { clienteId: pagoEnCurso.id, monto });
        } else {
            result = await window.electronAPI.invoke('registrar-abono-proveedor', { proveedorId: pagoEnCurso.id, monto });
        }

        if (result && result.success) {
            alert(result.message || "Operación registrada con éxito.");
            cerrarModal();
            // Recargamos ambas tablas para reflejar el cambio
            cargarClientesConDeuda();
            cargarProveedoresConDeuda();
        } else {
            alert(`Error: ${result ? result.message : 'No se pudo completar la operación.'}`);
        }
    });

    // Delegación de eventos para los botones de las tablas
    document.body.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-pagar-cliente')) {
            const { id, nombre, deuda } = e.target.dataset;
            abrirModal('cliente', id, nombre, parseFloat(deuda));
        }
        if (e.target.classList.contains('btn-abonar-proveedor')) {
            const { id, nombre, deuda } = e.target.dataset;
            abrirModal('proveedor', id, nombre, parseFloat(deuda));
        }
    });

    // --- ARRANQUE ---
    const inicializar = () => {
        cargarClientesConDeuda();
        cargarProveedoresConDeuda();
    };

    document.addEventListener('app-ready', inicializar);
});