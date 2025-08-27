// renderer/js/producto-form.js (Esta versión es correcta y funcionará con el backend corregido)
document.addEventListener("app-ready", () => {
  // --- 1. REFERENCIAS ---
  const productoForm = document.getElementById("producto-form");
  const formTitulo = document.getElementById("form-titulo");
  const btnSubmit = document.getElementById("btn-guardar-producto");
  const inputId = document.getElementById("producto-id");
  const inputNombre = document.getElementById("nombre");
  const inputCodigoBarras = document.getElementById("codigo_barras");
  const deptoSelect = document.getElementById("departamento-select");
  const familiaSelect = document.getElementById("familia-select");
  const btnNuevoDepto = document.getElementById("btn-nuevo-depto");
  const btnNuevaFamilia = document.getElementById("btn-nueva-familia");
  const inputStock = document.getElementById("stock");
  const inputUnidad = document.getElementById("unidad");
  const inputFechaVencimiento = document.getElementById("fecha_vencimiento");
  const inputPrecioCompra = document.getElementById("precioCompra");
  const inputPrecioVenta = document.getElementById("precioVenta");
  const inputImagenProducto = document.getElementById("imagen_producto");
  const imagenPreview = document.getElementById("imagen-preview");
  const gananciaDisplay = document.getElementById("ganancia-unidad");
  const margenDisplay = document.getElementById("margen-ganancia");
  const toast = document.getElementById('toast-notification');
  let toastTimer;

  // Elementos del formulario inline de Departamento
  const nuevoDeptoContainer = document.getElementById("nuevo-depto-container");
  const nuevoDeptoNombre = document.getElementById("nuevo-depto-nombre");
  const btnGuardarDepto = document.getElementById("btn-guardar-depto");
  const btnCancelarDepto = document.getElementById("btn-cancelar-depto");

  // Elementos del formulario inline de Familia
  const nuevaFamiliaContainer = document.getElementById("nueva-familia-container");
  const nuevaFamiliaNombre = document.getElementById("nueva-familia-nombre");
  const btnGuardarFamilia = document.getElementById("btn-guardar-familia");
  const btnCancelarFamilia = document.getElementById("btn-cancelar-familia");

  // --- 2. ESTADO Y FUNCIONES ---
  let departamentosData = [];
  let familiasData = [];
  let imagenBase64 = null;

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
  
  const toggleSubmitButtonState = (isLoading) => {
    if (btnSubmit) {
      btnSubmit.disabled = isLoading;
      btnSubmit.textContent = isLoading ? "Guardando..." : "Guardar Producto";
    }
  };

  const calcularRentabilidad = () => {
    const compra = parseFloat(inputPrecioCompra.value) || 0;
    const venta = parseFloat(inputPrecioVenta.value) || 0;
    const ganancia = venta - compra;
    const margen = venta > 0 ? (ganancia / venta) * 100 : 0;
    gananciaDisplay.textContent = `$${ganancia.toFixed(2)}`;
    margenDisplay.textContent = `${margen.toFixed(0)}%`;
  };
  
  const cargarClasificaciones = async () => {
    try {
      const data = await window.electronAPI.invoke("get-clasificaciones");
      departamentosData = data.departamentos;
      familiasData = data.familias;
      renderizarDepartamentos();
    } catch (e) {
      showNotification("No se pudieron cargar las categorías.", "error");
    }
  };

  const renderizarDepartamentos = (idSeleccionar = null) => {
    deptoSelect.innerHTML = '<option value="">-- Departamento --</option>';
    departamentosData.forEach(depto =>
        deptoSelect.innerHTML += `<option value="${depto.id}">${depto.nombre}</option>`
    );
    if (idSeleccionar) deptoSelect.value = idSeleccionar;
  };

  const actualizarFamiliasSelect = (familiaASeleccionarId = null) => {
    const deptoId = deptoSelect.value;
    familiaSelect.innerHTML = '<option value="">-- Familia --</option>';
    familiaSelect.disabled = !deptoId;
    btnNuevaFamilia.disabled = !deptoId;
    if (deptoId) {
      const familiasFiltradas = familiasData.filter(f => f.DepartamentoId == deptoId);
      familiasFiltradas.forEach(fam =>
          familiaSelect.innerHTML += `<option value="${fam.id}">${fam.nombre}</option>`
      );
    }
    if (familiaASeleccionarId) familiaSelect.value = familiaASeleccionarId;
  };

  const poblarFormulario = (producto) => {
    inputId.value = producto.id;
    inputNombre.value = producto.nombre;
    inputCodigoBarras.value = producto.codigo_barras || "";
    inputStock.value = producto.stock;
    inputUnidad.value = producto.unidad;
    inputPrecioCompra.value = producto.precioCompra;
    inputPrecioVenta.value = producto.precioVenta;
    inputFechaVencimiento.value = producto.fecha_vencimiento || "";
    if (producto.imagen_url) {
      imagenPreview.src = `app://${producto.imagen_url.replace(/\\/g, "/")}`;
      imagenPreview.classList.remove("imagen-preview-oculta");
    }
    deptoSelect.value = producto.familia?.DepartamentoId || "";
    actualizarFamiliasSelect(producto.FamiliaId);
    calcularRentabilidad();
  };

  const inicializar = async () => {
    await cargarClasificaciones();
    const urlParams = new URLSearchParams(window.location.search);
    const productoId = urlParams.get("id");
    if (productoId) {
      formTitulo.textContent = "Editar Producto";
      const producto = await window.electronAPI.invoke("get-producto-by-id", productoId);
      if (producto) poblarFormulario(producto);
      else showNotification("Error: No se encontró el producto.", "error");
    } else {
      formTitulo.textContent = "Nuevo Producto";
      actualizarFamiliasSelect();
    }
  };

  // --- 4. EVENT LISTENERS ---
  inputPrecioCompra.addEventListener("input", calcularRentabilidad);
  inputPrecioVenta.addEventListener("input", calcularRentabilidad);
  deptoSelect.addEventListener("change", () => actualizarFamiliasSelect());
  inputImagenProducto.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (re) => {
        imagenPreview.src = re.target.result;
        imagenPreview.classList.remove("imagen-preview-oculta");
        imagenBase64 = re.target.result.split(",")[1];
      };
      reader.readAsDataURL(file);
    }
  });

  btnNuevoDepto.addEventListener('click', () => {
    nuevaFamiliaContainer.style.display = 'none';
    nuevoDeptoContainer.style.display = 'flex';
    nuevoDeptoNombre.focus();
  });

  btnCancelarDepto.addEventListener('click', () => {
    nuevoDeptoContainer.style.display = 'none';
  });

  btnGuardarDepto.addEventListener('click', async () => {
    const nombre = nuevoDeptoNombre.value.trim();
    if (!nombre) return showNotification("El nombre no puede estar vacío.", "error");
    
    const res = await window.electronAPI.invoke("guardar-departamento", { nombre });
    if (res.success) {
      departamentosData.push(res.data);
      renderizarDepartamentos(res.data.id); // Esta línea ahora funcionará
      deptoSelect.dispatchEvent(new Event('change'));
      nuevoDeptoNombre.value = '';
      nuevoDeptoContainer.style.display = 'none';
      showNotification("Departamento creado.");
    } else {
      showNotification(`Error: ${res.message}`, "error");
    }
  });

  btnNuevaFamilia.addEventListener('click', () => {
    if (!deptoSelect.value) return showNotification("Seleccione un departamento primero.", "error");
    
    nuevoDeptoContainer.style.display = 'none';
    nuevaFamiliaContainer.style.display = 'flex';
    nuevaFamiliaNombre.focus();
  });

  btnCancelarFamilia.addEventListener('click', () => {
    nuevaFamiliaContainer.style.display = 'none';
  });

  btnGuardarFamilia.addEventListener('click', async () => {
    const nombre = nuevaFamiliaNombre.value.trim();
    const DepartamentoId = deptoSelect.value;
    if (!nombre) return showNotification("El nombre no puede estar vacío.", "error");
    
    const res = await window.electronAPI.invoke("guardar-familia", { nombre, DepartamentoId });
    if (res.success) {
      familiasData.push(res.data);
      actualizarFamiliasSelect(res.data.id); // Esta línea ahora funcionará
      nuevaFamiliaNombre.value = '';
      nuevaFamiliaContainer.style.display = 'none';
      showNotification("Familia creada.");
    } else {
      showNotification(`Error: ${res.message}`, "error");
    }
  });

  productoForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    toggleSubmitButtonState(true);
    const productoData = {
      nombre: inputNombre.value.trim(),
      stock: parseFloat(inputStock.value) || 0,
      unidad: inputUnidad.value,
      precioCompra: parseFloat(inputPrecioCompra.value) || 0,
      precioVenta: parseFloat(inputPrecioVenta.value) || 0,
      codigo_barras: inputCodigoBarras.value.trim() || null,
      fecha_vencimiento: inputFechaVencimiento.value || null,
      FamiliaId: familiaSelect.value || null,
      imagen_base64: imagenBase64,
      activo: true,
    };
    if (inputId.value) {
      productoData.id = inputId.value;
    }
    try {
      const result = await window.electronAPI.invoke("guardar-producto", productoData);
      if (result.success) {
        showNotification("¡Producto guardado con éxito!", "success");
        setTimeout(() => {
          window.location.href = "productos.html";
        }, 1200);
      } else {
        showNotification(`Error: ${result.message}`, "error");
      }
    } catch (error) {
      showNotification("Ocurrió un error inesperado.", "error");
    } finally {
      toggleSubmitButtonState(false);
    }
  });

  // --- ARRANQUE ---
  inicializar();
});