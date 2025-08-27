// En: src/ipc-handlers/compras.js (VERSIÓN FINAL Y LIMPIA)

const { ipcMain } = require('electron');

function registerComprasHandlers(models, sequelize) {
  // Solo necesitamos los modelos que se usan en el proceso de compra
  const { Compra, DetalleCompra, Producto, Insumo, Proveedor } = models;

  //
  // --- SE HAN ELIMINADO TODOS LOS HANDLERS DE GESTIÓN DE INSUMOS DE ESTE ARCHIVO ---
  // (get-insumos, guardar-insumo, get-insumo-departamentos, etc. ahora viven en insumos.js)
  //

  // --- HANDLER PARA REGISTRAR COMPRA DE MERCADERÍA (PRODUCTOS) ---
  ipcMain.handle('registrar-compra-producto', async (event, data) => {
    const { proveedorId, nroFactura, UsuarioId, items, pago } = data;
    const t = await sequelize.transaction();

    try {
      if (!proveedorId) throw new Error('Se debe seleccionar un proveedor.');
      if (!items || items.length === 0) throw new Error('La compra debe tener al menos un producto.');

      const subtotal = items.reduce((acc, item) => acc + (item.cantidad * item.costoUnitario), 0);
      const descuento = parseFloat(pago.descuento) || 0;
      const recargo = parseFloat(pago.recargo) || 0;
      const totalCompra = subtotal - descuento + recargo;
      const montoAbonado = parseFloat(pago.montoAbonado) || 0;
      const deudaGenerada = totalCompra - montoAbonado;

      let estadoPago = 'Pendiente';
      if (montoAbonado >= totalCompra) estadoPago = 'Pagada';
      else if (montoAbonado > 0) estadoPago = 'Parcial';

      const nuevaCompra = await Compra.create({
        fecha: new Date(), nroFactura, subtotal, descuento, recargo, total: totalCompra,
        metodoPago: pago.metodoPago, montoAbonado, estadoPago, ProveedorId: proveedorId, UsuarioId: UsuarioId
      }, { transaction: t });

      for (const item of items) {
        await DetalleCompra.create({
          cantidad: item.cantidad,
          precioUnitario: item.costoUnitario,
          subtotal: item.cantidad * item.costoUnitario,
          CompraId: nuevaCompra.id,
          ProductoId: item.productoId
        }, { transaction: t });

        const producto = await Producto.findByPk(item.productoId, { transaction: t });
        if (producto) {
          producto.stock += parseFloat(item.cantidad);
          producto.precioCompra = parseFloat(item.costoUnitario);
          if (item.actualizarPrecioVenta && item.nuevoPrecioVenta > 0) {
            producto.precioVenta = parseFloat(item.nuevoPrecioVenta);
          }
          await producto.save({ transaction: t });
        }
      }

      if (deudaGenerada > 0) {
        await Proveedor.increment({ deuda: deudaGenerada }, { where: { id: proveedorId }, transaction: t });
      }

      await t.commit();
      return { success: true, message: `Compra #${nuevaCompra.id} registrada con éxito.` };

    } catch (error) {
      await t.rollback();
      console.error("Error al registrar la compra de mercadería:", error);
      return { success: false, message: error.message };
    }
  });

  // --- HANDLER PARA REGISTRAR COMPRA DE INSUMOS ---
  ipcMain.handle('registrar-compra-insumos', async (event, data) => {
    const { proveedorId, nroFactura, UsuarioId, items, pago } = data;
    const t = await sequelize.transaction();

    try {
      if (!proveedorId) throw new Error('Se debe seleccionar un proveedor.');
      if (!items || items.length === 0) throw new Error('La compra debe tener al menos un insumo.');
      
      const subtotal = items.reduce((acc, item) => acc + (item.cantidad * item.costoUnitario), 0);
      const descuento = parseFloat(pago.descuento) || 0;
      const recargo = parseFloat(pago.recargo) || 0;
      const totalCompra = subtotal - descuento + recargo;
      const montoAbonado = parseFloat(pago.montoAbonado) || 0;
      const deudaGenerada = totalCompra - montoAbonado;
      
      let estadoPago = 'Pendiente';
      if (montoAbonado >= totalCompra) estadoPago = 'Pagada';
      else if (montoAbonado > 0) estadoPago = 'Parcial';

      const nuevaCompra = await Compra.create({
        fecha: new Date(), nroFactura, subtotal, descuento, recargo, total: totalCompra,
        metodoPago: pago.metodoPago, montoAbonado, estadoPago, ProveedorId: proveedorId, UsuarioId: UsuarioId
      }, { transaction: t });

      for (const item of items) {
        await DetalleCompra.create({
          cantidad: item.cantidad,
          precioUnitario: item.costoUnitario,
          subtotal: item.cantidad * item.costoUnitario,
          CompraId: nuevaCompra.id,
          InsumoId: item.insumoId
        }, { transaction: t });

        await Insumo.increment({ stock: parseFloat(item.cantidad) }, { where: { id: item.insumoId }, transaction: t });
        await Insumo.update({ ultimoPrecioCompra: parseFloat(item.costoUnitario) }, { where: { id: item.insumoId }, transaction: t });
      }

      if (deudaGenerada > 0) {
        await Proveedor.increment({ deuda: deudaGenerada }, { where: { id: proveedorId }, transaction: t });
      }

      await t.commit();
      return { success: true, message: `Compra de insumos #${nuevaCompra.id} registrada.` };

    } catch (error) {
      await t.rollback();
      console.error("Error al registrar la compra de insumos:", error);
      return { success: false, message: error.message };
    }
  });
}

module.exports = { registerComprasHandlers };