module.exports = (sequelize, DataTypes) => {
  const LoginLogMr = sequelize.define("LoginLogMr", {
    MRID: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    timestamp: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    cnt: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    }
  }, {
    tableName: 'loginlogmr',
    timestamps: true,
  });

  LoginLogMr.associate = (models) => {
    LoginLogMr.belongsTo(models.Mr, {
      foreignKey: 'MRID',
      targetKey: 'MRID',
      as:'mr'
    });
  };

  return LoginLogMr;
};
