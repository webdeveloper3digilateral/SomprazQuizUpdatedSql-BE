module.exports = (sequelize, DataTypes) => {
    const LoginLogSlm = sequelize.define("LoginLogSlm", {
      timestamp: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      cnt: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
    }, {
      tableName: 'loginlogslm',
      timestamps: true,
    });
  
    LoginLogSlm.associate = (models) => {
      LoginLogSlm.belongsTo(models.Slm, {
        foreignKey: "slmEmpID",  
        targetKey: 'SLMEmpID',   
        as: 'slm',               
      });
    };

 
    return LoginLogSlm;
  };
  