const { customAlphabet } = require('nanoid');
const nanoid = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 6); // 6-char ID

module.exports = (sequelize, DataTypes) => {
  const AnswerOption = sequelize.define('AnswerOption', {
    id: {
      type: DataTypes.STRING(6),
      allowNull: false,
      primaryKey: true,
      unique: true,
      defaultValue: () => nanoid(), // Use nanoid to generate a default value
    },
    answer: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    isCorrect: {
      type: DataTypes.STRING,
      defaultValue: "false",
    },
    questionId: {
      type: DataTypes.STRING(6),  
      allowNull: false,
      references: {
        model: 'questions',
        key: 'id',
      },
    },
  }, {
    tableName: 'answeroptions',
    timestamps: true,
  });

  AnswerOption.associate = (models) => {
    AnswerOption.belongsTo(models.Question, {
      foreignKey: 'questionId',
      targetKey: 'id',
      as: 'question',
    });
  };

  return AnswerOption;
};


// // models/answerOption.js

// module.exports = (sequelize, DataTypes) => {
//     const AnswerOption = sequelize.define('AnswerOption', {
      
//       answer: {
//         type: DataTypes.STRING,
//         allowNull: false,
//       },
//       isCorrect: {
//         type: DataTypes.BOOLEAN,
//         defaultValue: false,
//       },
//       questionId: {
//         type: DataTypes.INTEGER,
//         allowNull: false,
//         references: {
//           model: 'questions',  
//           key: 'id',           
//         },
//       },
//     }, {
//       tableName: 'answerOptions',
//       timestamps: true,
//     });
  
//     AnswerOption.associate = (models) => {
      
//       AnswerOption.belongsTo(models.Question, {
//         foreignKey: 'questionId',
//         targetKey: 'id',
//         as: 'question',
//       });
//     };
  
//     return AnswerOption;
//   };
  