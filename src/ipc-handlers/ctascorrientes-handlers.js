const { ipcMain } = require('electron');
const { Op } = require('sequelize');

function registerCtascorrientesHandlers (models) {
  const { Cliente, Proveedor } = models;

  // Handler para obtener todos los clientes con deuda > 0
  ipcMain.handle('get-clientes-con-deuda', async () => {
    try {
      const clientes = await Cliente.findAll({
        where: {
          deuda: { [Op.gt]: 0 } // Op.gt significa "greater than" (mayor que)
        },
        order: [['apellido', 'ASC'], ['nombre', 'ASC']],
        raw: true
      });
      return { success: true, data: clientes };
    } catch (error) {
      console.error("Error al obtener clientes con deuda:", error);
      return { success: false, message: error.message };
    }
  });

  // Handler para obtener todos los proveedores con deuda > 0
  ipcMain.handle('get-proveedores-con-deuda', async () => {
    try {
      const proveedores = await Proveedor.findAll({
        where: {
          deuda: { [Op.gt]: 0 }
        },
        order: [['nombreEmpresa', 'ASC']],
        raw: true
      });
      return { success: true, data: proveedores };
    } catch (error) {
      console.error("Error al obtener proveedores con deuda:", error);
      return { success: false, message: error.message };
    }
  });

  // Handler para registrar un pago de un cliente
  ipcMain.handle('registrar-pago-cliente', async (event, { clienteId, monto }) => {
    try {
      if (!clienteId || !monto || monto <= 0) {
        throw new Error("Datos de pago inválidos.");
      }
      const cliente = await Cliente.findByPk(clienteId);
      if (!cliente) {
        throw new Error("Cliente no encontrado.");
      }
      // Sequelize permite hacer operaciones matemáticas directamente en la actualización
      await cliente.decrement('deuda', { by: monto });
      
      return { success: true, message: "Pago registrado con éxito." };
    } catch (error) {
      console.error("Error al registrar pago de cliente:", error);
      return { success: false, message: error.message };
    }
  });

  // Handler para registrar un abono a un proveedor
  ipcMain.handle('registrar-abono-proveedor', async (event, { proveedorId, monto }) => {
    try {
      if (!proveedorId || !monto || monto <= 0) {
        throw new Error("Datos de abono inválidos.");
      }
      const proveedor = await Proveedor.findByPk(proveedorId);
      if (!proveedor) {
        throw new Error("Proveedor no encontrado.");
      }
      await proveedor.decrement('deuda', { by: monto });

      return { success: true, message: "Abono registrado con éxito." };
    } catch (error) {
      console.error("Error al registrar abono a proveedor:", error);
      return { success: false, message: error.message };
    }
  });
}

module.exports = { registerCtascorrientesHandlers  };