

module.exports = (sequelize, DataTypes) => {
    const Mr = sequelize.define("Mr", {
      USERNAME: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      id: {
        type: DataTypes.UUID,
        allowNull: false,
        primaryKey: true,
        defaultValue: DataTypes.UUIDV4,
      },
      MRID: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
      },
      PASSWORD: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      EMAIL: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      ROLE: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      HQ: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      REGION: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      ZONE: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      BUSINESSUNIT: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      DOJ: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      lastSync: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      mrSpendTime: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      activeCount: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
    }, {
      tableName: 'mrs',
      timestamps: true,
    });
  

    Mr.associate = (models) => {
      Mr.belongsTo(models.Flm, { foreignKey: 'flmId', targetKey: 'FLMEmpID',  });
  
  
      Mr.belongsToMany(models.Flm, {
        through: 'flmmr',
        foreignKey: 'MRID',
        otherKey: 'FLMEmpID',
        sourceKey: 'MRID', // Use business key for join
        targetKey: 'FLMEmpID', // Use business key for join
        as: 'flms',
      });
  
  
      Mr.hasMany(models.LoginLogMr, {
        foreignKey: 'MRID',
        sourceKey: 'MRID',  
        as: 'loginLogs',
      });

      Mr.hasMany(models.Doctor, {
        foreignKey: "mrReference",
        sourceKey: 'MRID',
        as: "Doctors",
      });
    Mr.hasMany(models.FlmMr, { as: 'FlmMrForMr', foreignKey: 'MRID' });

    };

  
    return Mr;
  };
  