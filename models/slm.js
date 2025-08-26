const { Sequelize } = require('sequelize');


module.exports = (sequelize, DataTypes) => {
  const Slm = sequelize.define('Slm', {
    id: {
      type: DataTypes.UUID,
      allowNull: false,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    SLMEmpID: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
    },
    SLMName: {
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
      defaultValue: Sequelize.NOW()
    },
    status: {
      type: DataTypes.STRING,
      defaultValue: 'Active',
    },
  }, {
    tableName: 'slms',
    timestamps: true,
  });

  Slm.associate = (models) => {
    //  Slm.belongsTo(models.Tlm, { foreignKey: 'tlmId', targetKey: 'TLMEmpID', as: 'tlm'  }); //"as" included bcoz of error in console
    // Clean, single association to Tlm using business key and correct alias
  Slm.belongsTo(models.Tlm, { as: 'tlm', foreignKey: 'tlmId', targetKey: 'TLMEmpID' });

  // 2025-07-09: Added belongsToMany association for TLM via TlmSlm join table to enable correct join table population during Excel upload and other bulk operations. This ensures tlmslm is populated when using slm.addTlm(tlm), which is required for reporting and hierarchy features.
  Slm.belongsToMany(models.Tlm, {
    through: 'tlmslm',
    foreignKey: 'slmId',       // references Slm.SLMEmpID
    otherKey: 'tlmId',         // references Tlm.TLMEmpID
    sourceKey: 'SLMEmpID',     // <-- IMPORTANT
    targetKey: 'TLMEmpID',     // <-- IMPORTANT
    as: 'tlmsMany'
  });
  // Slm.belongsToMany(models.Tlm, {
  //   through: 'TlmSlm',
  //   foreignKey: 'slmId',
  //   otherKey: 'tlmId',
  //   as: 'tlmsMany'
  // });

  Slm.belongsToMany(models.Flm, {
    through: 'slmflm',
    foreignKey: 'slmId',
    otherKey: 'flmId',
    as: 'flms',
    sourceKey: 'SLMEmpID',    // for getusersflat
    targetKey: 'FLMEmpID'     // for getusersflat
  });

    
    Slm.hasMany(models.LoginLogSlm, {
      foreignKey: 'SLMEmpID',
      as: 'loginLogs',
    });

    // Slm.hasMany(Flm, { as: 'flms', foreignKey: 'slmId' });//tlmadminsidereports
   
  };

  return Slm;
};
