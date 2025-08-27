// src/ipc-handlers/admin-handlers.js (VERSIÓN FINAL Y COMPLETA)

// ✅ CORRECCIÓN: Se añaden las importaciones necesarias para la impresión de prueba
const printer = require("node-thermal-printer");
const { PosPrinter } = require("electron-pos-printer");
const { BrowserWindow } = require("electron");

const { ipcMain } = require("electron");
const bcrypt = require("bcrypt");

function registerAdminHandlers(models) {
  const { Usuario, Empleado, GastoFijo } = models;

  ipcMain.handle("get-all-users", async () => {
    try {
      const users = await Usuario.findAll({ order: [["nombre", "ASC"]] });
      return users.map((u) => {
        const { password, ...userData } = u.toJSON();
        return userData;
      });
    } catch (error) {
      console.error("Error en 'get-all-users':", error);
      return [];
    }
  });

  ipcMain.handle("get-app-modules", () => {
    return [
      { id: "caja", nombre: "Caja" },
      { id: "reportes", nombre: "Ventas" },
      { id: "productos", nombre: "Productos" },
      { id: "insumos", nombre: "Insumos" },
      { id: "proveedores", nombre: "Proveedores" },
      { id: "clientes", nombre: "Clientes" },
      { id: "cuentas_corrientes", nombre: "Ctas. Corrientes" },
      { id: "etiquetas", nombre: "Etiquetas" },
      { id: "mp_transactions", nombre: "Transacciones MP" },
      { id: "dashboard", nombre: "Estadísticas" },
    ];
  });

  ipcMain.handle("save-arqueo-config", async (event, configData) => {
    try {
      const [affectedRows] = await Usuario.update(
        { config_arqueo_caja: configData },
        { where: { rol: "administrador" } }
      );
      if (affectedRows > 0) {
        return { success: true };
      }
      return { success: false, message: "Administrador no encontrado." };
    } catch (error) {
      console.error("Error en 'save-arqueo-config':", error);
      return { success: false, message: error.message };
    }
  });

    // --- AÑADIR ESTE NUEVO HANDLER PARA LA CONFIGURACIÓN DE SYNC ---
  ipcMain.handle("save-sync-config", async (event, data) => {
    try {
      if (!data.sync_api_url) {
        return { success: false, message: "La URL de la API no puede estar vacía." };
      }
      await Usuario.update({
          sync_enabled: data.sync_enabled,
          sync_api_url: data.sync_api_url,
        },
        { where: { rol: "administrador" } }
      );
      return { success: true };
    } catch (error) {
      console.error("Error al guardar config de sincronización:", error);
      return { success: false, message: error.message };
    }
  });

  ipcMain.handle("save-user", async (event, userData) => {
    try {
      const { id, nombre, password, rol, permisos } = userData;
      const cleanNombre = nombre.trim();
      const cleanPassword = password.trim();

      if (!cleanNombre) {
        return {
          success: false,
          message: "El nombre de usuario no puede estar vacío.",
        };
      }

      if (id) {
        const userToUpdate = await Usuario.findByPk(id);
        if (!userToUpdate)
          return { success: false, message: "Usuario no encontrado." };

        userToUpdate.nombre = cleanNombre;
        userToUpdate.rol = rol;
        userToUpdate.permisos = JSON.stringify(permisos || []);

        if (cleanPassword) {
          const salt = await bcrypt.genSalt(10);
          userToUpdate.password = await bcrypt.hash(cleanPassword, salt);
        }
        await userToUpdate.save();
      } else {
        if (!cleanPassword)
          return {
            success: false,
            message: "La contraseña es obligatoria para usuarios nuevos.",
          };

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(cleanPassword, salt);

        await Usuario.create({
          nombre: cleanNombre,
          password: hashedPassword,
          rol,
          permisos: JSON.stringify(permisos || []),
        });
      }
      return { success: true };
    } catch (error) {
      if (error.name === "SequelizeUniqueConstraintError") {
        return { success: false, message: "El nombre de usuario ya existe." };
      }
      console.error("Error en 'save-user':", error);
      return {
        success: false,
        message: "Ocurrió un error inesperado al guardar el usuario.",
      };
    }
  });

  ipcMain.handle("delete-user", async (event, userId) => {
    try {
      const userToDelete = await Usuario.findByPk(userId);
      if (!userToDelete) {
        return { success: false, message: "El usuario no existe." };
      }
      if (userToDelete.rol === "administrador") {
        return {
          success: false,
          message: "No se puede eliminar a un usuario administrador.",
        };
      }
      await userToDelete.destroy();
      return { success: true };
    } catch (error) {
      console.error("Error en 'delete-user':", error);
      return { success: false, message: "Error al eliminar el usuario." };
    }
  });

 ipcMain.handle("test-print", async (event, printerName) => {
  try {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    if (!focusedWindow) {
      return { success: false, message: "No hay ventana enfocada para imprimir." };
    }

    const options = {
      silent: false, // pon true si querés que salga directo sin mostrar diálogo
      printBackground: true,
      deviceName: printerName || undefined, // usa el nombre guardado
    };

    // Crear HTML de prueba en una ventana oculta
    const testWin = new BrowserWindow({ show: false });
    await testWin.loadURL(`data:text/html,
      <html>
        <body style="font-family: monospace; font-size:12px; padding:10px;">
          <h2>🧾 PRUEBA DE IMPRESIÓN</h2>
          <p>Impresora: ${printerName}</p>
          <p>Fecha: ${new Date().toLocaleString()}</p>
          <hr/>
          <p>Si ves este ticket, la impresora está funcionando.</p>
        </body>
      </html>`
    );

    await testWin.webContents.executeJavaScript("document.body.innerHTML"); // fuerza render
    await new Promise((resolve, reject) => {
      testWin.webContents.print(options, (success, failureReason) => {
        if (!success) reject(new Error(failureReason));
        else resolve();
      });
    });

    testWin.close();
    return { success: true };
  } catch (error) {
    console.error("Error en test-print:", error);
    return { success: false, message: error.message };
  }
});


  ipcMain.handle(
    "get-empleados",
    async () =>
      await Empleado.findAll({ order: [["nombre", "ASC"]], raw: true })
  );

  ipcMain.handle("save-empleado", async (event, data) => {
    try {
      const { id, nombre, funcion, sueldo } = data;
      if (!nombre || nombre.trim() === "") {
        return {
          success: false,
          message: "El nombre del empleado es obligatorio.",
        };
      }
      const cleanData = {
        nombre: nombre.trim(),
        funcion: funcion ? funcion.trim() : null,
        sueldo: parseFloat(sueldo) || 0,
      };
      if (data.id) {
        await Empleado.update(cleanData, { where: { id: data.id } });
      } else {
        await Empleado.create(cleanData);
      }
      return { success: true };
    } catch (error) {
      console.error("Error al guardar empleado:", error);
      return { success: false, message: error.message };
    }
  });

  ipcMain.handle("delete-empleado", async (event, id) => {
    try {
      const result = await Empleado.destroy({ where: { id } });
      if (result > 0) {
        return { success: true };
      } else {
        return { success: false, message: "Empleado no encontrado" };
      }
    } catch (error) {
      console.error("Error al eliminar empleado:", error);
      return { success: false, message: "Ocurrió un error inesperado." };
    }
  });

  ipcMain.handle(
    "get-gastos-fijos",
    async () =>
      await GastoFijo.findAll({ order: [["nombre", "ASC"]], raw: true })
  );

  ipcMain.handle("save-gasto-fijo", async (event, data) => {
    try {
      const { id, nombre, monto } = data;
      if (!nombre || nombre.trim() === "") {
        return {
          success: false,
          message: "El nombre del gasto es obligatorio.",
        };
      }
      const cleanData = {
        nombre: nombre.trim(),
        monto: parseFloat(monto) || 0,
      };
      if (data.id) {
        await GastoFijo.update(cleanData, { where: { id: data.id } });
      } else {
        await GastoFijo.create(cleanData);
      }
      return { success: true };
    } catch (error) {
      console.error("Error al guardar gasto fijo:", error);
      return { success: false, message: error.message };
    }
  });

  ipcMain.handle("delete-gasto-fijo", async (event, id) => {
    try {
      const result = await GastoFijo.destroy({ where: { id } });
      if (result > 0) {
        return { success: true };
      } else {
        return { success: false, message: "Gasto no encontrado" };
      }
    } catch (error) {
      console.error("Error al eliminar gasto fijo:", error);
      return { success: false, message: "Ocurrió un error inesperado." };
    }
  });

  ipcMain.handle("save-afip-config", async (event, data) => {
    try {
      await Usuario.update(
        {
          afip_cuit: data.cuit,
          afip_pto_vta: data.ptoVta,
          afip_cert_path: data.certPath,
          afip_key_path: data.keyPath,
        },
        { where: { rol: "administrador" } }
      );
      return { success: true };
    } catch (error) {
      console.error("Error al guardar config AFIP:", error);
      return { success: false, message: error.message };
    }
  });

  ipcMain.handle("save-facturacion-status", async (event, status) => {
    try {
      await Usuario.update(
        { facturacion_activa: status },
        { where: { rol: "administrador" } }
      );
      return { success: true };
    } catch (error) {
      return { success: false, message: error.message };
    }
  });
}

module.exports = { registerAdminHandlers };
