// src/ipc-handlers/insumos-handlers.js (VERSIÓN FINAL CORREGIDA)
const { ipcMain } = require('electron');
const { Op } = require('sequelize');

function registerInsumosHandlers(models, sequelize) {
  const { Insumo, InsumoDepartamento, InsumoFamilia } = models;

  ipcMain.handle("get-insumos", async (event, filtro) => {
    try {
      const options = {
        include: [
          { model: InsumoDepartamento, as: 'departamento', attributes: ['nombre'] },
          { model: InsumoFamilia, as: 'familia', attributes: ['nombre'] }
        ],
        order: [["nombre", "ASC"]]
      };
      if (filtro) {
        options.where = { nombre: { [Op.like]: `%${filtro}%` } };
      }
      const insumos = await Insumo.findAll(options);
      return insumos.map(i => {
          const plainInsumo = i.toJSON();
          return {
              ...plainInsumo,
              departamentoNombre: plainInsumo.departamento?.nombre,
              familiaNombre: plainInsumo.familia?.nombre
          };
      });
    } catch (error) {
      console.error("Error en get-insumos:", error);
      return [];
    }
  });

  // ✅ HANDLER CORREGIDO: Ahora incluye las relaciones y no usa 'raw: true'
  ipcMain.handle("get-insumo-by-id", async (event, insumoId) => {
    if (!insumoId) return null;
    try {
      const insumo = await Insumo.findByPk(insumoId, {
        include: [
          { model: InsumoDepartamento, as: 'departamento' },
          { model: InsumoFamilia, as: 'familia' }
        ]
      });
      return insumo ? insumo.toJSON() : null;
    } catch (error) {
      console.error("Error en get-insumo-by-id:", error);
      return null;
    }
  });

  ipcMain.handle("guardar-insumo", async (event, data) => {
    try {
      if (!data.nombre) {
        return { success: false, message: "El nombre es obligatorio." };
      }
      if (data.id) {
        await Insumo.update(data, { where: { id: data.id } });
      } else {
        await Insumo.create(data);
      }
      return { success: true };
    } catch (error) {
      console.error("Error en guardar-insumo:", error);
      return { success: false, message: error.message };
    }
  });

  ipcMain.handle("eliminar-insumo", async (event, insumoId) => {
    try {
      const result = await Insumo.destroy({ where: { id: insumoId } });
      if (result > 0) return { success: true };
      return { success: false, message: "Insumo no encontrado." };
    } catch (error) {
      console.error("Error en eliminar-insumo:", error);
      return { success: false, message: error.message };
    }
  });

  // Handler unificado para clasificaciones
  ipcMain.handle('get-insumo-clasificaciones', async () => {
    try {
      const [departamentos, familias] = await Promise.all([
        InsumoDepartamento.findAll({ order: [['nombre', 'ASC']], raw: true }),
        InsumoFamilia.findAll({ order: [['nombre', 'ASC']], raw: true })
      ]);
      return { departamentos, familias };
    } catch (error) {
      console.error("Error en get-insumo-clasificaciones:", error);
      return { departamentos: [], familias: [] };
    }
  });

  // Handlers para crear nuevas clasificaciones
  ipcMain.handle('guardar-insumo-departamento', async (event, data) => {
    try {
      const nuevoDepto = await InsumoDepartamento.create({ nombre: data.nombre });
      return { success: true, message: 'Departamento creado.', data: nuevoDepto.toJSON() };
    } catch (error) {
      console.error("Error en guardar-insumo-departamento:", error);
      return { success: false, message: 'El nombre ya existe o es inválido.' };
    }
  });

  ipcMain.handle('guardar-insumo-familia', async (event, data) => {
    try {
      const nuevaFamilia = await InsumoFamilia.create({
        nombre: data.nombre,
        InsumoDepartamentoId: data.InsumoDepartamentoId
      });
      return { success: true, message: 'Familia creada.', data: nuevaFamilia.toJSON() };
    } catch (error) {
      console.error("Error en guardar-insumo-familia:", error);
      return { success: false, message: 'El nombre ya existe o es inválido.' };
    }
  });
}

module.exports = { registerInsumosHandlers };