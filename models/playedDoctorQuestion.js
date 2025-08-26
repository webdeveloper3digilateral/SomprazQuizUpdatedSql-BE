const { customAlphabet } = require('nanoid');
const nanoid = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 6); // 6-char ID

'use strict';
module.exports = (sequelize, DataTypes) => {
  const PlayedDoctorQuestion = sequelize.define("PlayedDoctorQuestion", {

    id: {
      type: DataTypes.STRING(6),
      allowNull: false,
      primaryKey: true,
      unique: true,
      defaultValue: () => nanoid(),
    },
    doctorName: {
      type: DataTypes.STRING,
      allowNull: false
    },
    questionObjId: {
      type: DataTypes.STRING,
      allowNull: false
    }
  }, {
    tableName: 'playeddoctorquestion',
    timestamps: true,
  });

  // Hook for generating a unique ID before creating the record
  // PlayedDoctorQuestion.beforeCreate(async (playedDoctorQuestion) => {
  //   let unique = false;
  //   let attempt = 0;

  //   while (!unique && attempt < 10) {
  //     const tempId = nanoid();
  //     const exists = await PlayedDoctorQuestion.findOne({ where: { id: tempId } });
  //     if (!exists) {
  //       playedDoctorQuestion.id = tempId;
  //       unique = true;
  //     }
  //     attempt++;
  //   }

  //   if (!unique) {
  //     throw new Error('Could not generate a unique PlayedDoctorQuestion ID');
  //   }
  // });

  PlayedDoctorQuestion.associate = (models) => {
  PlayedDoctorQuestion.belongsTo(models.Doctor, { foreignKey: 'doctorName' });
// PlayedDoctorQuestion.belongsTo(models.Category, { foreignKey: 'categoryId' });
PlayedDoctorQuestion.belongsTo(models.QuestionMatrix, { foreignKey: 'questionObjId' });
  }

  return PlayedDoctorQuestion;
};
