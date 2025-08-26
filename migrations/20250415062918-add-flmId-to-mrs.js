module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('mrs', 'flmId', {
      type: Sequelize.STRING,  
      references: {
        model: 'flms',
        key: 'FLMEmpID',
      },
      onDelete: 'SET NULL', 
      onUpdate: 'CASCADE',
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('mrs', 'flmId');
  },
};