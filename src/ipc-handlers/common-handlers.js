// En: src/ipc-handlers/common-handlers.js
const { ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const cheerio = require('cheerio'); // Necesitarás instalar esta librería

// Variable para mantener la sesión del Usuario (debe ser accesible)
let activeUserSession = null; 

// Función para actualizar la sesión desde sessionhandlers
function setActiveUserSession(session) {
    activeUserSession = session;
}

function registerCommonHandlers(models) {

    ipcMain.handle('get-sidebar-html', async () => {
        if (!activeUserSession) {
            console.error('Se intentó obtener el sidebar sin una sesión activa.');
            return ''; // Devuelve un string vacío si no hay sesión
        }

        try {
            // 1. Lee el contenido de tu plantilla de sidebar
            const templatePath = path.join(__dirname, '..', '..', 'renderer', 'partials', '_sidebar.html');
            const htmlTemplate = fs.readFileSync(templatePath, 'utf-8');

            // 2. Carga el HTML en Cheerio para poder manipularlo como en jQuery
            const $ = cheerio.load(htmlTemplate);
            
            const userRole = activeUserSession.rol;
            const userPermissions = activeUserSession.permisos || [];

            // 3. Filtra los elementos del menú basándose en los permisos
            $('.sidebar-nav ul li').each((index, element) => {
                const module = $(element).data('module');
                if (module) {
                    // Si el Usuario es admin, tiene acceso a todo.
                    // Si es cajero, se verifica si tiene el permiso para ese módulo.
                    if (userRole !== 'administrador' && !userPermissions.includes(module)) {
                        $(element).remove(); // Elimina el elemento del menú si no tiene permiso
                    }
                }
            });

            // 4. LÓGICA CLAVE: Establece el módulo activo por defecto
            let defaultModule = 'caja';
            
            // Si el Usuario no tiene permiso para 'caja' o es admin y queremos otro default,
            // se elige el primer permiso disponible.
            if (userRole !== 'administrador' && !userPermissions.includes(defaultModule)) {
                defaultModule = userPermissions[0] || ''; 
            }

            // Añade la clase 'active' al módulo por defecto
            $(`.sidebar-nav ul li[data-module="${defaultModule}"]`).addClass('active');

            // 5. Oculta el botón de Admin si el Usuario no es administrador
            if (userRole !== 'administrador') {
                $('#sidebar-admin-btn').remove();
            }

            // 6. Devuelve el HTML final y modificado
            return $.html();

        } catch (error) {
            console.error('Error al generar el HTML del sidebar:', error);
            return '<p>Error al cargar el menú.</p>';
        }
    });
}

// Exportamos las funciones para que main.js y sessionhandlers.js puedan usarlas
module.exports = { 
    registerCommonHandlers,
    setActiveUserSession
};