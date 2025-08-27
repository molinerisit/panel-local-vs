// src/database/models/Venta.js
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Venta = sequelize.define('Venta', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },

    metodoPago: { type: DataTypes.STRING, allowNull: false },
    total:      { type: DataTypes.FLOAT, allowNull: false },
    montoPagado:{ type: DataTypes.FLOAT, allowNull: true },
    vuelto:     { type: DataTypes.FLOAT, allowNull: true },

    recargo:         { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
    montoDescuento:  { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },

    ClienteId: { type: DataTypes.UUID, allowNull: true },
    dniCliente:{ type: DataTypes.STRING, allowNull: true },

    facturada: { type: DataTypes.BOOLEAN, defaultValue: false },

    // ---- sync/multi-tenant ----
    cloud_tenant_id: { type: DataTypes.STRING, allowNull: true },
    cloud_id:        { type: DataTypes.STRING, allowNull: true },
    dirty:           { type: DataTypes.BOOLEAN, defaultValue: false }
  }, {
    tableName: 'ventas',
    timestamps: true,
    paranoid: true,
    indexes: [
      { fields: ['cloud_tenant_id'] },
      { fields: ['updatedAt'] },
      { fields: ['dirty'] }
    ]
  });

  return Venta;
};
