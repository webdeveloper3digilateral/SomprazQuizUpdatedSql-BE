'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('userreplacementlogs', {
      id: {
        type: Sequelize.UUID,
        primaryKey: true,
        defaultValue: Sequelize.UUIDV4,
        allowNull: false,
      },
      createdBy: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      userId: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      replacesUserId: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      action: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      oldId: {
      type: Sequelize.STRING,
      allowNull: true,
    },
    newId: {
      type: Sequelize.STRING,
      allowNull: true,
    },
      oldHQ: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      newHQ: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      oldRegion: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      newRegion: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      oldZone: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      newZone: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      oldRole: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      newRole: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      oldManagerId: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      newManagerId: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      // moveSubtree: {
      //   type: Sequelize.BOOLEAN,
      //   defaultValue: false,
      // },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      }
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('userreplacementlogs');
  }
};