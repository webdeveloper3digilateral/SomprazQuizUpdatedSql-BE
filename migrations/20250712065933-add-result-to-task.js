'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('tasks', 'result', {
      type: Sequelize.STRING, // or TEXT if you expect long results
      allowNull: true,        // or false, if you want it to be required
      defaultValue: null
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('tasks', 'result');
  }
};