module.exports = (sequelize, DataTypes) => {
    const CategoryMatrix = sequelize.define("CategoryMatrix", {
      categoryObjId: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false,
        primaryKey: true,
      },
      name: DataTypes.STRING,
      description: DataTypes.STRING,
      isActive: {
        type: DataTypes.STRING,
        defaultValue: "false",
      },
      usage: DataTypes.INTEGER,
      // playedDoctors: {
      //   type: DataTypes.JSON, 
      //   defaultValue: [],
      // },
    }, {
      tableName: 'categorymatrices',
      timestamps: true,
    });


    CategoryMatrix.associate = (models) => {
      CategoryMatrix.hasMany(models.PlayedDoctorCategory, {
        foreignKey: "categoryObjId",
        sourceKey: "categoryObjId",
        as: "playedDoctors", 
      });
    };
  
    return CategoryMatrix;
  };
  