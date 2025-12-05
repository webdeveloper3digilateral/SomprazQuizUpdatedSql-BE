'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('sessions', {
      id: {
        allowNull: false,
        primaryKey: true,
        type: Sequelize.UUID,
        defaultValue: Sequelize.UUIDV4,
      },
      userId: {
        type: Sequelize.STRING,
        allowNull: false,
        comment: 'AdminId or other user identifier',
      },
      userType: {
        type: Sequelize.STRING,
        allowNull: false,
        defaultValue: 'admin',
        comment: 'Type of user: admin, tlm, slm, flm, mr',
      },
      token: {
        type: Sequelize.STRING(500),
        allowNull: false,
      },
      expiresAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      isActive: {
        type: Sequelize.BOOLEAN,
        defaultValue: true,
      },
      ipAddress: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      userAgent: {
        type: Sequelize.TEXT,
        allowNull: true,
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

    // Add indexes for better query performance
    await queryInterface.addIndex('sessions', ['userId', 'userType'], {
      name: 'sessions_userId_userType_idx',
    });

    await queryInterface.addIndex('sessions', ['token'], {
      name: 'sessions_token_idx',
      unique: true,
    });

    await queryInterface.addIndex('sessions', ['expiresAt'], {
      name: 'sessions_expiresAt_idx',
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('sessions');
  },
};

