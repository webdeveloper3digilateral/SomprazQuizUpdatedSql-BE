'use strict';
module.exports = (sequelize, DataTypes) => {
  const TlmSlm = sequelize.define('TlmSlm', {
    tlmId: {
      type: DataTypes.STRING,
      allowNull: false,
      primaryKey: true,
      references: {
        model: 'Tlms',
        key: 'TLMEmpID',
      },
      onDelete: 'CASCADE',
    },
    slmId: {
      type: DataTypes.STRING,
      allowNull: false,
      primaryKey: true,
      references: {
        model: 'Slms',
        key: 'SLMEmpID',
      },
      onDelete: 'CASCADE',
    },
  }, {
    tableName: 'tlmslm',
    timestamps: true,
    id: false, // Prevent Sequelize from adding 'id' column
  });

  TlmSlm.associate = function(models) {
    TlmSlm.belongsTo(models.Tlm, { foreignKey: 'tlmId', targetKey: 'TLMEmpID' });
    TlmSlm.belongsTo(models.Slm, { foreignKey: 'slmId', targetKey: 'SLMEmpID' });
  };

  return TlmSlm;
};
