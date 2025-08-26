module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('loginlogmr', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      MrId: {
        type: Sequelize.STRING,  // Assuming MrId is now a string (like MrEmpID)
        allowNull: false,
        references: {
          model: 'mrs',
          key: 'MrID',  // Reference the MrEmpID if MrId is now a string
        },
        onDelete: 'CASCADE',
      },
      timestamp: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
      cnt: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
      },
      createdAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
      updatedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('loginlogmr');
  },
};
