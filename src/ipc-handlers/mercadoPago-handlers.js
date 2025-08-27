// ✅ ESTA LÍNEA ES CORRECTA Y DEBE ESTAR ARRIBA
const axios = require("axios"); 

// [MP HANDLER DEBUG] El archivo mercadoPago-handlers.js ha sido cargado por Node.js (require).
console.log(
  "[MP HANDLER DEBUG] El archivo mercadoPago-handlers.js ha sido cargado por Node.js (require)."
);

const { ipcMain } = require("electron");
const { v4: uuidv4 } = require("uuid");
const {
  createOrderForQR,
  findPaymentByReference,
  listPayments,
} = require("../services/mercadoPago-Service"); // ✅ ESTA ES LA LÍNEA YA CORREGIDA
function registerMercadoPagoHandlers(models, sequelize) {
  // ✅ AÑADIMOS ESTE LOG DE DIAGNÓSTICO
  console.log(
    "[MP HANDLER DEBUG] La función registerMercadoPagoHandlers() ha sido llamada por main.js."
  );

  const { Usuario } = models;

  // Handler para obtener la lista de Cajas (POS)
  ipcMain.handle("get-mp-pos-list", async (event, { accessToken }) => {
    console.log(
      "[MP HANDLER DEBUG] El handler 'get-mp-pos-list' ha sido invocado."
    );
    if (!accessToken) {
      return { success: false, message: "Se requiere el Access Token." };
    }
    try {
      const url = "https://api.mercadopago.com/pos";
      const headers = { Authorization: `Bearer ${accessToken}` };
      const response = await axios.get(url, { headers });

      if (response.data && Array.isArray(response.data.results)) {
        return { success: true, data: response.data.results };
      }
      return {
        success: false,
        message: "No se encontraron cajas en la respuesta de MP.",
      };
    } catch (error) {
      // --- ESTE ES EL LOG MÁS IMPORTANTE ---
      // Imprimirá TODO el objeto de error, sea cual sea la causa.
      console.error("FALLO COMPLETO en get-mp-pos-list:", error);

      const message =
        error.response?.data?.message ||
        "Error de comunicación con Mercado Pago.";
      return { success: false, message };
    }
  });
  // Handler para crear una orden de cobro con QR
  ipcMain.handle("create-mp-order", async (event, { total }) => {
    // ---- INICIO DEL BLOQUE DE DIAGNÓSTICO ----
    console.log("--- [DIAGNÓSTICO QR] --- Se ha invocado 'create-mp-order'.");
    try {
      const adminConfig = await Usuario.findOne({
        where: { rol: "administrador" },
        raw: true,
      });

      // ESTE ES EL LOG MÁS IMPORTANTE. NOS DIRÁ QUÉ ESTÁ ENCONTRANDO LA APP.
      console.log("ADMIN CONFIG ENCONTRADO DESDE LA CAJA:", adminConfig);

      if (
        !adminConfig ||
        !adminConfig.mp_access_token ||
        !adminConfig.mp_user_id ||
        !adminConfig.mp_pos_id
      ) {
        console.error("VALIDACIÓN FALLIDA: Las credenciales en adminConfig son incompletas.");
        return {
          success: false,
          message: "La configuración de Mercado Pago está incompleta.",
        };
      }
      
      console.log("VALIDACIÓN EXITOSA: Las credenciales parecen completas. Pasando al servicio...");

      const mpConfig = {
        accessToken: adminConfig.mp_access_token,
        userId: adminConfig.mp_user_id,
        posId: adminConfig.mp_pos_id, // <--- LÍNEA CORREGIDA

      };

      const amount = total;
      const externalReference = `venta-${uuidv4()}`;

      await createOrderForQR(mpConfig, amount, externalReference);

      return { success: true, externalReference };
    } catch (error) {
      console.error("Error CATASTRÓFICO en el handler 'create-mp-order':", error);
      return { success: false, message: error.message };
    }
    // ---- FIN DEL BLOQUE DE DIAGNÓSTICO ----
  });

  // Handler para consultar el estado de un pago (si lo necesitas)
  ipcMain.handle(
    "check-mp-payment-status",
    async (event, { externalReference }) => {
      try {
        const admin = await Usuario.findOne({
          where: { rol: "administrador" },
        });
        if (!admin || !admin.mp_access_token)
          throw new Error("Falta Access Token.");
        const payment = await findPaymentByReference(
          admin.mp_access_token,
          externalReference
        );
        if (payment) {
          return { success: true, status: payment.status };
        }
        return { success: true, status: "pending" };
      } catch (error) {
        return {
          success: false,
          message: "Error al consultar el estado del pago.",
        };
      }
    }
  );

  // Handler para obtener la lista de transacciones
  ipcMain.handle("get-mp-transactions", async (event, filters) => {
    try {
      const adminConfig = await Usuario.findOne({
        where: { rol: "administrador" },
        raw: true,
      });
      if (!adminConfig || !adminConfig.mp_access_token) {
        throw new Error("El Access Token de Mercado Pago no está configurado.");
      }
      const payments = await listPayments(adminConfig.mp_access_token, filters);
      return { success: true, data: payments };
    } catch (error) {
      return {
        success: false,
        message: "Error al comunicarse con Mercado Pago.",
      };
    }
  });
}

module.exports = { registerMercadoPagoHandlers };
