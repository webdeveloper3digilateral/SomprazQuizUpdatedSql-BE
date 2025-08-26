"use strict";

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable("categorymatrices", {
      // id: {
      //   allowNull: false,
      //   autoIncrement: true,
      //   primaryKey: true,
      //   type: Sequelize.INTEGER,
      // },
      categoryObjId: {
        type: Sequelize.STRING,
        allowNull: false,
        primaryKey: true,
        unique: true,
      },
      name: Sequelize.STRING,
      description: Sequelize.STRING,
      isActive: {
        type: Sequelize.STRING,
        defaultValue: "false",
      },
      usage: Sequelize.INTEGER,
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
    await queryInterface.dropTable("categorymatrices");
  },
};
