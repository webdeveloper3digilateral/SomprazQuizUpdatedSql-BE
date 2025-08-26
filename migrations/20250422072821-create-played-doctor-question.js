'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('playeddoctorquestion', {
      id: {
        type: Sequelize.STRING(6),  // Changed to STRING(6) for nanoid-based ID
        allowNull: false,
        primaryKey: true,
        unique: true
      },
      doctorName: {
        type: Sequelize.STRING,
        allowNull: false
      },
      questionObjId: {
        type: Sequelize.STRING,
        allowNull: false
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('playeddoctorquestion');
  }
};
