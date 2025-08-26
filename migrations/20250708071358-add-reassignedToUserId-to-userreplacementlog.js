'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('userreplacementlogs', 'reassignedToUserId', {
      type: Sequelize.STRING,
      allowNull: true,
      comment: 'Used during resignation to track who subordinates were reassigned to'
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('userreplacementlogs', 'reassignedToUserId');
  }
};
