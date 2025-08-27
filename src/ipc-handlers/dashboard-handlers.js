// src/ipc-handlers/dashboard-handlers.js (VERSIÓN FINAL Y DEFINITIVA)
const { ipcMain } = require("electron");
const { Op } = require("sequelize");

function registerDashboardHandlers(models, sequelize) {
  ipcMain.handle(
    "get-dashboard-stats",
    async (event, { dateFrom, dateTo, familiaId, departamentoId }) => {
      try {
        const startDate = new Date(dateFrom);
        const endDate = new Date(dateTo);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);

        const dateWhere = {
          createdAt: { [Op.gte]: startDate, [Op.lte]: endDate },
        };

        let productIdsToFilter = null;
        if (familiaId) {
          const products = await models.Producto.findAll({
            where: { FamiliaId: familiaId },
            attributes: ["id"],
            raw: true,
          });
          productIdsToFilter = products.map((p) => p.id);
        } else if (departamentoId) {
          const products = await models.Producto.findAll({
            attributes: ["id"],
            include: [
              {
                model: models.ProductoFamilia,
                as: "familia",
                attributes: [],
                required: true,
                where: { DepartamentoId: departamentoId },
              },
            ],
            raw: true,
          });
          productIdsToFilter = products.map((p) => p.id);
        }

        const ventaIdsQuery = { where: dateWhere, attributes: ["id"] };
        if (productIdsToFilter && productIdsToFilter.length > 0) {
          ventaIdsQuery.include = [
            {
              model: models.DetalleVenta,
              as: "detalles",
              attributes: [],
              required: true,
              where: { ProductoId: { [Op.in]: productIdsToFilter } },
            },
          ];
        }
        const ventaIds = (await models.Venta.findAll(ventaIdsQuery)).map(
          (v) => v.id
        );

        if (ventaIds.length === 0) {
          return {
            success: true,
            stats: {
              totalFacturado: 0,
              numeroVentas: 0,
              ticketPromedio: 0,
              gananciaBruta: 0,
              margenGanancia: 0,
              productosMasVendidos: [],
              ventasPorDia: [],
              totalFacturadoAnterior: 0,
              totalComprasproducto: 0,
              totalGastosFijos: 0,
            },
          };
        }

        const whereClause = { id: { [Op.in]: ventaIds } };
        const ventasPeriodo = await models.Venta.findAll({
          where: whereClause,
          raw: true,
        });
        const totalFacturado = ventasPeriodo.reduce(
          (sum, venta) => sum + venta.total,
          0
        );
        const numeroVentas = ventasPeriodo.length;
        const ticketPromedio =
          numeroVentas > 0 ? totalFacturado / numeroVentas : 0;

        // ✅ CORRECCIÓN #1: Añadido "as: 'producto'"
        const detallesVenta = await models.DetalleVenta.findAll({
          include: [
            {
              model: models.Producto,
              as: "producto",
              attributes: ["precioCompra"],
              required: true,
            },
          ],
          where: { VentaId: { [Op.in]: ventaIds } },
        });

        const gananciaBruta = detallesVenta.reduce((sum, detalle) => {
          const costo = detalle.producto?.precioCompra || 0;
          const gananciaItem =
            (detalle.precioUnitario - costo) * detalle.cantidad;
          return sum + gananciaItem;
        }, 0);
        const margenGanancia =
          totalFacturado > 0 ? (gananciaBruta / totalFacturado) * 100 : 0;

        // ✅ CORRECCIÓN #2: Añadido "as: 'producto'"
        const productosMasVendidos = await models.DetalleVenta.findAll({
          where: { VentaId: { [Op.in]: ventaIds } },
          attributes: [
            "ProductoId",
            [sequelize.fn("SUM", sequelize.col("cantidad")), "total_vendido"],
          ],
          include: [
            {
              model: models.Producto,
              as: "producto",
              attributes: ["nombre"],
              required: true,
            },
          ],
          group: ["ProductoId", "producto.id", "producto.nombre"],
          order: [[sequelize.literal("total_vendido"), "DESC"]],
          limit: 5,
        });

        const ventasPorDia = await models.Venta.findAll({
          attributes: [
            [sequelize.fn("DATE", sequelize.col("createdAt")), "fecha"],
            [sequelize.fn("SUM", sequelize.col("total")), "total_diario"],
          ],
          where: whereClause,
          group: [sequelize.fn("DATE", sequelize.col("createdAt"))],
          order: [[sequelize.fn("DATE", sequelize.col("createdAt")), "ASC"]],
          raw: true,
        });

        const diffDias = (endDate - startDate) / (1000 * 60 * 60 * 24);
        const fechaInicioPeriodoAnterior = new Date(startDate);
        fechaInicioPeriodoAnterior.setDate(
          fechaInicioPeriodoAnterior.getDate() - Math.ceil(diffDias)
        );
        const fechaFinPeriodoAnterior = new Date(startDate);
        fechaFinPeriodoAnterior.setDate(fechaFinPeriodoAnterior.getDate() - 1);

        const ventaIdsAnterioresQuery = {
          where: {
            createdAt: {
              [Op.gte]: fechaInicioPeriodoAnterior,
              [Op.lte]: fechaFinPeriodoAnterior,
            },
          },
          attributes: ["id"],
        };
        if (productIdsToFilter && productIdsToFilter.length > 0) {
          ventaIdsAnterioresQuery.include = [
            {
              model: models.DetalleVenta,
              as: "detalles",
              attributes: [],
              required: true,
              where: { ProductoId: { [Op.in]: productIdsToFilter } },
            },
          ];
        }
        const ventaIdsAnteriores = (
          await models.Venta.findAll(ventaIdsAnterioresQuery)
        ).map((v) => v.id);
        const totalFacturadoAnterior =
          (await models.Venta.sum("total", {
            where: { id: { [Op.in]: ventaIdsAnteriores } },
          })) || 0;

        const totalComprasproducto =
          (await models.Compra.sum("total", {
            where: { fecha: { [Op.gte]: startDate, [Op.lte]: endDate } },
          })) || 0;
        const totalGastosFijos = (await models.GastoFijo.sum("monto")) || 0;

        return {
          success: true,
          stats: {
            totalFacturado,
            numeroVentas,
            ticketPromedio,
            gananciaBruta,
            margenGanancia,
            productosMasVendidos,
            ventasPorDia,
            totalFacturadoAnterior,
            totalComprasproducto,
            totalGastosFijos,
          },
        };
      } catch (error) {
        console.error("Error al obtener estadísticas del dashboard:", error);
        return { success: false, message: error.message };
      }
    }
  );
}

module.exports = { registerDashboardHandlers };
