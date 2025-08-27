// src/database/models/InsumoFamilia.js
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const InsumoFamilia = sequelize.define('InsumoFamilia', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },

    nombre: { type: DataTypes.STRING, allowNull: false },

    InsumoDepartamentoId: { type: DataTypes.UUID, allowNull: false },

    // ---- sync/multi-tenant ----
    cloud_tenant_id: { type: DataTypes.STRING, allowNull: true },
    cloud_id:        { type: DataTypes.STRING, allowNull: true },
    dirty:           { type: DataTypes.BOOLEAN, defaultValue: false }
  }, {
    tableName: 'insumo_familias',
    timestamps: true,
    paranoid: true,
    indexes: [
      { fields: ['cloud_tenant_id'] },
      { fields: ['updatedAt'] },
      { fields: ['dirty'] },
      // Útil si querés evitar duplicados por depto+nombre
      { unique: true, fields: ['InsumoDepartamentoId', 'nombre'] }
    ]
  });

  return InsumoFamilia;
};
