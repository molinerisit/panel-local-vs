const { ipcMain } = require('electron');
const { Op } = require('sequelize'); // Asegúrate de importar Op

function registerCajaHandlers(models) {
  const { ArqueoCaja, Venta } = models;

  // Handler para obtener el estado actual de la caja (abierta o cerrada)
  ipcMain.handle('get-estado-caja', async () => {
    try {
      const cajaAbierta = await ArqueoCaja.findOne({ where: { estado: 'ABIERTA' }, order: [['fechaApertura', 'DESC']] });
      return { cajaAbierta: cajaAbierta ? cajaAbierta.toJSON() : null };
    } catch (error) {
      console.error("Error al obtener estado de caja:", error);
      return { error: error.message };
    }
  });

  // Handler para registrar una nueva apertura de caja
  ipcMain.handle('abrir-caja', async (event, { montoInicial, usuarioId }) => {
    try {
      const cajaYaAbierta = await ArqueoCaja.findOne({ where: { estado: 'ABIERTA' } });
      if (cajaYaAbierta) {
        return { success: false, message: 'Ya existe una caja abierta. Debe cerrarla antes de abrir una nueva.' };
      }
      const nuevoArqueo = await ArqueoCaja.create({ montoInicial, UsuarioId: usuarioId });
      return { success: true, arqueo: nuevoArqueo.toJSON() };
    } catch (error) {
      console.error("Error al abrir caja:", error);
      return { success: false, message: error.message };
    }
  });

   // ✅ NUEVO HANDLER AÑADIDO
    ipcMain.handle('get-all-cierres-caja', async () => {
        try {
            return await ArqueoCaja.findAll({
                where: { estado: 'CERRADA' },
                include: [{
                    model: Usuario,
                    as: 'usuario',
                    attributes: ['nombre'] // Solo traemos el nombre del usuario
                }],
                order: [['fechaCierre', 'DESC']] // Los más recientes primero
            });
        } catch (error) {
            console.error("Error en 'get-all-cierres-caja':", error);
            return [];
        }
    });

    // ✅ NUEVO HANDLER para pre-calcular el resumen del cierre
ipcMain.handle('get-resumen-cierre', async (event, arqueoId) => {
    try {
        const arqueo = await ArqueoCaja.findByPk(arqueoId);
        if (!arqueo) throw new Error('Arqueo no encontrado.');

        // Busca todas las ventas realizadas durante este arqueo
        const ventas = await Venta.findAll({
            where: {
                createdAt: { [Op.gte]: arqueo.fechaApertura },
                ArqueoCajaId: arqueoId // Asegurarnos de que pertenezcan a este arqueo
            },
            raw: true
        });

        // Calcula los totales por método de pago
        let totalEfectivo = 0, totalDebito = 0, totalCredito = 0, totalQR = 0;
        ventas.forEach(v => {
            if (v.metodoPago === 'Efectivo') totalEfectivo += v.total;
            if (v.metodoPago === 'Débito') totalDebito += v.total;
            if (v.metodoPago === 'Crédito') totalCredito += v.total;
            if (v.metodoPago === 'QR') totalQR += v.total;
        });
        
        const montoEstimado = arqueo.montoInicial + totalEfectivo;

        return {
            success: true,
            resumen: {
                montoInicial: arqueo.montoInicial,
                totalEfectivo, totalDebito, totalCredito, totalQR,
                montoEstimado
            }
        };
    } catch (error) {
        console.error("Error en 'get-resumen-cierre':", error);
        return { success: false, message: error.message };
    }
});

  // Handler para registrar un cierre de caja y calcular los totales
  ipcMain.handle('cerrar-caja', async (event, { arqueoId, montoFinalReal, observaciones }) => {
    try {
      const arqueo = await ArqueoCaja.findByPk(arqueoId);
      if (!arqueo || arqueo.estado === 'CERRADA') {
        return { success: false, message: 'El arqueo no existe o ya fue cerrado.' };
      }

      // Calcular totales de ventas desde la fecha de apertura de este arqueo específico
      const ventas = await Venta.findAll({
        where: { createdAt: { [Op.gte]: arqueo.fechaApertura } }
      });

      let totalEfectivo = 0, totalDebito = 0, totalCredito = 0, totalQR = 0;
      ventas.forEach(v => {
        // Asegurarse de que no se cuenten ventas de un arqueo posterior si hay superposición (poco probable)
        if (!v.fechaCierre || v.fechaCierre <= new Date()) {
            if (v.metodoPago === 'Efectivo') totalEfectivo += v.total;
            if (v.metodoPago === 'Débito') totalDebito += v.total;
            if (v.metodoPago === 'Crédito') totalCredito += v.total;
            if (v.metodoPago === 'QR') totalQR += v.total;
        }
      });
      
      const montoEstimado = arqueo.montoInicial + totalEfectivo;

      // Actualizar el registro del arqueo con los datos del cierre
      arqueo.fechaCierre = new Date();
      arqueo.totalVentasEfectivo = totalEfectivo;
      arqueo.totalVentasDebito = totalDebito;
      arqueo.totalVentasCredito = totalCredito;
      arqueo.totalVentasQR = totalQR;
      arqueo.montoFinalEstimado = montoEstimado;
      arqueo.montoFinalReal = montoFinalReal;
      arqueo.diferencia = montoFinalReal - montoEstimado;
      arqueo.observaciones = observaciones;
      arqueo.estado = 'CERRADA';
      
      await arqueo.save();
      
      return { success: true, resultado: arqueo.toJSON() };
    } catch (error) {
      console.error("Error al cerrar caja:", error);
      return { success: false, message: error.message };
    }
  });
}

module.exports = { registerCajaHandlers };