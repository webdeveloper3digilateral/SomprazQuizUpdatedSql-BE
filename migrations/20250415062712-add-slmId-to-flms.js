module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('flms', 'slmId', {
      type: Sequelize.STRING,  
      references: {
        model: 'slms',
        key: 'SLMEmpID',  
      },
      onDelete: 'SET NULL', 
      onUpdate: 'CASCADE',
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('flms', 'slmId');
  },
};