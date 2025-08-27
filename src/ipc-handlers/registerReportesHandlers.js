const { ipcMain } = require("electron");
const { Op } = require("sequelize");

// La función se llama registerReportesHandlers
function registerReportesHandlers(models, sequelize) {
  ipcMain.handle(
    "get-rentabilidad-report",
    async (event, { dateFrom, dateTo, familiaId, departamentoId }) => {
      try {
        const startDate = new Date(dateFrom);
        const endDate = new Date(dateTo);
        startDate.setHours(0, 0, 0, 0);
        endDate.setHours(23, 59, 59, 999);

        // --- 1. Calcular Ingresos, CMV y Ganancia Bruta ---
        const { totalFacturado, gananciaBruta, cmv } = await calcularVentasYGanancia(
          models,
          { startDate, endDate, familiaId, departamentoId }
        );

        // --- 2. Calcular Gastos Operativos ---
        
        // Suma todos los sueldos de la tabla Empleados. 
        // Nota: Esto calcula el costo mensual total actual, no lo pagado en el período.
        const sueldos = await models.Empleado.sum('sueldo') || 0;

        // Suma todos los gastos fijos dentro del período seleccionado
        const gastosFijos = await models.GastoFijo.sum('monto', {
            // ¡CORRECCIÓN APLICADA! Usamos createdAt
            where: { createdAt: { [Op.gte]: startDate, [Op.lte]: endDate } }
        }) || 0;
        
        // Suma todas las compras de mercadería dentro del período seleccionado
        const comprasproducto = await models.Compra.sum('total', {
            where: { fecha: { [Op.gte]: startDate, [Op.lte]: endDate } }
        }) || 0;
        
        const totalGastos = sueldos + gastosFijos + comprasproducto;
        const gananciaNeta = gananciaBruta - totalGastos;

        return {
          success: true,
          report: {
            totalFacturado,
            cmv, // Costo de Mercadería Vendida
            gananciaBruta,
            sueldos,
            gastosFijos,
            comprasproducto,
            totalGastos,
            gananciaNeta,
          },
        };
      } catch (error) {
        console.error("Error al generar reporte de rentabilidad:", error);
        return { success: false, message: error.message };
      }
    }
  );
}

// Función auxiliar para no repetir código entre el dashboard y este reporte
async function calcularVentasYGanancia(models, { startDate, endDate, familiaId, departamentoId }) {
    const dateWhere = { createdAt: { [Op.gte]: startDate, [Op.lte]: endDate } };
    let productIdsToFilter = null;

    if (familiaId) {
        const products = await models.Producto.findAll({ where: { FamiliaId: familiaId }, attributes: ["id"], raw: true });
        productIdsToFilter = products.map((p) => p.id);
    } else if (departamentoId) {
        const products = await models.Producto.findAll({
            attributes: ["id"],
            include: [{ model: models.Familia, attributes: [], required: true, where: { DepartamentoId: departamentoId } }],
            raw: true,
        });
        productIdsToFilter = products.map((p) => p.id);
    }

    const ventaIdsQuery = { where: dateWhere, attributes: ["id"] };
    if (productIdsToFilter && productIdsToFilter.length > 0) {
        ventaIdsQuery.include = [{
            model: models.DetalleVenta, as: "detalles", attributes: [],
            required: true, where: { ProductoId: { [Op.in]: productIdsToFilter } },
        }];
    }

    const ventaIds = (await models.Venta.findAll(ventaIdsQuery)).map((v) => v.id);
    
    if (ventaIds.length === 0) {
        return { totalFacturado: 0, gananciaBruta: 0, cmv: 0 };
    }

    const totalFacturado = await models.Venta.sum("total", { where: { id: { [Op.in]: ventaIds } } }) || 0;

    const detallesVenta = await models.DetalleVenta.findAll({
        include: [{ model: models.Producto, attributes: ["precioCompra"], required: true }],
        where: { VentaId: { [Op.in]: ventaIds } },
    });

    let gananciaBruta = 0;
    let cmv = 0; // Costo de Mercadería Vendida

    detallesVenta.forEach(detalle => {
        const costoDelProducto = detalle.Producto.precioCompra || 0;
        const costoTotalItem = costoDelProducto * detalle.cantidad;
        const ventaTotalItem = detalle.precioUnitario * detalle.cantidad;
        
        gananciaBruta += (ventaTotalItem - costoTotalItem);
        cmv += costoTotalItem;
    });

    return { totalFacturado, gananciaBruta, cmv };
}

// Aseguramos que la exportación sea correcta
module.exports = { registerReportesHandlers };