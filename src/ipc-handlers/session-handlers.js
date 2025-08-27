// src/ipc-handlers/session-handlers.js
const { ipcMain, BrowserWindow } = require("electron");

let activeUserId = null;

function registerSessionHandlers(
  models,
  sequelize,
  createMainWindow,
  createLoginWindow
) {
  const { Usuario } = models;

  // --- LOGIN ---
  ipcMain.handle("login-attempt", async (event, { nombre, password }) => {
    try {
      const user = await Usuario.findOne({ where: { nombre: nombre.trim() } });

      if (!user || !(await user.validPassword(password.trim()))) {
        return { success: false, message: "Usuario o contraseña incorrectos." };
      }

      console.log(`[Session] Login exitoso para el usuario ID: ${user.id}`);
      activeUserId = user.id;

      // Cerramos login y abrimos ventana principal
      const loginWin = BrowserWindow.fromWebContents(event.sender);
      const mainWin = createMainWindow();
      if (mainWin) {
        mainWin.once("ready-to-show", () => {
          if (loginWin && !loginWin.isDestroyed()) loginWin.close();
        });
      }

      return { success: true };
    } catch (error) {
      console.error("[Session] Error grave en 'login-attempt':", error);
      return {
        success: false,
        message: "Ocurrió un error inesperado en el servidor.",
      };
    }
  });

  // --- OBTENER SESIÓN ACTIVA ---
  ipcMain.handle("get-user-session", async () => {
    console.log(
      `[Session] Petición de sesión. Usuario activo ID: ${activeUserId}`
    );

    if (!activeUserId) {
      console.warn("[Session] No hay ningún usuario activo.");
      return null;
    }

    try {
      const user = await Usuario.findByPk(activeUserId, {
        attributes: { exclude: ["password"] },
        raw: true,
      });

      if (!user) {
        console.error(
          `[Session] Inconsistencia: usuario con ID ${activeUserId} no existe.`
        );
        activeUserId = null;
        return null;
      }

      return user;
    } catch (error) {
      console.error("[Session] Error al obtener datos de sesión:", error);
      activeUserId = null;
      return null;
    }
  });

  // --- LOGOUT ---
  ipcMain.handle("logout", async () => {
    console.log(
      "[Session] Logout iniciado: limpiando sesión y mostrando ventana de login."
    );

    // 1. Limpiar sesión
    activeUserId = null;

    // 2. Cerrar todas las ventanas abiertas
    BrowserWindow.getAllWindows().forEach((win) => {
      if (!win.isDestroyed()) win.close();
    });

    // 3. Crear una nueva ventana de login
    createLoginWindow();

    return { success: true };
  });
}

module.exports = { registerSessionHandlers };
