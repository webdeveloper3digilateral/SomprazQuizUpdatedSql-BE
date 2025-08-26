'use strict';
module.exports = (sequelize, DataTypes) => {
  const SlmFlm = sequelize.define('SlmFlm', {
    slmId: {
      type: DataTypes.STRING, 
      allowNull: false,
      references: {
        model: 'Slms',
        key: 'SLMEmpID', 
      },
      onDelete: 'CASCADE',
    },
    flmId: {
      type: DataTypes.STRING,
      allowNull: false,
      references: {
        model: 'Flms',
        key: 'FLMEmpID',
      },
      onDelete: 'CASCADE',
    },
  }, {
    tableName: 'slmflm',
    timestamps: true,
  });

  SlmFlm.associate = function(models) {
    SlmFlm.belongsTo(models.Slm, { foreignKey: 'slmId', targetKey: 'SLMEmpID' });
    SlmFlm.belongsTo(models.Flm, { foreignKey: 'flmId', targetKey: 'FLMEmpID' });
  };

  return SlmFlm;
};
