module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('loginlogflm', {
      id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        autoIncrement: true,
      },
      flmEmpID: {  // Updated column name to flmEmpID
        type: Sequelize.STRING,  // Use STRING for a string-based primary key
        allowNull: false,
        references: {
          model: 'flms',
          key: 'flmEmpID',  // Assuming flmEmpID is the primary key in 'Flms'
        },
        onDelete: 'CASCADE',  // When a record in 'Flms' is deleted, remove associated records in 'LoginLogFlms'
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
    await queryInterface.dropTable('loginlogflm');
  },
};
