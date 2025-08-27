// src/database/models/Subscription.js
module.exports = (sequelize) => {
  const { DataTypes } = require("sequelize");

  const Subscription = sequelize.define("Subscription", {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },

    // Clave de licencia actual (local)
    license_key: { type: DataTypes.STRING, allowNull: false },

    // Datos cacheados desde el backend de licencias
    plan:   { type: DataTypes.STRING },                          // "single" | "multi"
    status: { type: DataTypes.STRING, defaultValue: "inactive" },// "active"|"warning"|"disabled"
    expires_at: { type: DataTypes.DATE },
    days_left:  { type: DataTypes.INTEGER, defaultValue: 0 },
    features:   { type: DataTypes.JSON, defaultValue: {} },

    // Trazas
    last_checked_at: { type: DataTypes.DATE },
    last_sync_at:    { type: DataTypes.DATE },

    // multi-tenant (dueño en la nube)
    cloud_tenant_id: { type: DataTypes.STRING },

    // Mercado Pago (opcional para abrir portal)
    mp_preapproval_id: { type: DataTypes.STRING }
  }, {
    indexes: [
      { fields: ["cloud_tenant_id"] },
      { fields: ["status"] }
    ]
  });

  return Subscription;
};
