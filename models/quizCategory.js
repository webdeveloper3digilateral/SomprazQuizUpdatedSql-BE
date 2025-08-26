const { customAlphabet } = require('nanoid');
const nanoid = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 6);

module.exports = (sequelize, DataTypes) => {
  const QuizCategory = sequelize.define("QuizCategory", {
    id: {
      type: DataTypes.STRING(6),
      allowNull: false,
      primaryKey: true,
      unique: true,
    },
    categoryName: DataTypes.STRING,
    isPlayed: {
      type: DataTypes.STRING,
      defaultValue: "false",
    },
    TotalPoints: DataTypes.INTEGER,
    doc: DataTypes.DATE,
    startTime: DataTypes.STRING,
    endTime: DataTypes.STRING,
    doctorId: {
      type: DataTypes.STRING(6), // same type as Doctor.doctorId
      allowNull: false,
      references: {
        model: 'Doctors',
        key: 'id',
      },
    },
  }, {
    tableName: 'quizcategory',
    timestamps: true,
  });

  QuizCategory.beforeValidate(async (quiz, options) => {
    if (!quiz.id) {
      let isUnique = false;
      let attempt = 0;

      while (!isUnique && attempt < 10) {
        const tempId = nanoid();
        const existing = await QuizCategory.findOne({ where: { id: tempId } });
        if (!existing) {
          quiz.id = tempId;
          isUnique = true;
        }
        attempt++;
      }

      if (!isUnique) {
        throw new Error("Unable to generate unique QuizCategory ID after 10 attempts");
      }
    }
  });

  QuizCategory.associate = (models) => {
    QuizCategory.belongsTo(models.Doctor, {
      foreignKey: "doctorId",
      targetKey: "doctorId",
      as: "Doctor",
    });
  };

  return QuizCategory;
};



// module.exports = (sequelize, DataTypes) => {
//   const QuizCategory = sequelize.define("QuizCategory", {
//     categoryName: DataTypes.STRING,
//     isPlayed: {
//       type: DataTypes.STRING,
//       defaultValue: "false",
//     },
//     TotalPoints: DataTypes.INTEGER,
//     doc: DataTypes.DATE,
//     startTime: DataTypes.STRING,
//     endTime: DataTypes.STRING,
//   });

//   QuizCategory.associate = (models) => {
//     // console.log("Doctor in QuizCategory association:", models.Doctor);

//     QuizCategory.belongsTo(models.Doctor, {
//       foreignKey: "doctorId",
//       as: "Doctor"
//     });
//   };

//   return QuizCategory;
// };
