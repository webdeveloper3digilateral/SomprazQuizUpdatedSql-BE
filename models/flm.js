const { Sequelize } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
    const Flm = sequelize.define('Flm', {
      id: {
        type: DataTypes.UUID,
        allowNull: false,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      FLMEmpID: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false,
      },
      BDMName: {
        type: DataTypes.STRING,
      },
      Password: {
        type: DataTypes.STRING,
      },
      HQ: {
        type: DataTypes.STRING,
      },
      REGION: {
        type: DataTypes.STRING,
      },
      ZONE: {
        type: DataTypes.STRING,
      },
      doc: {
        type: DataTypes.DATE,
        defaultValue: Sequelize.NOW,
      },
      status: {
        type: DataTypes.STRING,
        defaultValue: "Active",
      },
    },
  {
    tableName: 'flms',
    timestamps: true,
  });
  
    Flm.associate = (models) => {
      Flm.belongsTo(models.Slm, { foreignKey: 'slmId', targetKey: 'SLMEmpID',  });
  
      Flm.belongsToMany(models.Mr, {
        through: 'flmmr',
        foreignKey: 'FLMEmpID', 
        otherKey: 'MRID',
        sourceKey: 'FLMEmpID',  
        targetKey: 'MRID',      
        as: 'mrs',
      });
  
      Flm.hasMany(models.LoginLogFlm, {
        foreignKey: 'flmEmpID',
        sourceKey: 'FLMEmpID',  
      });

        Flm.belongsToMany(models.Slm, {
        through: 'slmflm',
        // foreignKey: 'FLMEmpID',  //now changed to flmId bcoz while add/updateUser(adminController) found issues//earlier:flmId
        foreignKey: 'flmId',
        otherKey: 'slmId',
        as: 'slms',
        sourceKey: 'FLMEmpID',    // for getusersflat
  targetKey: 'SLMEmpID'     // for getusersflat
      });

      Flm.hasMany(models.FlmMr, { as: 'FlmMrForFlm', foreignKey: 'FLMEmpID' });

    };
  
    return Flm;
  };
  