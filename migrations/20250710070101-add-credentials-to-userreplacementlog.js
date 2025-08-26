'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('userreplacementlogs', 'oldUsername', {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn('userreplacementlogs', 'oldPassword', {
      type: Sequelize.STRING,
      allowNull: true,
    });
    await queryInterface.addColumn('userreplacementlogs', 'metadata', {
      type: Sequelize.TEXT, // Use Sequelize.JSON if your DB supports it (e.g. Postgres)
      allowNull: true,
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('userreplacementlogs', 'oldUsername');
    await queryInterface.removeColumn('userreplacementlogs', 'oldPassword');
    await queryInterface.removeColumn('userreplacementlogs', 'metadata');
  }
};