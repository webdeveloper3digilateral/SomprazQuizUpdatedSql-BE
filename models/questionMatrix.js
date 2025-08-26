module.exports = (sequelize, DataTypes) => {
    const QuestionMatrix = sequelize.define("QuestionMatrix", {
      questionObjId: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false,
        primaryKey: true,
      },
      question: DataTypes.STRING,
      category: DataTypes.STRING,
      level: DataTypes.STRING,
      usage: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      correctFlag: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      },
      wrongFlag: {
        type: DataTypes.INTEGER,
        defaultValue: 0,
      }
      // playedDoctors: {
      //   type: DataTypes.JSON, 
      //   defaultValue: [],
      // },
    }, {
      tableName: 'questionmatrices',
      timestamps: true,
    });

    QuestionMatrix.associate = (models) => {
      QuestionMatrix.hasMany(models.PlayedDoctorQuestion, {
        foreignKey: "questionObjId",
        as: "playedDoctors",
      });
    }
    
    
  
    return QuestionMatrix;
  };
  