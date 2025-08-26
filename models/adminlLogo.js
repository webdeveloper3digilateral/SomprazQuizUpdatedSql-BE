const { customAlphabet } = require("nanoid");
const nanoid = customAlphabet("ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", 6);

module.exports = (sequelize, DataTypes) => {
    const AdminLogo = sequelize.define("AdminLogo", {
      logoId: {
        type: DataTypes.STRING(6),
        primaryKey: true,
        unique: true,
        allowNull: false,
      },
      name: {
        type: DataTypes.STRING,
        allowNull: true,
      },
      image: {
        type: DataTypes.STRING,
        allowNull: true,
      },
    }, {
      tableName: 'adminlogos',
      timestamps: true,
    });

    AdminLogo.beforeValidate(async (logo) => {
      if (!logo.logoId) {
        let isUnique = false;
        let attempts = 0;
  
        while (!isUnique && attempts < 10) {
          const tempId = nanoid();
          const existing = await AdminLogo.findOne({ where: { logoId: tempId } });
  
          if (!existing) {
            logo.logoId = tempId;
            isUnique = true;
          }
  
          attempts++;
        }
  
        if (!isUnique) {
          throw new Error("Unable to generate unique logoId after 10 attempts");
        }
      }
    });
  
  
    return AdminLogo;
  };
  