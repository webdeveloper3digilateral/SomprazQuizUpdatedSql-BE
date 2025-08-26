const { customAlphabet } = require('nanoid');
const nanoid = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 6);

module.exports = (sequelize, DataTypes) => {
  const QuizReportData = sequelize.define("QuizReportData", {
    id: {
      type: DataTypes.STRING(6),
      allowNull: false,
      primaryKey: true,
      // unique: true,
      defaultValue: () => nanoid()
    },
    quizType: DataTypes.STRING,
    categoryName: DataTypes.STRING,
    isPlayed: {
      type: DataTypes.STRING,
      defaultValue: "false",
    },
    TotalPoints: DataTypes.INTEGER,
    doc: DataTypes.STRING,
    startTime: DataTypes.STRING,
    endTime: DataTypes.STRING,
    totalTime: DataTypes.INTEGER,
    doctorId: {
      type: DataTypes.STRING(6),
      allowNull: false,
    },
  }, {
    tableName: 'quizreportdata',
    timestamps: true,
  });

  // // Hook to generate unique id
  // QuizReportData.beforeValidate(async (record, options) => {
  //   if (!record.id) {
  //     let isUnique = false;
  //     let attempt = 0;

  //     while (!isUnique && attempt < 10) {
  //       const tempId = nanoid();
  //       const existing = await QuizReportData.findOne({ where: { id: tempId } });
  //       if (!existing) {
  //         record.id = tempId;
  //         isUnique = true;
  //       }
  //       attempt++;
  //     }

  //     if (!isUnique) {
  //       throw new Error("Unable to generate unique QuizReportData ID after 10 attempts");
  //     }
  //   }
  // });

  QuizReportData.associate = (models) => {
    QuizReportData.belongsTo(models.Doctor, {
      foreignKey: "doctorId",
      targetKey: "doctorId",
      as: "Doctor",
    });
  };

  return QuizReportData;
};



// module.exports = (sequelize, DataTypes) => {
//     const QuizReportData = sequelize.define("QuizReportData", {
//       quizType: DataTypes.STRING,
//       categoryName: DataTypes.STRING,
//       isPlayed: {
//         type: DataTypes.STRING,
//         defaultValue: "false",
//       },
//       TotalPoints: DataTypes.INTEGER,
//       doc: DataTypes.STRING,
//       startTime: DataTypes.STRING,
//       endTime: DataTypes.STRING,
//       totalTime: DataTypes.INTEGER,
//       doctorId: {
//         type: DataTypes.INTEGER,
//         references: {
//           model: 'Doctors',
//           key: 'id',
//         },
//       }
      
//     });
  
//     QuizReportData.associate = (models) => {
//       QuizReportData.belongsTo(models.Doctor, {
//         foreignKey: "doctorId",
//       });
//     };
  
//     return QuizReportData;
//   };
  