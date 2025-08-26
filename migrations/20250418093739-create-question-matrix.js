"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable("questionmatrices", {
      // id: {
      //   allowNull: false,
      //   autoIncrement: true,
      //   primaryKey: true,
      //   type: Sequelize.INTEGER,
      // },
      questionObjId: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
        primaryKey: true,
      },
      question: Sequelize.STRING,
      category: Sequelize.STRING,
      level: Sequelize.STRING,
      usage: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
      },
      correctFlag: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
      },
      wrongFlag: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
      },
      // playedDoctors: {
      //   type: Sequelize.JSON,
      //   defaultValue: [],
      // },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.fn("NOW"),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.fn("NOW"),
      },
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable("questionmatrices");
  },
};
