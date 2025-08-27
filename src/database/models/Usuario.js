// src/database/models/Usuario.js
const { DataTypes } = require('sequelize');
const bcrypt = require('bcrypt');

module.exports = (sequelize) => {
  const Usuario = sequelize.define('Usuario', {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },

    nombre:   { type: DataTypes.STRING, allowNull: false, unique: true },
    password: { type: DataTypes.STRING, allowNull: false },
    rol:      { type: DataTypes.STRING, allowNull: false },

    permisos: { type: DataTypes.JSON, allowNull: true },

    config_puerto_scanner:   { type: DataTypes.STRING, allowNull: true },
    config_puerto_impresora: { type: DataTypes.STRING, allowNull: true },

    mp_access_token: { type: DataTypes.STRING, allowNull: true },
    mp_pos_id:       { type: DataTypes.STRING, allowNull: true },
    mp_user_id:      { type: DataTypes.STRING, allowNull: true },

    config_balanza:         { type: DataTypes.JSON, allowNull: true },
    config_recargo_credito: { type: DataTypes.FLOAT, allowNull: true, defaultValue: 0 },

    nombre_negocio: { type: DataTypes.STRING, allowNull: true },
    slogan_negocio: { type: DataTypes.STRING, allowNull: true },
    footer_ticket:  { type: DataTypes.STRING, allowNull: true },
    logo_url:       { type: DataTypes.STRING, allowNull: true },

    config_descuento_efectivo: { type: DataTypes.FLOAT, allowNull: true, defaultValue: 0 },

    facturacion_activa: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },

    config_arqueo_caja: { type: DataTypes.JSON, allowNull: true },

    // Sync + Licencia (local)
    sync_enabled: { type: DataTypes.BOOLEAN, defaultValue: false, allowNull: false },
    sync_api_url: { type: DataTypes.STRING, allowNull: true },

    license_key: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, allowNull: false },
    subscription_status: { type: DataTypes.JSON, allowNull: true },

    // AFIP
    afip_cuit:     { type: DataTypes.STRING },
    afip_pto_vta:  { type: DataTypes.INTEGER },
    afip_cert_path:{ type: DataTypes.STRING },
    afip_key_path: { type: DataTypes.STRING }
  }, {
    tableName: 'Usuario',
    timestamps: true,
    paranoid: true
  });

  Usuario.prototype.validPassword = async function(password) {
    console.log('--- [BCRYPT-DEBUG] ---');
    console.log(`   - Plain: "${password}"`);
    console.log(`   - Hash : "${this.password}"`);
    const ok = await bcrypt.compare(password, this.password);
    console.log(`Resultado compare: ${ok}`);
    console.log('----------------------');
    return ok;
  };

  return Usuario;
};
