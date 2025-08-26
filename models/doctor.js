const { Sequelize } = require('sequelize');
const { customAlphabet } = require('nanoid');

const nanoid = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 6); 

module.exports = (sequelize, DataTypes) => {
  const Doctor = sequelize.define("Doctor", {
    doctorId: {
      type: DataTypes.STRING(6),
      allowNull: false,
      primaryKey: true,
      unique: true
    },
    doctorName: DataTypes.STRING,
    scCode: {
      type: DataTypes.STRING,
      unique: true
    },
    city: DataTypes.STRING,
    state: DataTypes.STRING,
    locality: DataTypes.STRING,
    speciality: DataTypes.STRING,
    email: DataTypes.STRING,
    pincode: DataTypes.STRING,
    doc: {
      type: DataTypes.DATE,
      defaultValue: Sequelize.NOW,
    },
    DrSpendTime: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    mrReference: {
      type: DataTypes.STRING
    }
  }, {
    tableName: 'doctors',
  });

  // Hook to generate unique doctorId
  Doctor.beforeValidate(async (doctor, options) => {
    if (!doctor.doctorId) {
      let isUnique = false;
      let attempt = 0;
  
      while (!isUnique && attempt < 10) {
        const tempId = nanoid();
        const existing = await Doctor.findOne({ where: { doctorId: tempId } });
        if (!existing) {
          doctor.doctorId = tempId;
          isUnique = true;
        }
        attempt++;
      }
  
      if (!isUnique) {
        throw new Error("Unable to generate unique doctorId after 10 attempts");
      }
    }
  });
  

  Doctor.associate = (models) => {
    Doctor.belongsTo(models.Mr, {
      foreignKey: "mrReference",
      targetKey: 'MRID',
      as: "Mr"
    });
    Doctor.hasMany(models.QuizCategory, {
      foreignKey: "doctorId",
      as: "QuizCategories"
    });
    Doctor.hasMany(models.QuizReportData, {
      foreignKey: "doctorId",
      as: "QuizReportData"
    });

    Doctor.hasMany(models.PlayedDoctorQuestion, { foreignKey: 'doctorName', as: 'PlayedDoctorQuestions' });
    Doctor.hasMany(models.PlayedDoctorCategory, { foreignKey: 'doctorId', as: 'PlayedDoctorCategories' });


  };

  return Doctor;
};



// const { Sequelize } = require('sequelize');

// module.exports = (sequelize, DataTypes) => {
//     const Doctor = sequelize.define("Doctor", {
//       doctorName: DataTypes.STRING,
//       scCode: {
//         type: DataTypes.STRING,
//         unique: true,
//       },
//       city: DataTypes.STRING,
//       state: DataTypes.STRING,
//       locality: DataTypes.STRING,
//       speciality: DataTypes.STRING,
//       email: DataTypes.STRING,
//       pincode: DataTypes.STRING,
//       doc: {
//         type: DataTypes.DATE,
//         defaultValue: Sequelize.NOW,
//       },
//       DrSpendTime: {
//         type: DataTypes.INTEGER,
//         defaultValue: 0,
//       }
//     });
  
//     Doctor.associate = (models) => {
//       Doctor.belongsTo(models.Mr, {
//         foreignKey: "mrReference",
//         targetKey: 'MRID',
//          as: "Mr"
//       });
//       Doctor.hasMany(models.QuizCategory, {
//         foreignKey: "doctorId",
//         as: "QuizCategories"
//       });
//       Doctor.hasMany(models.QuizReportData, {
//         foreignKey: "doctorId",
//         as: "QuizReportData"
//       });
//     };
  
//     return Doctor;
//   };

  
  