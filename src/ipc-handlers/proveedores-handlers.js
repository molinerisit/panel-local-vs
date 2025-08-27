// src/ipc-handlers/proveedores-handlers.js (VERSIÓN FINAL Y ROBUSTA)
const { ipcMain } = require('electron');
const { Op } = require('sequelize');

function registerProveedoresHandlers(models, sequelize) { 
  const { Proveedor, Producto, Insumo } = models;

  // Handler para la lista principal. Usa raw: true para eficiencia.
  ipcMain.handle("get-proveedores", async () => {
    try {
      return await Proveedor.findAll({ order: [["nombreEmpresa", "ASC"]], raw: true });
    } catch (error) {
      console.error("Error en get-proveedores:", error);
      return [];
    }
  });

  // Handler para obtener los datos de UN solo proveedor para el formulario de edición.
  ipcMain.handle("get-proveedor-by-id", async (event, proveedorId) => {
    if (!proveedorId) return null;
    try {
        const proveedor = await Proveedor.findByPk(proveedorId, {
            include: [
                { model: Producto, as: 'productos', attributes: ['id'], through: { attributes: [] } },
                { model: Insumo, as: 'insumos', attributes: ['id'], through: { attributes: [] } }
            ]
        });
        if (!proveedor) return null;
        
        const data = proveedor.toJSON();
        data.productoIds = data.productos.map(p => p.id);
        data.insumoIds = data.insumos.map(i => i.id);
        delete data.productos;
        delete data.insumos;
        
        return data;
    } catch (error) {
        console.error("Error en get-proveedor-by-id:", error);
        return null;
    }
  });

  // Handler para guardar (crear o actualizar).
  ipcMain.handle("guardar-proveedor", async (event, data) => {
    const { proveedorData, productoIds, insumoIds } = data;
    const t = await sequelize.transaction();
    try {
      let proveedor;
      if (proveedorData.id) {
        proveedor = await Proveedor.findByPk(proveedorData.id, { transaction: t });
        if (!proveedor) {
          await t.rollback();
          return { success: false, message: 'El proveedor que intentas editar ya no existe.' };
        }
        await proveedor.update(proveedorData, { transaction: t });
      } else {
        proveedor = await Proveedor.create(proveedorData, { transaction: t });
      }

      if (proveedor) {
        await proveedor.setProductos(productoIds || [], { transaction: t });
        await proveedor.setInsumos(insumoIds || [], { transaction: t });
      }

      await t.commit();
      return { success: true };
    } catch (error) {
      await t.rollback();
      console.error("Error al guardar proveedor:", error);
      return { success: false, message: `Error al guardar: ${error.message}` };
    }
  });

  // Handler para eliminar.
  ipcMain.handle("eliminar-proveedor", async (event, proveedorId) => {
    if (!proveedorId) {
        return { success: false, message: 'ID de proveedor inválido.' };
    }
    try {
      const result = await Proveedor.destroy({ where: { id: proveedorId } });
      if (result > 0) {
        return { success: true };
      }
      return { success: false, message: 'No se encontró el proveedor para eliminar.' };
    } catch (error) {
      console.error("Error al eliminar proveedor:", error);
      if (error.name === 'SequelizeForeignKeyConstraintError') {
        return { success: false, message: 'No se puede eliminar un proveedor con compras asociadas.' };
      }
      return { success: false, message: `Error al eliminar: ${error.message}` };
    }
  });

  // Handler para obtener productos e insumos para el formulario.
  ipcMain.handle("get-productos-insumos", async () => {
    try {
      const [productos, insumos] = await Promise.all([
        Producto.findAll({ attributes: ['id', 'nombre'], order: [['nombre', 'ASC']], raw: true }),
        Insumo.findAll({ attributes: ['id', 'nombre'], order: [['nombre', 'ASC']], raw: true })
      ]);
      return { productos, insumos };
    } catch (error) {
      console.error("Error al obtener productos e insumos:", error);
      return { productos: [], insumos: [] };
    }
  });
}

module.exports = { registerProveedoresHandlers };