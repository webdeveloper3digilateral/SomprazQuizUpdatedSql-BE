// global.__basedir = __dirname;

const { Sequelize, DataTypes } = require("sequelize");
const dbConfig = require("./db.config");

const sequelize = new Sequelize(dbConfig.DB, dbConfig.USER, dbConfig.PASSWORD, {
  host: dbConfig.HOST,
  dialect: dbConfig.dialect,
  logging: false ,
  // logging: console.log, // Enable SQL query logging
  pool: {
    max: 20,
    min: 0,
    acquire: 30000,
    idle: 10000
  }
});

const db = {};
db.Sequelize = Sequelize;
db.sequelize = sequelize;


db.Admin = require("../models/admin")(sequelize, DataTypes);
db.Tlm = require("../models/tlm")(sequelize, DataTypes);
db.Slm = require("../models/slm")(sequelize, DataTypes);
db.Flm = require("../models/flm")(sequelize, DataTypes); 
db.LoginLog = require("../models/loginLog")(sequelize, DataTypes);
db.LoginLogSlm = require("../models/loginLogSlm")(sequelize, DataTypes); 
db.LoginLogFlm = require("../models/loginLogFlm")(sequelize, DataTypes);
db.Mr = require("../models/mr")(sequelize, DataTypes); 
db.LoginLogMr = require("../models/loginLogMr")(sequelize, DataTypes);
db.QuizCategory = require("../models/quizCategory")(sequelize, DataTypes);
db.Doctor = require("../models/doctor")(sequelize, DataTypes);
db.QuizReportData = require("../models/quizReportData")(sequelize, DataTypes);
db.FlmMr = require("../models/flmmr")(sequelize, DataTypes);
db.SlmFlm = require("../models/slmflm")(sequelize, DataTypes);
db.Question = require("../models/question")(sequelize, DataTypes);
db.AnswerOption = require("../models/answerOptions")(sequelize, DataTypes);
db.PlayedDoctorQuestion = require("../models/playedDoctorQuestion")(sequelize, DataTypes);
db.PlayedDoctorCategory = require("../models/playedDoctorCategory")(sequelize, DataTypes);
db.QuestionMatrix = require("../models/questionMatrix")(sequelize, DataTypes);
db.CategoryMatrix = require("../models/categoryMatrix")(sequelize, DataTypes);
db.Category = require("../models/category")(sequelize, DataTypes);
db.TlmSlm = require("../models/tlmslm")(sequelize, DataTypes);
db.AdminTlm = require("../models/adminTlm")(sequelize, DataTypes);
db.Session = require("../models/session")(sequelize, DataTypes);






Object.keys(db).forEach(modelName => {
  // console.log('Registering model:', modelName); 
  if (db[modelName].associate) {
  if (db[modelName].associate) {
    db[modelName].associate(db); 
  }
}});
module.exports = db;
