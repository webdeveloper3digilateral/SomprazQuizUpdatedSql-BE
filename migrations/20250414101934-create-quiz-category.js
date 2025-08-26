'use strict';
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('quizcategory', {
      id: {
        allowNull: false,
        primaryKey: true,
        type: Sequelize.STRING(6),
        unique: true
      },
      categoryName: Sequelize.STRING,
      isPlayed: {
        type: Sequelize.STRING,
        defaultValue: "false",
      },
      TotalPoints: Sequelize.INTEGER,
      doc: Sequelize.DATE,
      startTime: Sequelize.STRING,
      endTime: Sequelize.STRING,
      doctorId: {
        type: Sequelize.STRING(6),
        allowNull: false,
        references: {
          model: 'doctors',
          key: 'doctorId'
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE'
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
    await queryInterface.dropTable('quizcategory');
  }
};
