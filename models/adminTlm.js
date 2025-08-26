'use strict';

module.exports = (sequelize, DataTypes) => {
  const AdminTlm = sequelize.define('AdminTlm', {
    adminId: {
      type: DataTypes.STRING,
      allowNull: false,
	primaryKey: true,
      references: {
        model: 'admins',
        key: 'AdminId',
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
    tlmId: {
      type: DataTypes.STRING,
      allowNull: false,
	    primaryKey: true,
      references: {
        model: 'tlms',
        key: 'TLMEmpID',
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    },
  }, {
    tableName: 'admintlm',
    timestamps: true,
    id: false,
  });

  AdminTlm.associate = (models) => {
    AdminTlm.belongsTo(models.Admin, {
      foreignKey: 'adminId',
      targetKey: 'AdminId',
    });
  
    AdminTlm.belongsTo(models.Tlm, {
      foreignKey: 'tlmId',
      targetKey: 'TLMEmpID',
	    as: 'Tlms'
    });
  };
  
  return AdminTlm;
};
