// src/ipc-handlers/ventas-handlers.js (VERSIÓN FINAL CON CORRECCIÓN DE CORTE)

const { ipcMain, app } = require("electron");
const { Op } = require("sequelize");
const path = require("path");
const fs = require("fs");
const { exec } = require("child_process");

const printer = require("node-thermal-printer");
const { PosPrinter } = require("electron-pos-printer");

const { generarFacturaAFIP } = require("../services/afip-service");
const { findPaymentByReference } = require("../services/mercadoPago-Service");

function registerVentasHandlers(models, sequelize) {
  const { Producto, Venta, DetalleVenta, Cliente, Usuario, Factura } = models;

ipcMain.handle("imprimir-ticket", async (event, { recibo, nombreImpresora }) => {
  try {
    if (!recibo || typeof recibo !== "string") {
      throw new Error("El recibo no es un string válido");
    }

    await PosPrinter.print(
      [
        {
          type: "text",
          value: recibo, // Enviamos el string completo
          style: { fontSize: 12, fontFamily: "Arial", align: "left" },
        },
      ],
      {
        preview: false,
        silent: true,
        printerName: nombreImpresora,
      }
    );

    console.log(`[IMPRIMIR-TICKET] Ticket enviado correctamente`);
    return { success: true };
  } catch (error) {
    console.error(`[IMPRIMIR-TICKET] Error al imprimir:`, error);
    return { success: false, message: error.message || error.toString() };
  }
});


  // --- El resto de los handlers se mantienen intactos ---

  ipcMain.handle("get-ventas", async (event, filters) => {
    try {
      const { fechaInicio, fechaFin } = filters;
      const whereClause = {};
      if (fechaInicio && fechaFin) {
        whereClause.createdAt = {
          [Op.between]: [new Date(fechaInicio), new Date(fechaFin)],
        };
      }
      const ventas = await Venta.findAll({
        where: whereClause,
        include: [
          {
            model: DetalleVenta,
            as: "detalles",
            include: [{ model: Producto, as: "producto", paranoid: false }],
          },
          {
            model: Cliente,
            as: "cliente",
            attributes: ["nombre", "apellido", "dni"],
          },
          { model: Usuario, as: "usuario", attributes: ["nombre"] },
          { model: Factura, as: "factura" },
        ],
        order: [["createdAt", "DESC"]],
      });
      return ventas.map((v) => v.toJSON());
    } catch (error) {
      console.error("Error al obtener ventas:", error);
      return [];
    }
  });

  ipcMain.handle("busqueda-inteligente", async (event, texto) => {
    if (!texto) return null;
    try {
      const admin = await Usuario.findOne({
        where: { rol: "administrador" },
        raw: true,
      });
      const configBalanza = admin ? admin.config_balanza : null;
      if (
        configBalanza &&
        configBalanza.prefijo &&
        texto.startsWith(configBalanza.prefijo)
      ) {
        const codigoInicio = configBalanza.codigo_inicio - 1;
        const valorInicio = configBalanza.valor_inicio - 1;
        const codigoProducto = texto.substring(
          codigoInicio,
          codigoInicio + configBalanza.codigo_longitud
        );
        const valorStr = texto.substring(
          valorInicio,
          valorInicio + configBalanza.valor_longitud
        );
        const valor = parseFloat(valorStr) / (configBalanza.valor_divisor || 1);
        const producto = await Producto.findOne({
          where: { codigo_barras: codigoProducto },
        });
        if (producto) {
          const productoJson = producto.toJSON();
          if (configBalanza.tipo_valor === "peso") {
            productoJson.cantidad = valor;
          } else {
            productoJson.cantidad = 1;
            productoJson.precioVenta = valor;
          }
          return productoJson;
        }
      }
      const isNumeric = /^\d+(\.\d+)?$/.test(texto);
      const whereClause = isNumeric
        ? { codigo_barras: texto }
        : {
            [Op.or]: [
              { codigo_barras: texto },
              { nombre: { [Op.like]: `%${texto}%` } },
            ],
          };
      const producto = await Producto.findOne({ where: whereClause });
      return producto ? producto.toJSON() : null;
    } catch (error) {
      console.error("Error en búsqueda inteligente:", error);
      return null;
    }
  });

  ipcMain.handle("registrar-venta", async (event, ventaData) => {
    const t = await sequelize.transaction();
    const {
      detalles,
      metodoPago,
      ClienteId,
      dniCliente,
      UsuarioId,
      montoPagado,
      externalReference,
    } = ventaData;
    try {
      if (!detalles || detalles.length === 0)
        throw new Error("No hay items en la venta.");
      let subtotalCalculado = 0;
      for (const item of detalles) {
        subtotalCalculado += item.precioUnitario * item.cantidad;
      }
      const adminConfig = await Usuario.findOne({
        where: { rol: "administrador" },
        transaction: t,
        raw: true,
      });
      const recargoPorcentaje = adminConfig?.config_recargo_credito || 0;
      const descuentoEfectivoPorcentaje =
        adminConfig?.config_descuento_efectivo || 0;
      let descuentoTotalCalculado = 0;
      let descuentoCliente = 0;
      let descuentoEfectivo = 0;
      let cliente = null;
      if (ClienteId) {
        cliente = await Cliente.findByPk(ClienteId, { transaction: t });
      } else if (dniCliente) {
        [cliente] = await Cliente.findOrCreate({
          where: { dni: dniCliente },
          defaults: { nombre: "Cliente Ocasional", descuento: 0 },
          transaction: t,
        });
      }
      if (cliente && cliente.descuento > 0) {
        descuentoCliente = subtotalCalculado * (cliente.descuento / 100);
      }
      if (metodoPago === "Efectivo" && descuentoEfectivoPorcentaje > 0) {
        descuentoEfectivo =
          (subtotalCalculado - descuentoCliente) *
          (descuentoEfectivoPorcentaje / 100);
      }
      descuentoTotalCalculado = descuentoCliente + descuentoEfectivo;
      const totalConDescuento = subtotalCalculado - descuentoTotalCalculado;
      const recargoCalculado =
        metodoPago === "Crédito"
          ? totalConDescuento * (recargoPorcentaje / 100)
          : 0;
      const totalFinal = totalConDescuento + recargoCalculado;
      const montoPagadoFinal =
        metodoPago === "Efectivo" ? montoPagado || 0 : totalFinal;
      const vuelto =
        metodoPago === "Efectivo" ? montoPagadoFinal - totalFinal : 0;
      if (metodoPago === "Efectivo" && montoPagadoFinal < totalFinal) {
        throw new Error("El monto pagado es insuficiente.");
      }
      const nuevaVenta = await Venta.create(
        {
          metodoPago,
          total: totalFinal,
          montoPagado: montoPagadoFinal,
          vuelto: vuelto > 0 ? vuelto : 0,
          dniCliente,
          montoDescuento: descuentoTotalCalculado,
          recargo: recargoCalculado,
          UsuarioId,
          ClienteId: cliente ? cliente.id : null,
          facturada: false,
        },
        { transaction: t }
      );
      for (const item of detalles) {
        await DetalleVenta.create(
          {
            VentaId: nuevaVenta.id,
            ProductoId: item.ProductoId,
            cantidad: item.cantidad,
            precioUnitario: item.precioUnitario,
            subtotal: item.cantidad * item.precioUnitario,
            nombreProducto: item.nombreProducto,
          },
          { transaction: t }
        );
        if (item.ProductoId && !String(item.ProductoId).startsWith("manual-")) {
          await Producto.increment(
            { stock: -item.cantidad },
            { where: { id: item.ProductoId }, transaction: t }
          );
        }
      }
      let datosPagoMP = null;
      if (metodoPago === "QR" && externalReference) {
        if (adminConfig && adminConfig.mp_access_token) {
          await new Promise((resolve) => setTimeout(resolve, 1500));
          const payment = await findPaymentByReference(
            adminConfig.mp_access_token,
            externalReference
          );
          if (payment) {
            datosPagoMP = {
              id: payment.id,
              status: payment.status,
              date_approved: payment.date_approved,
            };
          }
        }
      }
      await t.commit();
      return {
        success: true,
        ventaId: nuevaVenta.id,
        message: `Venta #${nuevaVenta.id} registrada.`,
        datosRecibo: {
          items: detalles,
          total: totalFinal,
          descuento: descuentoTotalCalculado,
          recargo: recargoCalculado,
          metodoPago,
          montoPagado: montoPagadoFinal,
          vuelto,
          dniCliente,
        },
        datosPagoMP,
      };
    } catch (error) {
      await t.rollback();
      console.error("Error al registrar la venta:", error);
      return {
        success: false,
        message: error.message || "Error al guardar la venta.",
      };
    }
  });

  ipcMain.handle("registrar-venta-y-facturar", async (event, ventaData) => {
    const resultadoVenta = await ipcMain.handle("registrar-venta", ventaData);
    if (!resultadoVenta.success) {
      return resultadoVenta;
    }
    try {
      const venta = await Venta.findByPk(resultadoVenta.ventaId);
      const cliente = venta.ClienteId
        ? await Cliente.findByPk(venta.ClienteId)
        : null;
      const admin = await Usuario.findOne({ where: { rol: "administrador" } });
      const resultadoFactura = await generarFacturaAFIP({
        venta,
        cliente,
        admin,
        models,
      });
      return {
        ...resultadoVenta,
        success: true,
        message: `${resultadoVenta.message} ${resultadoFactura.message}`,
      };
    } catch (facturaError) {
      console.error("Venta guardada, pero Facturación falló:", facturaError);
      let errorMessage = facturaError.message;
      if (
        errorMessage.includes("getaddrinfo ENOTFOUND") ||
        errorMessage.includes("ERR_NAME_NOT_RESOLVED") ||
        errorMessage.includes("ECONNRESET")
      ) {
        errorMessage =
          "No se pudo conectar con los servidores de AFIP. Verifica tu conexión a internet y el firewall.";
      }
      return {
        ...resultadoVenta,
        success: true,
        message: `${resultadoVenta.message} PERO NO SE PUDO FACTURAR: ${errorMessage}`,
      };
    }
  });
}

module.exports = { registerVentasHandlers };
