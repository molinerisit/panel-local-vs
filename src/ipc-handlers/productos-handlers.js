// En: src/ipc-handlers/productos-handlers.js (VERSIÓN FINAL CORREGIDA)

const { ipcMain, app } = require("electron");
const path = require("path");
const fs = require("fs/promises");

function registerProductosHandlers(models, sequelize) { // Añadimos sequelize como segundo argumento
  const { Producto, ProductoDepartamento, ProductoFamilia } = models;

  ipcMain.handle("get-productos", async () => {
    try {
      const productos = await Producto.findAll({
        include: [
          {
            model: ProductoFamilia,
            as: "familia",
            required: false,
            include: [
              {
                model: ProductoDepartamento,
                as: "departamento",
                required: false,
              },
            ],
          },
        ],
        order: [
          [
            { model: ProductoFamilia, as: "familia" },
            { model: ProductoDepartamento, as: "departamento" },
            "nombre",
            "ASC",
          ],
          [{ model: ProductoFamilia, as: "familia" }, "nombre", "ASC"],
          ["nombre", "ASC"],
        ],
      });
      return productos.map((p) => p.toJSON());
    } catch (error) {
      console.error("Error en get-productos:", error);
      return [];
    }
  });

  // ✅ HANDLER CORREGIDO: Ahora incluye los datos de Familia y Departamento
  ipcMain.handle("get-producto-by-id", async (event, productoId) => {
    try {
      const producto = await Producto.findByPk(productoId, {
        include: [
          {
            model: ProductoFamilia,
            as: "familia",
            required: false,
            include: [
              {
                model: ProductoDepartamento,
                as: "departamento",
                required: false,
              },
            ],
          },
        ],
      });
      return producto ? producto.toJSON() : null;
    } catch (error) {
      console.error("Error en get-producto-by-id:", error);
      return null;
    }
  });

  ipcMain.handle("get-clasificaciones", async () => {
    try {
      const [departamentos, familias] = await Promise.all([
        ProductoDepartamento.findAll({ order: [["nombre", "ASC"]], raw: true }),
        ProductoFamilia.findAll({ order: [["nombre", "ASC"]], raw: true }),
      ]);
      return { departamentos, familias };
    } catch (error) {
      console.error("Error en get-clasificaciones:", error);
      return { departamentos: [], familias: [] };
    }
  });

  ipcMain.handle("guardar-producto", async (event, productoData) => {
    try {
      if (productoData.imagen_base64) {
        const imageBuffer = Buffer.from(productoData.imagen_base64, "base64");
        const filename = `producto_${Date.now()}.jpg`;
        const imageDir = path.join(
          app.getPath("userData"),
          "images",
          "productos"
        );
        await fs.mkdir(imageDir, { recursive: true });
        const imagePath = path.join(imageDir, filename);
        productoData.imagen_url = path.join("images", "productos", filename);
        await fs.writeFile(imagePath, imageBuffer);
      }
      delete productoData.imagen_base64;
      if (productoData.id) {
        await Producto.update(productoData, { where: { id: productoData.id } });
      } else {
        await Producto.create(productoData);
      }
      return { success: true };
    } catch (error) {
      if (error.name === "SequelizeUniqueConstraintError") {
        const campo = Object.keys(error.fields)[0];
        if (campo === "nombre")
          return {
            success: false,
            message: "Ya existe un producto con ese nombre.",
          };
        if (campo === "codigo_barras")
          return {
            success: false,
            message: "El código de barras ya está en uso.",
          };
      }
      console.error("Error al guardar producto:", error);
      return {
        success: false,
        message: "Ocurrió un error inesperado al guardar.",
      };
    }
  });

  ipcMain.handle("eliminar-producto", async (event, productoId) => {
    try {
      const res = await Producto.destroy({ where: { id: productoId } });
      return { success: res > 0 };
    } catch (error) {
      return { success: false, message: error.message };
    }
  });

  ipcMain.handle("toggle-producto-activo", async (event, productoId) => {
    try {
      const producto = await Producto.findByPk(productoId);
      if (producto) {
        producto.activo = !producto.activo;
        await producto.save();
      }
      return { success: true };
    } catch (error) {
      return { success: false, message: error.message };
    }
  });

  ipcMain.handle("guardar-departamento", async (event, data) => {
    try {
      if (!data.nombre)
        return { success: false, message: "El nombre es obligatorio." };
      const [nuevoDepto, created] = await ProductoDepartamento.findOrCreate({
        where: { nombre: data.nombre },
        defaults: data,
      });
      if (!created)
        return { success: false, message: "El departamento ya existe." };
      return { success: true, data: nuevoDepto.toJSON() };
    } catch (error) {
      console.error("Error en guardar-departamento:", error);
      return { success: false, message: "Error al guardar el departamento." };
    }
  });

  ipcMain.handle("guardar-familia", async (event, data) => {
    try {
      if (!data.nombre || !data.DepartamentoId)
        return { success: false, message: "Faltan datos obligatorios." };
      const [nuevaFamilia, created] = await ProductoFamilia.findOrCreate({
        where: { nombre: data.nombre, DepartamentoId: data.DepartamentoId },
        defaults: data,
      });
      if (!created)
        return {
          success: false,
          message: "La familia ya existe en este departamento.",
        };
      return { success: true, data: nuevaFamilia.toJSON() };
    } catch (error) {
      console.error("Error en guardar-familia:", error);
      return { success: false, message: "Error al guardar la familia." };
    }
  });
}

module.exports = { registerProductosHandlers };
