
module.exports = (sequelize, DataTypes) => {
  const Tlm = sequelize.define('Tlm', {
    id: {
      type: DataTypes.UUID,
      allowNull: false,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    TLMEmpID: {
      type: DataTypes.STRING,
      unique: true,
      allowNull: false,
    },
    TLMName: DataTypes.STRING,
    Password: DataTypes.STRING,
    HQ: DataTypes.STRING,
    ZONE: DataTypes.STRING,
    status: {
      type: DataTypes.STRING,
      defaultValue: 'Active',
    },
  }, {
    tableName: 'tlms',
    timestamps: true,
  });

  Tlm.associate = models => {
   
    // Use only one association for SLMs under TLM, with correct alias and business key
    Tlm.hasMany(models.Slm, {
      as: 'slms',
      foreignKey: 'tlmId',
      sourceKey: 'TLMEmpID'
    });

    // 2025-07-09: Added belongsToMany association for SLM via TlmSlm join table to enable correct join table population during Excel upload and other bulk operations. This ensures tlmslm is populated when using tlm.addSlm(slm), which is required for reporting and hierarchy features.
    Tlm.belongsToMany(models.Slm, {
      through: 'tlmslm',
      foreignKey: 'tlmId',       // references Tlm.TLMEmpID
      otherKey: 'slmId',         // references Slm.SLMEmpID
      sourceKey: 'TLMEmpID',     // <-- IMPORTANT
      targetKey: 'SLMEmpID',     // <-- IMPORTANT
      as: 'slmsMany'
    });
    // Tlm.belongsToMany(models.Slm, {
    //   through: 'TlmSlm',
    //   foreignKey: 'tlmId',
    //   otherKey: 'slmId',
    //   as: 'slmsMany'
    // });

    //   } catch (err) { console.error('SLM debug error:', err.message); }
    // }, 5000); // Delay to allow model sync

    Tlm.hasMany(models.LoginLog, { foreignKey: 'tlmEmpID' }); 
    Tlm.belongsToMany(models.Admin, {
      through: 'admintlm',
      foreignKey: 'tlmId',
    });}

  return Tlm;
};
