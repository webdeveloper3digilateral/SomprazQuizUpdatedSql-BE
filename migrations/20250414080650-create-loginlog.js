'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('loginlogs', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      timestamp: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      cnt: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
      },
      tlmEmpID: {  // Updated column to tlmEmpID instead of tlmId
        type: Sequelize.STRING,
        references: {
          model: 'tlms',   // Reference the 'Tlms' table
          key: 'tlmEmpID',  // Use tlmEmpID as the primary key in 'Tlms'
        },
        onDelete: 'CASCADE',  // When a record in 'Tlms' is deleted, remove associated records in 'LoginLogs'
        onUpdate: 'CASCADE',  // When a record in 'Tlms' is updated, reflect the changes in 'LoginLogs'
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('loginlogs');
  },
};
