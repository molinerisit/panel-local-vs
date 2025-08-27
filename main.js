// main.js (VERSIÓN INTEGRADA CON HEARTBEAT + LICENCIAS)
const { app, BrowserWindow, ipcMain, protocol, session } = require("electron");
const path = require("path");
const fs = require("fs");
const { Sequelize } = require("sequelize");

// === Licenciamiento/Sync ===
const { runSync } = require("./src/sync-manager");
let subscriptionInterval;
let consecutiveFailures = 0;
// 3 días de fallos (1 chequeo por hora) antes de bloquear por falta de conexión:
const MAX_FAILURES_BEFORE_LOCK = 3 * 24;

// --- DECLARACIONES ---
let sequelize;
let models;

// --- GESTIÓN DE VENTANAS ---
let mainWindow, loginWindow, setupWindow, hardwareWindow, qrWindow, blockWindow;

function createMainWindow() {
  if (mainWindow) {
    mainWindow.focus();
    return mainWindow;
  }
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 720,
    minWidth: 940,
    minHeight: 560,
    resizable: true,
    maximizable: true,
    webPreferences: { preload: path.join(__dirname, "renderer/preload.js") },
  });
  mainWindow.loadFile(path.join(__dirname, "renderer/windows/caja.html"));
  mainWindow.maximize();
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
  return mainWindow;
}

function createLoginWindow() {
  if (loginWindow) {
    loginWindow.focus();
    return loginWindow;
  }
  loginWindow = new BrowserWindow({
    width: 550,
    height: 650,
    webPreferences: { preload: path.join(__dirname, "renderer/preload.js") },
    resizable: false,
    autoHideMenuBar: true,
  });
  loginWindow.loadFile(path.join(__dirname, "renderer/windows/login.html"));
  loginWindow.on("closed", () => {
    loginWindow = null;
  });
  return loginWindow;
}

function createAdminSetupWindow() {
  if (setupWindow) {
    setupWindow.focus();
    return setupWindow;
  }
  setupWindow = new BrowserWindow({
    width: 550,
    height: 650,
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "renderer/preload.js") },
    resizable: false,
  });
  setupWindow.loadFile(path.join(__dirname, "renderer/windows/setup.html"));
  setupWindow.on("closed", () => {
    setupWindow = null;
  });
  return setupWindow;
}

/** Pantalla de bloqueo (licencia inválida / sin conectividad prolongada) */
function blockApp(message) {
  console.error(`[BLOCK] Aplicación bloqueada: ${message}`);

  // Cerrar todas las ventanas menos el bloqueador
  BrowserWindow.getAllWindows().forEach((win) => {
    if (win !== blockWindow) win.close();
  });

  if (blockWindow && !blockWindow.isDestroyed()) {
    blockWindow.focus();
    blockWindow.webContents.send("block-message", message);
    return;
  }

  blockWindow = new BrowserWindow({
    width: 520,
    height: 360,
    resizable: false,
    maximizable: false,
    minimizable: false,
    frame: false,
    webPreferences: { preload: path.join(__dirname, "renderer/preload.js") },
  });

  blockWindow.loadFile(path.join(__dirname, "renderer/windows/blocked.html"));
  blockWindow.on("closed", () => {
    blockWindow = null;
  });

  blockWindow.webContents.on("did-finish-load", () => {
    blockWindow.webContents.send("block-message", message);
  });
}

/** Heartbeat: verifica licencia y ejecuta sync */
async function checkSubscriptionAndSync() {
  console.log("[HEARTBEAT] Chequeo suscripción + sync…");

  // Busco el admin para obtener config de sync y licencia
  const adminConfig = await models.Usuario.findOne({
    where: { rol: "administrador" },
  });

  if (!adminConfig || !adminConfig.sync_enabled || !adminConfig.sync_api_url) {
    console.log(
      "[HEARTBEAT] Sincronización desactivada o incompleta. Omitiendo."
    );
    return;
  }

  const apiUrl = String(adminConfig.sync_api_url).trim();
  const licenseKey = String(adminConfig.license_key || "").trim();

  // Si no hay license_key configurada, avisamos y bloqueamos features premium
  if (!licenseKey) {
    console.warn("[HEARTBEAT] No hay license_key cargada en configuración.");
    consecutiveFailures++;
    if (consecutiveFailures >= MAX_FAILURES_BEFORE_LOCK) {
      return blockApp(
        "No hay licencia configurada. Cargue su token de licencia en el panel de Administración."
      );
    }
    return;
  }

  const result = await runSync(models, sequelize, apiUrl, licenseKey);

  if (result.success) {
    consecutiveFailures = 0;

    // Persisto un “snapshot” del estado de suscripción (opcional)
    await models.Usuario.update(
      { subscription_status: result.status },
      { where: { id: adminConfig.id } }
    );

    console.log(
      `[HEARTBEAT] OK. Estado: ${result.status.status} (${
        result.status.daysLeft ?? "-"
      } días restantes)`
    );

    // Aviso visual si se acerca la expiración
    const currentMainWindow = BrowserWindow.getAllWindows().find(
      (win) => win === mainWindow
    );
    if (currentMainWindow && result.status.status === "warning") {
      currentMainWindow.webContents.send("show-toast", {
        type: "warning",
        message: result.message || "Tu licencia expira pronto.",
      });
    }
  } else {
    consecutiveFailures++;
    console.warn(
      `[HEARTBEAT] Fallo N° ${consecutiveFailures}. Motivo: ${result.message}`
    );

    // Si el servidor respondió con estado de licencia inválida, bloqueo inmediato
    if (
      result.status &&
      (result.status.status === "expired" ||
        result.status.status === "disabled")
    ) {
      return blockApp(result.message || "Licencia inválida.");
    }

    // Si fue un error de red repetido por 3 días, bloqueo
    if (consecutiveFailures >= MAX_FAILURES_BEFORE_LOCK) {
      return blockApp(
        "No se pudo comprobar la suscripción durante 3 días. Revise su conexión o contacte soporte."
      );
    }
  }
}

// --- CICLO DE VIDA ---
app.on("ready", async () => {
  try {
    await session.defaultSession.clearStorageData();
    console.log("✅ Sesión limpia.");

    const dbPath = path.join(app.getPath("userData"), "database.sqlite");
    sequelize = new Sequelize({
      dialect: "sqlite",
      storage: dbPath,
      logging: false,
    });
    await sequelize.authenticate();
    console.log("✅ DB local ok.");
    await sequelize.query("PRAGMA journal_mode=WAL;");

    // Modelos
    models = {
      Usuario: require("./src/database/models/Usuario")(sequelize),
      Producto: require("./src/database/models/Producto")(sequelize),
      Proveedor: require("./src/database/models/Proveedor")(sequelize),
      Venta: require("./src/database/models/Venta")(sequelize),
      DetalleVenta: require("./src/database/models/DetalleVenta")(sequelize),
      Cliente: require("./src/database/models/Cliente")(sequelize),
      ProductoDepartamento:
        require("./src/database/models/ProductoDepartamento")(sequelize),
      ProductoFamilia: require("./src/database/models/ProductoFamilia")(
        sequelize
      ),
      Empleado: require("./src/database/models/Empleado")(sequelize),
      GastoFijo: require("./src/database/models/GastoFijo")(sequelize),
      Factura: require("./src/database/models/Factura")(sequelize),
      Insumo: require("./src/database/models/Insumo")(sequelize),
      Compra: require("./src/database/models/Compra")(sequelize),
      DetalleCompra: require("./src/database/models/DetalleCompra")(sequelize),
      InsumoDepartamento: require("./src/database/models/InsumoDepartamento")(
        sequelize
      ),
      InsumoFamilia: require("./src/database/models/InsumoFamilia")(sequelize),
      MovimientoCuentaCorriente:
        require("./src/database/models/MovimientoCuentaCorriente")(sequelize),
      ArqueoCaja: require("./src/database/models/ArqueoCaja")(sequelize),
      Subscription: require("./src/database/models/Subscription")(sequelize),
    };
    const { applyAssociations } = require("./src/database/associations");
    applyAssociations(models);

    // 👇 NUEVO: correr migraciones antes del sync
    const { runMigrations } = require("./src/migrations/migrator");
    await runMigrations(sequelize);

    await sequelize.sync({ alter: true });
    console.log("✅ Esquema actualizado.");

    // Handlers IPC (existentes)
    console.log("[MAIN] Registrando handlers IPC…");
    const sessionHandlers = require("./src/ipc-handlers/session-handlers");
    sessionHandlers.registerSessionHandlers(
      models,
      sequelize,
      createMainWindow,
      createLoginWindow
    );
    const handlerModules = [
      { name: "admin-handlers", needsSequelize: false },
      { name: "caja-handlers", needsSequelize: true },
      { name: "clientes-handlers", needsSequelize: false },
      { name: "common-handlers", needsSequelize: false },
      { name: "compras-handlers", needsSequelize: true },
      { name: "config-handlers", needsSequelize: true },
      { name: "ctascorrientes-handlers", needsSequelize: true },
      { name: "dashboard-handlers", needsSequelize: true },
      { name: "etiquetas-handlers", needsSequelize: true },
      { name: "facturacion-handlers", needsSequelize: false },
      { name: "insumos-handlers", needsSequelize: true },
      { name: "mercadoPago-handlers", needsSequelize: true },
      { name: "productos-handlers", needsSequelize: true },
      { name: "proveedores-handlers", needsSequelize: true },
      { name: "ventas-handlers", needsSequelize: true },
    ];
    handlerModules.forEach((mod) => {
      try {
        const handlerModulePath = path.resolve(
          __dirname,
          `./src/ipc-handlers/${mod.name}.js`
        );
        const handlerModule = require(handlerModulePath);
        const functionName = `register${
          mod.name.charAt(0).toUpperCase() +
          mod.name.slice(1).replace(/-(\w)/g, (g) => g[1].toUpperCase())
        }`;
        if (typeof handlerModule[functionName] === "function") {
          mod.needsSequelize
            ? handlerModule[functionName](models, sequelize)
            : handlerModule[functionName](models);
          console.log(`[MAIN] ✔ Handler '${mod.name}' ok.`);
        } else {
          console.error(
            `[MAIN] ❌ Falta función '${functionName}' en '${mod.name}.js'.`
          );
        }
      } catch (error) {
        console.error(`[MAIN] ❌ No se pudo cargar '${mod.name}.js'`, error);
      }
    });

    // Protocolo "app://"
    protocol.registerFileProtocol("app", (request, callback) => {
      const url = decodeURI(
        request.url.substring("app://".length).split("?")[0]
      );
      const publicPath = path.join(__dirname, "public", url);
      const userDataPath = path.join(app.getPath("userData"), url);
      if (fs.existsSync(publicPath)) callback({ path: publicPath });
      else if (fs.existsSync(userDataPath)) callback({ path: userDataPath });
      else callback({ error: -6 });
    });

    // Heartbeat: cada hora
    const CHECK_INTERVAL = 60 * 60 * 1000;
    subscriptionInterval = setInterval(
      checkSubscriptionAndSync,
      CHECK_INTERVAL
    );
    await checkSubscriptionAndSync(); // primer chequeo al inicio

    // Ventanas iniciales
    console.log("--- Boot windows ---");
    const adminExists = await models.Usuario.findOne({
      where: { rol: "administrador" },
    });
    if (adminExists) createLoginWindow();
    else createAdminSetupWindow();
  } catch (error) {
    console.error("==============================================");
    console.error("❌ ERROR FATAL AL INICIALIZAR LA APLICACIÓN:", error);
    console.error("==============================================");
    app.quit();
  }
});

// LISTENERS IPC GLOBALES
const handleLogout = () => {
  if (mainWindow) mainWindow.close();
  [qrWindow].forEach((win) => {
    if (win) win.close();
  });
  if (!loginWindow || loginWindow.isDestroyed()) createLoginWindow();
  else loginWindow.focus();
};
ipcMain.on("logout", handleLogout);
ipcMain.on("switch-user", handleLogout);

ipcMain.on("setup-complete", (event) => {
  const setupWin = BrowserWindow.fromWebContents(event.sender);
  if (setupWin && !setupWin.isDestroyed()) setupWin.close();
  createLoginWindow();
});

ipcMain.on("relaunch-app", () => {
  app.relaunch();
  app.quit();
});
ipcMain.on("hardware-setup-complete", () => {
  app.relaunch();
  app.quit();
});

ipcMain.on("open-qr-modal", (event, data) => {
  if (qrWindow) {
    qrWindow.focus();
    return;
  }
  const parentWindow = BrowserWindow.fromWebContents(event.sender);
  qrWindow = new BrowserWindow({
    parent: parentWindow,
    modal: true,
    width: 400,
    height: 550,
    frame: false,
    resizable: false,
    webPreferences: { preload: path.join(__dirname, "renderer/preload.js") },
  });
  qrWindow.loadFile(
    path.join(__dirname, "renderer/windows/pago_qr_modal.html")
  );
  qrWindow.webContents.on("did-finish-load", () =>
    qrWindow.webContents.send("venta-data", data)
  );
  qrWindow.on("closed", () => {
    qrWindow = null;
  });
});

ipcMain.on("payment-successful", (event, externalReference) => {
  if (mainWindow)
    mainWindow.webContents.send("mp-payment-approved", externalReference);
  if (qrWindow) qrWindow.close();
});
ipcMain.on("payment-cancelled", () => {
  if (mainWindow) mainWindow.webContents.send("mp-payment-cancelled");
  if (qrWindow) qrWindow.close();
});

// Cierre app
app.on("window-all-closed", () => {
  if (subscriptionInterval) clearInterval(subscriptionInterval);
  if (process.platform !== "darwin") app.quit();
});
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    (async () => {
      try {
        const adminExists = await models.Usuario.findOne({
          where: { rol: "administrador" },
        });
        if (adminExists) createLoginWindow();
        else createAdminSetupWindow();
      } catch (error) {
        console.error("Error en 'activate':", error);
      }
    })();
  }
});
