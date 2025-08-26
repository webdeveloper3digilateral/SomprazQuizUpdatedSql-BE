
module.exports = (sequelize, DataTypes) => {
  const Admin = sequelize.define("Admin", {
    name: {
      type: DataTypes.STRING,
    },
    id: {
      type: DataTypes.UUID,
      allowNull: false,
      primaryKey: true,
      defaultValue: DataTypes.UUIDV4,
    },
    AdminId: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    // role: {
    //   type: DataTypes.ENUM("DEFAULT_ADMIN" , "SUPER_ADMIN", "CONTENT_ADMIN", "REPORT_ADMIN"),
    //   defaultValue: "DEFAULT_ADMIN",
    // },
    // SUPER_ADMIN_COUNT: {
    //   type: DataTypes.INTEGER,
    //   defaultValue: 0,
    // },
    Password: {
      type: DataTypes.STRING,
    },
    Gender: {
      type: DataTypes.STRING,
    },
    MobileNumber: {
      type: DataTypes.STRING,
    },
    status: {
      type: DataTypes.STRING,
      defaultValue: "Active",
    },
  }, {
    tableName: 'admins',
    timestamps: true,
  });

  Admin.associate = (models) => {
    
    Admin.belongsToMany(models.Tlm, {
      through: "admintlm",
      foreignKey: "adminId",
      otherKey: "tlmId",
      sourceKey: "AdminId",
      targetKey: "TLMEmpID",
	as: "Tlms"
    });
  };

  return Admin;
};
