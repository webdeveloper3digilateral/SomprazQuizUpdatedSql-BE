'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('loginlogslms', {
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
      slmEmpID: {  // Updated column to slmEmpID instead of slmId
        type: Sequelize.STRING,
        references: {
          model: 'slms',   // Reference the 'Slms' table
          key: 'slmEmpID',  // Use slmEmpID as the primary key in 'Slms'
        },
        onDelete: 'CASCADE',  // When a record in 'Slms' is deleted, remove associated records in 'LoginLogSlms'
        onUpdate: 'CASCADE',  // When a record in 'Slms' is updated, reflect the changes in 'LoginLogSlms'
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
    await queryInterface.dropTable('loginlogslms');
  },
};
