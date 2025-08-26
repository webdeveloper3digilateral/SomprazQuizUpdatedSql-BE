module.exports = (sequelize, DataTypes) => {
    const LoginLogFlm = sequelize.define('LoginLogFlm', {
      timestamp: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW, 
      },
      cnt: {
        type: DataTypes.INTEGER,
        defaultValue: 0, 
      },
    }, {
      tableName: 'loginlogflm',
      timestamps: true,
    });
  
    LoginLogFlm.associate = (models) => {
      
      LoginLogFlm.belongsTo(models.Flm, {
        foreignKey: 'flmEmpID',  
        targetKey: 'FLMEmpID',   
        as: 'flm',
      });
    };

    return LoginLogFlm;
  };
  