module.exports = (sequelize, DataTypes) => {
  const LoginLog = sequelize.define("LoginLog", {
    timestamp: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    cnt: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
  }, {
    tableName: 'loginlogs',
    timestamps: true,
  });

  LoginLog.associate = (models) => {
   
    LoginLog.belongsTo(models.Tlm, {
      foreignKey: "tlmEmpID",   // 'tlmEmpID' is the foreign key in LoginLog
      targetKey: "TLMEmpID",    // 'tlmEmpID' is the primary key in Tlm
    });
  };

  return LoginLog;
};

