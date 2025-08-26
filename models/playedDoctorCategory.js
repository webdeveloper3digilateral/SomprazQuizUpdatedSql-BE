// models/PlayedDoctorCategory.js
const { nanoid } = require("nanoid");

module.exports = (sequelize, DataTypes) => {
  const PlayedDoctorCategory = sequelize.define("PlayedDoctorCategory", {
    id: {
      type: DataTypes.STRING,
      primaryKey: true,
      defaultValue: () => nanoid(6),
    },
    doctorId: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    categoryObjId: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    datePlayed: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  }, {
    tableName: 'playeddoctorcategories',
    timestamps: true,
  });

  PlayedDoctorCategory.associate = (models) => {
    PlayedDoctorCategory.belongsTo(models.CategoryMatrix, {
      foreignKey: "categoryObjId",
      targetKey: "categoryObjId",
      as: "category",
    });
  };

  return PlayedDoctorCategory;
};
