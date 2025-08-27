// renderer/js/etiquetas.js (VERSIÓN FINAL COMPLETA Y CORREGIDA)
document.addEventListener('app-ready', () => { // Usamos 'app-ready' por consistencia
    // --- Referencias al DOM ---
    const mainTitle = document.getElementById('main-title');
    const configEtiquetas = document.getElementById('config-etiquetas');
    const configLista = document.getElementById('config-lista');
    const productListContainer = document.getElementById('product-list');
    const searchInput = document.getElementById('search-input');
    const deptoFilter = document.getElementById('depto-filter');
    const familiaFilter = document.getElementById('familia-filter');
    const btnSelectAll = document.getElementById('select-all');
    const btnDeselectAll = document.getElementById('deselect-all');
    const btnGenerar = document.getElementById('btn-generar');
    const logoFileInput = document.getElementById('logoFile');

    // --- Estado Global ---
    let allProducts = [];
    let allDepartamentos = [];
    let MODO = 'etiquetas';

    // --- Funciones ---

    const setupPageForMode = () => {
        const urlParams = new URLSearchParams(window.location.search);
        MODO = urlParams.get('modo') || 'etiquetas';

        if (MODO === 'lista') {
            mainTitle.textContent = 'Generar Lista de Precios';
            configEtiquetas.style.display = 'none';
            configLista.style.display = 'block';
        } else {
            mainTitle.textContent = 'Generar Etiquetas de Góndola';
            configEtiquetas.style.display = 'block';
            configLista.style.display = 'none';
        }
    };

    const renderProductList = (products) => {
        productListContainer.innerHTML = '';
        products.forEach(p => {
            const item = document.createElement('div');
            item.className = 'product-item';
            
            // ✅ CORRECCIÓN: Usamos los nombres de propiedad en minúsculas ('familia', 'departamento')
            // que coinciden con los alias de Sequelize y la respuesta JSON del backend.
            item.dataset.deptoId = p.familia?.departamento ? p.familia.departamento.id : '';
            item.dataset.familiaId = p.familia ? p.familia.id : '';
            
            item.innerHTML = `
                <input type="checkbox" class="product-checkbox" value="${p.id}">
                <label>${p.nombre}</label>
            `;
            productListContainer.appendChild(item);
        });
    };

    const filterProducts = () => {
        const query = searchInput.value.toLowerCase();
        const selectedDepto = deptoFilter.value;
        const selectedFamilia = familiaFilter.value;

        const items = productListContainer.getElementsByClassName('product-item');
        for (let item of items) {
            const nombre = item.querySelector('label').textContent.toLowerCase();
            const deptoId = item.dataset.deptoId;
            const familiaId = item.dataset.familiaId;

            const matchesSearch = nombre.includes(query);
            const matchesDepto = (selectedDepto === 'all') || (deptoId === selectedDepto);
            const matchesFamilia = (selectedFamilia === 'all') || (familiaId === selectedFamilia);

            if (matchesSearch && matchesDepto && matchesFamilia) {
                item.style.display = 'flex';
            } else {
                item.style.display = 'none';
            }
        }
    };

    const getBase64 = (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    };

    const loadData = async () => {
        try {
            const { productos, departamentos } = await window.electronAPI.invoke('get-data-for-seleccion');
            allProducts = productos;
            allDepartamentos = departamentos;
            renderProductList(allProducts);

            // Poblar el dropdown de departamentos
            departamentos.forEach(depto => {
                const option = document.createElement('option');
                option.value = depto.id;
                option.textContent = depto.nombre;
                deptoFilter.appendChild(option);
            });
        } catch (error) {
            console.error("Error al cargar datos iniciales:", error);
            // Aquí podrías usar tu sistema de notificaciones toast
            alert("Error: No se pudieron cargar los productos y departamentos.");
        }
    };
    
    // --- Lógica Principal ---
    setupPageForMode();
    loadData();

    // --- Event Listeners ---
    searchInput.addEventListener('input', filterProducts);

    deptoFilter.addEventListener('change', () => {
        const deptoId = deptoFilter.value;
        familiaFilter.innerHTML = '<option value="all">Todas las Familias</option>'; // Reset

        if (deptoId === 'all') {
            familiaFilter.disabled = true;
        } else {
            const depto = allDepartamentos.find(d => d.id == deptoId);
            if (depto) {
                // ✅ CORRECCIÓN: Usamos el alias en minúscula 'familias' que definimos en el backend.
                depto.familias.forEach(fam => {
                    const option = document.createElement('option');
                    option.value = fam.id;
                    option.textContent = fam.nombre;
                    familiaFilter.appendChild(option);
                });
            }
            familiaFilter.disabled = false;
        }
        filterProducts(); // Volver a filtrar al cambiar de departamento
    });

    familiaFilter.addEventListener('change', filterProducts);

    btnSelectAll.addEventListener('click', () => {
        const checkboxes = productListContainer.querySelectorAll('.product-item');
        checkboxes.forEach(item => {
            if (item.style.display !== 'none') {
                item.querySelector('.product-checkbox').checked = true;
            }
        });
    });

    btnDeselectAll.addEventListener('click', () => {
        document.querySelectorAll('.product-checkbox').forEach(cb => cb.checked = false);
    });

    btnGenerar.addEventListener('click', async () => {
        const productoIds = Array.from(document.querySelectorAll('.product-checkbox:checked')).map(cb => parseInt(cb.value));

        if (productoIds.length === 0) {
            alert('Debes seleccionar al menos un producto.');
            return;
        }

        let logoBase64 = null;
        if (logoFileInput.files && logoFileInput.files.length > 0) {
            try {
                logoBase64 = await getBase64(logoFileInput.files[0]);
            } catch(e) {
                alert('Error al leer el archivo del logo.');
                return;
            }
        }

        const config = {
            modo: MODO,
            // Config de etiquetas
            ancho: document.getElementById('ancho').value,
            alto: document.getElementById('alto').value,
            colorBorde: document.getElementById('colorBorde').value,
            colorFondo: document.getElementById('colorFondo').value,
            logoBase64: logoBase64,
            logoSize: document.getElementById('logoSize').value,
            // Config de lista
            listaTitulo: document.getElementById('listaTitulo').value,
            columnas: Array.from(document.querySelectorAll('#config-lista input[type="checkbox"]:checked')).map(cb => cb.value)
        };
        
        btnGenerar.disabled = true;
        btnGenerar.textContent = 'Generando...';
        
        try {
            await window.electronAPI.invoke('generar-vista-impresion', { productoIds, config });
        } catch (error) {
            console.error('Error al generar la vista previa:', error);
            alert('Ocurrió un error al generar la vista previa.');
        } finally {
            btnGenerar.disabled = false;
            btnGenerar.textContent = 'Generar Vista Previa';
        }
    });

    // Listener para actualizar el valor del 'range' del logo
    const logoSizeInput = document.getElementById('logoSize');
    const logoSizeValue = document.getElementById('logoSizeValue');
    if(logoSizeInput && logoSizeValue) {
        logoSizeInput.addEventListener('input', (e) => {
            logoSizeValue.textContent = e.target.value;
        });
    }
});







// renderer/js/etiquetas.js (VERSIÓN FINAL COMPLETA Y CORREGIDA)
document.addEventListener('app-ready', () => { // Usamos 'app-ready' por consistencia
    // --- Referencias al DOM ---
    const mainTitle = document.getElementById('main-title');
    const configEtiquetas = document.getElementById('config-etiquetas');
    const configLista = document.getElementById('config-lista');
    const productListContainer = document.getElementById('product-list');
    const searchInput = document.getElementById('search-input');
    const deptoFilter = document.getElementById('depto-filter');
    const familiaFilter = document.getElementById('familia-filter');
    const btnSelectAll = document.getElementById('select-all');
    const btnDeselectAll = document.getElementById('deselect-all');
    const btnGenerar = document.getElementById('btn-generar');
    const logoFileInput = document.getElementById('logoFile');

    // --- Estado Global ---
    let allProducts = [];
    let allDepartamentos = [];
    let MODO = 'etiquetas';

    // --- Funciones ---

    const setupPageForMode = () => {
        const urlParams = new URLSearchParams(window.location.search);
        MODO = urlParams.get('modo') || 'etiquetas';

        if (MODO === 'lista') {
            mainTitle.textContent = 'Generar Lista de Precios';
            configEtiquetas.style.display = 'none';
            configLista.style.display = 'block';
        } else {
            mainTitle.textContent = 'Generar Etiquetas de Góndola';
            configEtiquetas.style.display = 'block';
            configLista.style.display = 'none';
        }
    };

    const renderProductList = (products) => {
        productListContainer.innerHTML = '';
        products.forEach(p => {
            const item = document.createElement('div');
            item.className = 'product-item';
            
            // ✅ CORRECCIÓN: Usamos los nombres de propiedad en minúsculas ('familia', 'departamento')
            // que coinciden con los alias de Sequelize y la respuesta JSON del backend.
            item.dataset.deptoId = p.familia?.departamento ? p.familia.departamento.id : '';
            item.dataset.familiaId = p.familia ? p.familia.id : '';
            
            item.innerHTML = `
                <input type="checkbox" class="product-checkbox" value="${p.id}">
                <label>${p.nombre}</label>
            `;
            productListContainer.appendChild(item);
        });
    };

    const filterProducts = () => {
        const query = searchInput.value.toLowerCase();
        const selectedDepto = deptoFilter.value;
        const selectedFamilia = familiaFilter.value;

        const items = productListContainer.getElementsByClassName('product-item');
        for (let item of items) {
            const nombre = item.querySelector('label').textContent.toLowerCase();
            const deptoId = item.dataset.deptoId;
            const familiaId = item.dataset.familiaId;

            const matchesSearch = nombre.includes(query);
            const matchesDepto = (selectedDepto === 'all') || (deptoId === selectedDepto);
            const matchesFamilia = (selectedFamilia === 'all') || (familiaId === selectedFamilia);

            if (matchesSearch && matchesDepto && matchesFamilia) {
                item.style.display = 'flex';
            } else {
                item.style.display = 'none';
            }
        }
    };

    const getBase64 = (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result);
            reader.onerror = error => reject(error);
        });
    };

    const loadData = async () => {
        try {
            const { productos, departamentos } = await window.electronAPI.invoke('get-data-for-seleccion');
            allProducts = productos;
            allDepartamentos = departamentos;
            renderProductList(allProducts);

            // Poblar el dropdown de departamentos
            departamentos.forEach(depto => {
                const option = document.createElement('option');
                option.value = depto.id;
                option.textContent = depto.nombre;
                deptoFilter.appendChild(option);
            });
        } catch (error) {
            console.error("Error al cargar datos iniciales:", error);
            // Aquí podrías usar tu sistema de notificaciones toast
            alert("Error: No se pudieron cargar los productos y departamentos.");
        }
    };
    
    // --- Lógica Principal ---
    setupPageForMode();
    loadData();

    // --- Event Listeners ---
    searchInput.addEventListener('input', filterProducts);

    deptoFilter.addEventListener('change', () => {
        const deptoId = deptoFilter.value;
        familiaFilter.innerHTML = '<option value="all">Todas las Familias</option>'; // Reset

        if (deptoId === 'all') {
            familiaFilter.disabled = true;
        } else {
            const depto = allDepartamentos.find(d => d.id == deptoId);
            if (depto) {
                // ✅ CORRECCIÓN: Usamos el alias en minúscula 'familias' que definimos en el backend.
                depto.familias.forEach(fam => {
                    const option = document.createElement('option');
                    option.value = fam.id;
                    option.textContent = fam.nombre;
                    familiaFilter.appendChild(option);
                });
            }
            familiaFilter.disabled = false;
        }
        filterProducts(); // Volver a filtrar al cambiar de departamento
    });

    familiaFilter.addEventListener('change', filterProducts);

    btnSelectAll.addEventListener('click', () => {
        const checkboxes = productListContainer.querySelectorAll('.product-item');
        checkboxes.forEach(item => {
            if (item.style.display !== 'none') {
                item.querySelector('.product-checkbox').checked = true;
            }
        });
    });

    btnDeselectAll.addEventListener('click', () => {
        document.querySelectorAll('.product-checkbox').forEach(cb => cb.checked = false);
    });

    btnGenerar.addEventListener('click', async () => {
        const productoIds = Array.from(document.querySelectorAll('.product-checkbox:checked')).map(cb => parseInt(cb.value));

        if (productoIds.length === 0) {
            alert('Debes seleccionar al menos un producto.');
            return;
        }

        let logoBase64 = null;
        if (logoFileInput.files && logoFileInput.files.length > 0) {
            try {
                logoBase64 = await getBase64(logoFileInput.files[0]);
            } catch(e) {
                alert('Error al leer el archivo del logo.');
                return;
            }
        }

        const config = {
            modo: MODO,
            // Config de etiquetas
            ancho: document.getElementById('ancho').value,
            alto: document.getElementById('alto').value,
            colorBorde: document.getElementById('colorBorde').value,
            colorFondo: document.getElementById('colorFondo').value,
            logoBase64: logoBase64,
            logoSize: document.getElementById('logoSize').value,
            // Config de lista
            listaTitulo: document.getElementById('listaTitulo').value,
            columnas: Array.from(document.querySelectorAll('#config-lista input[type="checkbox"]:checked')).map(cb => cb.value)
        };
        
        btnGenerar.disabled = true;
        btnGenerar.textContent = 'Generando...';
        
        try {
            await window.electronAPI.invoke('generar-vista-impresion', { productoIds, config });
        } catch (error) {
            console.error('Error al generar la vista previa:', error);
            alert('Ocurrió un error al generar la vista previa.');
        } finally {
            btnGenerar.disabled = false;
            btnGenerar.textContent = 'Generar Vista Previa';
        }
    });

    // Listener para actualizar el valor del 'range' del logo
    const logoSizeInput = document.getElementById('logoSize');
    const logoSizeValue = document.getElementById('logoSizeValue');
    if(logoSizeInput && logoSizeValue) {
        logoSizeInput.addEventListener('input', (e) => {
            logoSizeValue.textContent = e.target.value;
        });
    }
});

