// src/database/models/ProductoFamilia.js
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ProductoFamilia = sequelize.define('ProductoFamilia', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },

    nombre: { type: DataTypes.STRING, allowNull: false },

    // Sequelize agrega DepartamentoId por la asociación

    // ---- sync/multi-tenant ----
    cloud_tenant_id: { type: DataTypes.STRING, allowNull: true },
    cloud_id:        { type: DataTypes.STRING, allowNull: true },
    dirty:           { type: DataTypes.BOOLEAN, defaultValue: false }
  }, {
    tableName: 'producto_familias',
    timestamps: true,
    paranoid: true,
    indexes: [
      { fields: ['cloud_tenant_id'] },
      { fields: ['updatedAt'] },
      { fields: ['dirty'] },
      // Único por departamento + nombre
      { unique: true, fields: ['DepartamentoId', 'nombre'] }
    ]
  });

  return ProductoFamilia;
};
