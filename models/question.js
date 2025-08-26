const { customAlphabet } = require('nanoid');
const nanoid = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 6); // A-Z + 0-9

module.exports = (sequelize, DataTypes) => {
  const Question = sequelize.define('Question', {
    id: {
      type: DataTypes.STRING(6),
      allowNull: false,
      primaryKey: true,
      unique: true
    },
    question: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    category: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    level: {
      type: DataTypes.ENUM('Easy', 'Medium', 'Hard'),
      allowNull: false,
    },
  }, {
    tableName: 'questions',
    timestamps: true,
  });

  
  Question.beforeValidate(async (question, options) => {
    if (!question.id) {
      let isUnique = false;
      let attempt = 0;

      while (!isUnique && attempt < 10) {
        const tempId = nanoid();
        const existing = await Question.findOne({ where: { id: tempId } });
        if (!existing) {
          question.id = tempId;
          isUnique = true;
        }
        attempt++;
      }

      if (!isUnique) {
        throw new Error("Unable to generate unique Question ID after 10 attempts");
      }
    }
  });


  Question.associate = (models) => {
    Question.hasMany(models.AnswerOption, {
      foreignKey: 'questionId',
      as: 'answerOptions',
      sourceKey: 'id'
    });
  };

  return Question;
};


// module.exports = (sequelize, DataTypes) => {
//     const Question = sequelize.define('Question', {
//       question: {
//         type: DataTypes.STRING,
//         allowNull: false,
//       },
//       category: {
//         type: DataTypes.STRING,
//         allowNull: false,
//       },
//       level: {
//         type: DataTypes.ENUM('easy', 'medium', 'hard'),
//         allowNull: false,
//       },
//     }, {
//       tableName: 'questions',
//       timestamps: true,
//     });
  
//     Question.associate = (models) => {

//       Question.hasMany(models.AnswerOption, {
//         foreignKey: 'questionId',
//         as: 'answerOptions',
//         sourceKey: 'id' 
//       });
//     };
  
//     return Question;
//   };
  