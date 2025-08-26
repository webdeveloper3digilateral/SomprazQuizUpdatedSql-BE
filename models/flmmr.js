'use strict';
module.exports = (sequelize, DataTypes) => {
  const FlmMr = sequelize.define('FlmMr', {
    FLMEmpID: {
      type: DataTypes.STRING,
      primaryKey: true,
    },
    MRID: {
      type: DataTypes.STRING,
      primaryKey: true,
    },
  }, {
    tableName: 'flmmr',
    timestamps: true,
  });

  FlmMr.associate = function(models) {
    FlmMr.belongsTo(models.Mr, { as: 'FlmMr', foreignKey: 'MRID' });
  };

  return FlmMr;
};
