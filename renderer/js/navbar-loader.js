// renderer/js/navbar-loader.js (VERSIÓN FINAL CON PERMISOS CORREGIDOS)

document.addEventListener('DOMContentLoaded', async () => {
    console.log('[NavbarLoader] DOMContentLoaded: Iniciando lógica de UI (Sidebar ya debería estar en el DOM).');
    
    try {
        // Paso 1: Cargar datos del backend. El HTML del sidebar ya se cargó de forma síncrona.
        const [user, config] = await Promise.all([
            window.electronAPI.invoke('get-user-session'),
            window.electronAPI.invoke('get-admin-config')
        ]);

        if (!user || !user.id) {
            throw new Error("Sesión de usuario inválida recibida del backend.");
        }

        // Paso 2: Guardar datos en el objeto global.
        window.APP_SESSION = { user, config: config || {} };
        console.log('[NavbarLoader] Sesión global creada.');

        // Paso 3: Inicializar la UI con los datos cargados.
        inicializarSidebarUI(window.APP_SESSION);
        console.log('[NavbarLoader] UI del sidebar inicializada.');

    } catch (error) {
        console.error('Error crítico en la inicialización (navbar-loader):', error);
        const sidebarPlaceholder = document.getElementById('sidebar-placeholder');
        if(sidebarPlaceholder) {
            sidebarPlaceholder.innerHTML = '<p style="color: red; padding: 1rem;">Error fatal al cargar sesión.</p>';
        }
    } finally {
        // Paso 4: Notificar al resto de la aplicación que la inicialización ha terminado.
        console.log('[NavbarLoader] Proceso de carga finalizado. Disparando "app-ready".');
        document.dispatchEvent(new CustomEvent('app-ready'));
    }
});

function inicializarSidebarUI(sessionData) {
    const { user, config } = sessionData;

    // Referencias a elementos del DOM.
    const currentPage = window.location.pathname.split("/").pop();
    const currentModuleLink = document.querySelector(`nav li a[href="${currentPage}"]`);
    if (currentModuleLink) { currentModuleLink.closest("li").classList.add("active"); }

    const sidebarUsername = document.getElementById("sidebar-username");
    const sidebarUserRole = document.getElementById("sidebar-user-role");
    const sidebarLogo = document.getElementById("sidebar-logo");
    const sidebarBusinessName = document.getElementById("sidebar-business-name");
    const sidebarLogoutBtn = document.getElementById("sidebar-logout-btn");
    const sidebarAdminBtn = document.getElementById("sidebar-admin-btn");

    if (user) {
        // Rellenar datos del usuario.
        sidebarUsername.textContent = user.nombre;
        sidebarUserRole.textContent = user.rol;

        // Ocultar el botón de admin si el rol no es 'administrador'.
        if (sidebarAdminBtn && user.rol !== "administrador") { 
            sidebarAdminBtn.style.display = "none"; 
        }
        
        // --- ✅ LÓGICA DE PERMISOS CORREGIDA Y UNIFICADA ---
        
        // 1. Convertimos el string de permisos del backend en un array real.
        let userPermissions = [];
        if (typeof user.permisos === 'string' && user.permisos.length > 2) { // Evita parsear '[]' o strings vacíos
            try {
                userPermissions = JSON.parse(user.permisos);
            } catch (e) {
                console.error("Error al parsear los permisos del usuario:", e);
                userPermissions = []; // Si hay error, el cajero no ve nada.
            }
        }
        console.log(`[NavbarLoader] Permisos para el cajero '${user.nombre}':`, userPermissions);

        // 2. Iteramos sobre cada enlace del menú que tenga 'data-module'.
        document.querySelectorAll("a[data-module]").forEach((link) => {
            const moduleName = link.dataset.module;
            const listItem = link.closest('li');
            let shouldBeVisible = true; // Por defecto, todos los módulos son visibles.

            // Regla A: Si el usuario es un cajero...
            if (user.rol === "cajero") {
                // ...el módulo solo es visible si su nombre está en la lista de permisos.
                if (!userPermissions.includes(moduleName)) {
                    shouldBeVisible = false;
                }
            }

            // Regla B: Si el módulo es 'facturacion', aplicamos una regla adicional.
            // Se ocultará si la configuración está desactivada, sin importar el rol.
            if (moduleName === 'facturacion' && (!config || config.facturacion_activa === false)) {
                shouldBeVisible = false;
            }

            // 3. Aplicamos la decisión final al elemento <li>.
            if (listItem) {
                listItem.style.display = shouldBeVisible ? "" : "none";
            }
        });
    }

    // Rellenar datos del negocio.
    if (config) {
        sidebarBusinessName.textContent = config.nombre_negocio || "Mi Negocio";
        if (sidebarLogo && config.logo_url) {
            const logoPath = config.logo_url.replace(/\\/g, "/");
            sidebarLogo.src = `app://${logoPath}?v=${Date.now()}`;
            sidebarLogo.style.display = "block";
        }
    }

    // Asignar evento al botón de logout.
    if (sidebarLogoutBtn) {
        sidebarLogoutBtn.addEventListener("click", () => {
            window.electronAPI.send("logout");
        });
    }
}