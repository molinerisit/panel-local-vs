// src/ipc-handlers/facturacion-handlers.js
const { ipcMain } = require('electron');
const { generarFacturaAFIP } = require('../services/afip-service');
const { Op } = require('sequelize'); // ✅ AÑADIDO: Necesario para consultas más complejas

function registerFacturacionHandlers(models) { // ✅ CORREGIDO: "async" no es necesario aquí
    const { Venta, Usuario, Cliente, Factura } = models; // ✅ AÑADIDO: Incluimos el modelo Factura

    ipcMain.handle('facturar-venta', async (event, { ventaId, tipoComp }) => {
        try {
            const admin = await Usuario.findOne({ where: { rol: 'administrador' } });
            if (!admin) {
                throw new Error('No se encontró un usuario administrador para obtener la configuración de AFIP.');
            }
            
            const venta = await Venta.findByPk(ventaId);
            if (!venta) {
                throw new Error('La venta no existe.');
            }
            if (venta.facturada) {
                throw new Error('Esta venta ya fue facturada previamente.');
            }

            const cliente = venta.ClienteId ? await Cliente.findByPk(venta.ClienteId) : null;
            
            const resultado = await generarFacturaAFIP({
                venta,
                cliente,
                admin,
                models,
                tipoCompForzado: tipoComp // Desde este panel, el Usuario elige el tipo
            });

            return { success: true, message: resultado.message };

        } catch (error) {
            console.error('ERROR EN EL HANDLER [facturar-venta]:', error);
            // Devolvemos el mensaje de error original que es más descriptivo
            return { success: false, message: error.message };
        }
    });

    // ✅ INICIO: HANDLER AÑADIDO PARA SOLUCIONAR EL ERROR DE LOS LOGS
    /**
     * Devuelve una lista de ventas que ya tienen una factura asociada.
     * En el futuro, esto se usará en el panel de facturación para mostrar el historial.
     */
    ipcMain.handle('get-ventas-con-factura', async () => {
        try {
            // Lógica real que puedes implementar en el futuro:
            const ventasFacturadas = await Venta.findAll({
                where: { facturada: true },
                include: [
                    { model: Factura, as: 'factura', required: true }, // Incluye los datos de la factura
                    { model: Cliente, as: 'cliente' } // Incluye los datos del cliente
                ],
                order: [['createdAt', 'DESC']] // Ordena por las más recientes primero
            });
            return ventasFacturadas;
            
            // Por ahora, para solucionar el error, podríamos simplemente devolver un array vacío:
            // return [];

        } catch (error) {
            console.error("Error en el handler [get-ventas-con-factura]:", error);
            return []; // Devuelve un array vacío en caso de error para no romper el frontend.
        }
    });
    // ✅ FIN: HANDLER AÑADIDO

}

module.exports = { registerFacturacionHandlers };