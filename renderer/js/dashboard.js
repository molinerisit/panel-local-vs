// renderer/js/dashboard.js (VERSIÓN FINAL Y COMPLETA)

document.addEventListener('app-ready', () => {
    // --- 1. REFERENCIAS AL DOM ---
    // Filtros
    const filterButtons = document.querySelectorAll('.btn-filter');
    const deptoFilter = document.getElementById('depto-filter');
    const familiaFilter = document.getElementById('familia-filter');
    const dateFromInput = document.getElementById('date-from');
    const dateToInput = document.getElementById('date-to');
    const btnApplyCustom = document.getElementById('btn-apply-custom');

    // Tarjetas de Estadísticas
    const totalFacturadoCard = document.getElementById('total-facturado');
    const gananciaBrutaCard = document.getElementById('ganancia-bruta');
    const totalComprasCard = document.getElementById('total-compras');
    const totalGastosCard = document.getElementById('total-gastos');
    const numeroVentasCard = document.getElementById('numero-ventas');
    const ticketPromedioCard = document.getElementById('ticket-promedio');
    
    // Gráficos y Listas
    const ventasChartCtx = document.getElementById('ventas-chart')?.getContext('2d');
    const topProductosList = document.getElementById('top-productos-list');
    const healthScoreDisplay = document.getElementById('health-score');
    const healthFill = document.getElementById('gauge-fill');
    const healthMarginDisplay = document.getElementById('health-margin');
    const healthGrowthDisplay = document.getElementById('health-growth');
    
    // ✅ Nueva Tabla de Cierres de Caja
    const cierresCajaBody = document.getElementById('cierres-caja-tbody');

    // --- 2. ESTADO DE LA APLICACIÓN ---
    let ventasChartInstance = null;
    let familiasData = [];
    const formatCurrency = (value) => (value || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });

    // --- 3. FUNCIONES DE RENDERIZADO ---
    const renderizarTarjetas = (stats) => {
        totalFacturadoCard.textContent = formatCurrency(stats.totalFacturado);
        gananciaBrutaCard.textContent = formatCurrency(stats.gananciaBruta);
        totalComprasCard.textContent = formatCurrency(stats.totalComprasproducto);
        totalGastosCard.textContent = formatCurrency(stats.totalGastosFijos);
        numeroVentasCard.textContent = stats.numeroVentas;
        ticketPromedioCard.textContent = formatCurrency(stats.ticketPromedio);

        const margen = stats.margenGanancia || 0;
        const crecimiento = stats.totalFacturadoAnterior > 0 ? ((stats.totalFacturado / stats.totalFacturadoAnterior) - 1) * 100 : 0;
        const salud = (margen * 0.6) + (crecimiento * 0.4);

        healthMarginDisplay.textContent = `${margen.toFixed(1)}%`;
        healthGrowthDisplay.textContent = `${crecimiento.toFixed(1)}%`;
        healthScoreDisplay.textContent = `${Math.max(0, Math.min(100, salud)).toFixed(0)}%`;
        if(healthFill) healthFill.style.transform = `rotate(${Math.max(0, Math.min(100, salud)) * 1.8}deg)`;
    };

    const renderizarGraficoVentas = (ventasPorDia) => {
        if (!ventasChartCtx) return;
        if (ventasChartInstance) {
            ventasChartInstance.destroy();
        }
        const labels = ventasPorDia.map(v => new Date(v.fecha).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }));
        const data = ventasPorDia.map(v => v.total_diario);
        ventasChartInstance = new Chart(ventasChartCtx, {
            type: 'line',
            data: { labels, datasets: [{ label: 'Ventas por Día', data, borderColor: 'rgba(75, 192, 192, 1)', backgroundColor: 'rgba(75, 192, 192, 0.2)', fill: true, tension: 0.1 }] },
            options: { responsive: true, maintainAspectRatio: false }
        });
    };

    const renderizarTopProductos = (productos) => {
        if (!topProductosList) return;
        if (!productos || productos.length === 0) {
            topProductosList.innerHTML = '<li>No hay datos de productos para este período.</li>';
            return;
        }
        topProductosList.innerHTML = productos.map(p => `
            <li>
                <span class="product-name">${p['producto.nombre']}</span>
                <span class="product-sales">${p.total_vendido} vendidos</span>
            </li>
        `).join('');
    };

    // ✅ Nueva función para renderizar cierres de caja
    const renderizarCierresCaja = (cierres) => {
        if (!cierresCajaBody) return;
        if (!cierres || cierres.length === 0) {
            cierresCajaBody.innerHTML = '<tr><td colspan="4">No hay cierres de caja registrados.</td></tr>';
            return;
        }
        cierresCajaBody.innerHTML = cierres.map(c => `
            <tr>
                <td>${new Date(c.fechaCierre).toLocaleString('es-AR')}</td>
                <td>${c.usuario?.nombre || 'N/A'}</td>
                <td class="${c.diferencia < 0 ? 'valor-negativo' : 'valor-positivo'}">${formatCurrency(c.diferencia)}</td>
                <td>
                    <button class="btn btn-info btn-sm" onclick="alert('Imprimir cierre ${c.id}')">Imprimir</button>
                </td>
            </tr>
        `).join('');
    };

    // --- 4. LÓGICA PRINCIPAL DE CARGA ---
    const mostrarEstadoCargando = () => {
        totalFacturadoCard.textContent = 'Cargando...';
        gananciaBrutaCard.textContent = 'Cargando...';
        // ...y así para las demás tarjetas
    };

    const cargarTodasLasEstadisticas = async () => {
        mostrarEstadoCargando();
        
        const [dateFrom, dateTo] = getDateRange();
        const departamentoId = deptoFilter.value || null;
        const familiaId = familiaFilter.value || null;

        try {
            const result = await window.electronAPI.invoke('get-dashboard-stats', { dateFrom, dateTo, departamentoId, familiaId });
            if (result.success) {
                renderizarTarjetas(result.stats);
                renderizarGraficoVentas(result.stats.ventasPorDia);
                renderizarTopProductos(result.stats.productosMasVendidos);
            } else {
                throw new Error(result.message);
            }
        } catch (error) {
            console.error("Error al cargar estadísticas:", error);
            // Manejar visualmente el error
        }
    };

    // ✅ Nueva función de carga para los cierres (se llama una sola vez)
    const cargarCierresDeCaja = async () => {
        if (!cierresCajaBody) return;
        try {
            const cierres = await window.electronAPI.invoke('get-all-cierres-caja');
            renderizarCierresCaja(cierres);
        } catch (error) {
            console.error("Error cargando cierres de caja:", error);
            cierresCajaBody.innerHTML = '<tr><td colspan="4" style="color:red;">Error al cargar datos.</td></tr>';
        }
    };

    // --- 5. MANEJO DE FILTROS ---
    const getDateRange = () => {
        const activeFilter = document.querySelector('.btn-filter.active');
        const range = activeFilter ? activeFilter.dataset.range : 'today';
        const today = new Date();
        let from = new Date();
        let to = new Date();

        switch (range) {
            case 'week':
                from.setDate(today.getDate() - today.getDay());
                break;
            case 'month':
                from.setDate(1);
                break;
            case 'custom':
                from = new Date(dateFromInput.value);
                to = new Date(dateToInput.value);
                break;
            case 'today':
            default:
                break;
        }
        from.setHours(0, 0, 0, 0);
        to.setHours(23, 59, 59, 999);
        return [from, to];
    };

    // --- 6. INICIALIZACIÓN Y EVENT LISTENERS ---
    const inicializar = async () => {
        // Cargar filtros de categorías
        try {
            const deptos = await window.electronAPI.invoke('get-departamentos');
            familiasData = await window.electronAPI.invoke('get-familias');
            deptoFilter.innerHTML = '<option value="">Todos los Departamentos</option>';
            deptos.forEach(d => deptoFilter.innerHTML += `<option value="${d.id}">${d.nombre}</option>`);
        } catch (error) {
            console.error("Error cargando filtros de categoría:", error);
        }

        // Listeners para filtros
        filterButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                filterButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                document.querySelector('.custom-range').style.display = 'none';
                cargarTodasLasEstadisticas();
            });
        });

        dateFromInput.addEventListener('change', () => {
             filterButtons.forEach(b => b.classList.remove('active'));
             document.querySelector('.custom-range').style.display = 'flex';
        });
        dateToInput.addEventListener('change', () => {
             filterButtons.forEach(b => b.classList.remove('active'));
             document.querySelector('.custom-range').style.display = 'flex';
        });

        btnApplyCustom.addEventListener('click', () => {
            const customRangeDiv = document.querySelector('.custom-range');
            const newButton = document.createElement('button');
            newButton.className = 'btn btn-filter active';
            newButton.dataset.range = 'custom';
            newButton.textContent = `${new Date(dateFromInput.value).toLocaleDateString()} - ${new Date(dateToInput.value).toLocaleDateString()}`;
            
            const oldCustomButton = document.querySelector('button[data-range="custom"]');
            if (oldCustomButton) oldCustomButton.remove();
            
            customRangeDiv.insertAdjacentElement('beforebegin', newButton);
            newButton.addEventListener('click', () => {
                filterButtons.forEach(b => b.classList.remove('active'));
                newButton.classList.add('active');
                customRangeDiv.style.display = 'flex';
                cargarTodasLasEstadisticas();
            });
            
            cargarTodasLasEstadisticas();
        });

        deptoFilter.addEventListener('change', () => {
            const deptoId = deptoFilter.value ? parseInt(deptoFilter.value, 10) : null;
            familiaFilter.innerHTML = '<option value="">Todas las Familias</option>';
            if (deptoId) {
                const familiasFiltradas = familiasData.filter(f => f.DepartamentoId === deptoId);
                familiasFiltradas.forEach(f => familiaFilter.innerHTML += `<option value="${f.id}">${f.nombre}</option>`);
                familiaFilter.disabled = false;
            } else {
                familiaFilter.disabled = true;
            }
            cargarTodasLasEstadisticas();
        });
        familiaFilter.addEventListener('change', cargarTodasLasEstadisticas);
        
        // Carga inicial de datos
        cargarTodasLasEstadisticas();
        cargarCierresDeCaja();
    };

    inicializar();
});