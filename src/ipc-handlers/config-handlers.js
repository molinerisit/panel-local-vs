// src/ipc-handlers/config-handlers.js
// (VERSIÓN INTEGRADA: setup, configs, hardware, business info, sync & subscription)

const { ipcMain, BrowserWindow, app } = require("electron");
const { SerialPort } = require("serialport");
const path = require("path");
const fs = require("fs/promises");
const bcrypt = require("bcrypt");
const { runSync } = require("../sync-manager");

// ----------------------------------------
// Helpers
// ----------------------------------------

/** Normaliza una URL y exige tener protocolo; si falla, devuelve null */
function normalizeUrl(input) {
  if (!input || typeof input !== "string") return null;
  try {
    const url = new URL(input.trim());
    if (!/^https?:$/.test(url.protocol)) return null;
    return url.toString().replace(/\/+$/, ""); // sin slash final
  } catch {
    return null;
  }
}

/** Devuelve la ventana enfocada o, en su defecto, la primera disponible */
function getAnyWindow() {
  return (
    BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0] || null
  );
}

/** Log seguro (evita loguear secretos) */
function safeLog(label, obj) {
  const clone = JSON.parse(JSON.stringify(obj || {}));
  if (clone.mp_access_token) clone.mp_access_token = "***";
  return console.log(label, clone);
}

// ----------------------------------------
// Handler principal
// ----------------------------------------
function registerConfigHandlers(models, sequelize) {
  const { Usuario, Subscription } = models;

  // ─────────────────────────────────────────────
  // SETUP: crear admin inicial
  // ─────────────────────────────────────────────
  ipcMain.handle("submit-setup", async (_event, { nombre, password }) => {
    try {
      if (!nombre || !password)
        throw new Error("Nombre y contraseña requeridos.");
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      const newAdmin = await Usuario.create({
        nombre: String(nombre).trim(),
        password: hashedPassword,
        rol: "administrador",
        permisos: JSON.stringify(["all"]),
        // license_key sale del defaultValue del modelo
      });
      const { password: _omit, ...userData } = newAdmin.toJSON();
      return { success: true, userData };
    } catch (error) {
      console.error("[SETUP] Error al crear el administrador:", error);
      return { success: false, message: error.message };
    }
  });

  // ─────────────────────────────────────────────
  // Cargar configuración del Admin
  // ─────────────────────────────────────────────
  ipcMain.handle("get-admin-config", async () => {
    try {
      const admin = await Usuario.findOne({
        where: { rol: "administrador" },
        attributes: { exclude: ["password"] },
      });
      if (!admin) return null;
      const config = admin.toJSON();
      if (config.facturacion_activa == null) config.facturacion_activa = false;
      return config;
    } catch (error) {
      console.error("[CONFIG] Error al obtener configuración:", error);
      return null;
    }
  });

  // ─────────────────────────────────────────────
  // Guardar configuración de Mercado Pago
  // ─────────────────────────────────────────────
  ipcMain.handle("save-mp-config", async (_event, data) => {
    try {
      const { accessToken = "", userId = "", posId = "" } = data || {};
      await Usuario.update(
        {
          mp_access_token: String(accessToken || "").trim(),
          mp_user_id: String(userId || "").trim(),
          mp_pos_id: String(posId || "").trim(),
        },
        { where: { rol: "administrador" } }
      );
      return { success: true };
    } catch (error) {
      console.error("[MP-CONFIG] Error:", error);
      return {
        success: false,
        message: "Error al guardar la configuración de Mercado Pago.",
      };
    }
  });

  // ─────────────────────────────────────────────
  // Guardar configuración de Balanza
  // ─────────────────────────────────────────────
  ipcMain.handle("save-balanza-config", async (_event, configData) => {
    try {
      await Usuario.update(
        { config_balanza: configData },
        { where: { rol: "administrador" } }
      );
      return { success: true };
    } catch (error) {
      console.error("[BALANZA] Error:", error);
      return {
        success: false,
        message: "Error al guardar la configuración de la balanza.",
      };
    }
  });

  // ─────────────────────────────────────────────
  // Guardar configuración general (recargos/descuentos)
  // ─────────────────────────────────────────────
  ipcMain.handle("save-general-config", async (_event, data) => {
    try {
      const { recargoCredito, descuentoEfectivo } = data || {};
      await Usuario.update(
        {
          config_recargo_credito: parseFloat(recargoCredito) || 0,
          config_descuento_efectivo: parseFloat(descuentoEfectivo) || 0,
        },
        { where: { rol: "administrador" } }
      );
      return { success: true };
    } catch (error) {
      console.error("[GENERAL] Error:", error);
      return {
        success: false,
        message: "Error al guardar la configuración general.",
      };
    }
  });

  // ─────────────────────────────────────────────
  // Hardware: puertos e impresoras
  // ─────────────────────────────────────────────
  ipcMain.handle("get-available-ports", async () => {
    try {
      const serialPorts = await SerialPort.list();
      const win = getAnyWindow();
      const printers = win ? await win.webContents.getPrintersAsync() : [];
      console.log(
        "[HARDWARE-CONFIG] PRINTERS DETECTADAS:",
        printers.map((p) => p.name)
      );
      return {
        serialPorts: serialPorts.map((p) => p.path),
        printers: printers.map((p) => p.name),
      };
    } catch (error) {
      console.error(
        "[HARDWARE-CONFIG] Error al obtener puertos e impresoras:",
        error
      );
      return { serialPorts: [], printers: [] };
    }
  });

  ipcMain.handle("save-hardware-config", async (_event, data) => {
    const { scannerPort, printerName } = data || {};
    try {
      console.log("[HARDWARE-CONFIG] Guardando configuración...");
      console.log("  Scanner Port:", scannerPort);
      console.log("  Printer Name:", printerName);
      await Usuario.update(
        {
          config_puerto_scanner: scannerPort || null,
          config_puerto_impresora: printerName || null,
        },
        { where: { rol: "administrador" } }
      );
      return { success: true };
    } catch (error) {
      console.error("[HARDWARE-CONFIG] Error:", error);
      return { success: false, message: "Error al guardar la configuración." };
    }
  });

  // ─────────────────────────────────────────────
  // Guardar información del negocio + logo
  // ─────────────────────────────────────────────
  ipcMain.handle("save-business-info", async (_event, data) => {
    try {
      const { nombre = "", slogan = "", footer = "", logoBase64 } = data || {};
      const admin = await Usuario.findOne({ where: { rol: "administrador" } });
      if (!admin)
        return {
          success: false,
          message: "No se encontró el usuario administrador.",
        };

      if (logoBase64) {
        const base64Data = String(logoBase64).replace(
          /^data:image\/\w+;base64,/,
          ""
        );
        const imageBuffer = Buffer.from(base64Data, "base64");
        const logoDir = path.join(app.getPath("userData"), "images");
        await fs.mkdir(logoDir, { recursive: true });
        const logoPath = path.join(logoDir, "logo.png");
        await fs.writeFile(logoPath, imageBuffer);
        admin.logo_url = "images/logo.png";
      }

      admin.nombre_negocio = String(nombre).trim();
      admin.slogan_negocio = String(slogan).trim();
      admin.footer_ticket = String(footer).trim();
      await admin.save();

      return { success: true };
    } catch (error) {
      console.error("[BUSINESS-INFO] Error:", error);
      return {
        success: false,
        message: "Ocurrió un error inesperado al guardar la información.",
      };
    }
  });

  // ─────────────────────────────────────────────
  // SINCRONIZACIÓN / SUSCRIPCIÓN
  // ─────────────────────────────────────────────

  /**
   * Guarda URL y toggle, y opcionalmente ejecuta un chequeo inmediato de estado (ping + sync)
   * @param {{ apiUrl: string, enabled: boolean, runNow?: boolean }} payload
   */
  ipcMain.handle("save-sync-config", async (_event, payload) => {
    try {
      const { apiUrl, enabled, runNow } = payload || {};
      const norm = enabled ? normalizeUrl(apiUrl) : null;
      if (enabled && !norm) {
        return {
          success: false,
          message: "URL inválida. Debe incluir http(s)://",
          status: null,
        };
      }

      // persistimos en Usuario
      const [count] = await Usuario.update(
        { sync_api_url: norm, sync_enabled: !!enabled },
        { where: { rol: "administrador" } }
      );
      if (!count)
        return {
          success: false,
          message: "No se encontró admin para actualizar.",
          status: null,
        };

      // Si no está habilitado, devolvemos sin intentar sync
      if (!enabled) {
        return {
          success: true,
          message: "Sincronización deshabilitada.",
          status: null,
        };
      }

      // Tomamos admin y license_key para el runSync
      const admin = await Usuario.findOne({ where: { rol: "administrador" } });
      if (!admin)
        return {
          success: false,
          message: "No se encontró admin.",
          status: null,
        };

      if (!runNow) {
        // Solo guardamos; el heartbeat de main.js hará el resto
        return {
          success: true,
          message:
            "Configuración guardada. El sistema verificará el estado pronto.",
          status: null,
        };
      }

      // Ejecutamos chequeo inmediato
      const result = await runSync(models, sequelize, norm, admin.license_key);
      safeLog("[SYNC save-sync-config] Resultado:", {
        ok: result?.success,
        status: result?.status,
      });

      // Cacheamos el estado de suscripción en Usuario y/o Subscription
      await Usuario.update(
        { subscription_status: result?.status || null },
        { where: { id: admin.id } }
      );

      // Opcional: persistir un snapshot en Subscription
      if (Subscription && result?.status) {
        const snap = result.status || {};
        await Subscription.upsert({
          id: 1, // single-tenant local
          license_key: admin.license_key,
          plan: snap.plan || null,
          status: snap.status || "inactive",
          expires_at: snap.expiresAt ? new Date(snap.expiresAt) : null,
          days_left: Number(snap.daysLeft || 0),
          features: snap.features || {},
          last_checked_at: new Date(),
          last_sync_at: result.success ? new Date() : null,
          cloud_tenant_id: snap.tenantId || null,
          mp_preapproval_id: snap.mpPreapprovalId || null,
        });
      }

      return {
        success: !!result?.success,
        message: result?.message || (result?.success ? "OK" : "Fallo"),
        status: result?.status || null,
      };
    } catch (err) {
      console.error("[SYNC save-sync-config] Error:", err);
      return {
        success: false,
        message: err.message || "Error desconocido",
        status: null,
      };
    }
  });

  /**
   * Fuerza un ciclo de sincronización ahora mismo (útil para botón "Verificar ahora")
   */
  ipcMain.handle("force-sync-now", async () => {
    try {
      const admin = await Usuario.findOne({ where: { rol: "administrador" } });
      if (!admin || !admin.sync_enabled || !admin.sync_api_url) {
        return {
          success: false,
          message: "Sync deshabilitado o URL no configurada.",
          status: null,
        };
      }
      const norm = normalizeUrl(admin.sync_api_url);
      if (!norm)
        return {
          success: false,
          message: "URL inválida configurada.",
          status: null,
        };

      const result = await runSync(models, sequelize, norm, admin.license_key);
      safeLog("[SYNC force-sync-now] Resultado:", {
        ok: result?.success,
        status: result?.status,
      });

      // cache local
      await Usuario.update(
        { subscription_status: result?.status || null },
        { where: { id: admin.id } }
      );

      if (Subscription && result?.status) {
        const snap = result.status || {};
        await Subscription.upsert({
          id: 1,
          license_key: admin.license_key,
          plan: snap.plan || null,
          status: snap.status || "inactive",
          expires_at: snap.expiresAt ? new Date(snap.expiresAt) : null,
          days_left: Number(snap.daysLeft || 0),
          features: snap.features || {},
          last_checked_at: new Date(),
          last_sync_at: result.success ? new Date() : null,
          cloud_tenant_id: snap.tenantId || null,
          mp_preapproval_id: snap.mpPreapprovalId || null,
        });
      }

      return {
        success: !!result?.success,
        message: result?.message || (result?.success ? "OK" : "Fallo"),
        status: result?.status || null,
      };
    } catch (err) {
      console.error("[SYNC force-sync-now] Error:", err);
      return {
        success: false,
        message: err.message || "Error desconocido",
        status: null,
      };
    }
  });
}

module.exports = { registerConfigHandlers };
