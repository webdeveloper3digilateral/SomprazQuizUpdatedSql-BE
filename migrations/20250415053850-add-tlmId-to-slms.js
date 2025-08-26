module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.addColumn('slms', 'tlmId', {
      type: Sequelize.STRING,  
      references: {
        model: 'tlms',
        key: 'TLMEmpID',
      },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.removeColumn('slms', 'tlmId');
  },
};
