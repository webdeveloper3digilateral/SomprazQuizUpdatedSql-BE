'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('slmflm', {
      slmId: {
        type: Sequelize.STRING,  
        references: {
          model: 'slms',
          key: 'SLMEmpID', 
        },
        onDelete: 'CASCADE',
      },
      flmId: {
        type: Sequelize.STRING, 
        references: {
          model: 'flms',
          key: 'FLMEmpID', 
        },
        onDelete: 'CASCADE',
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
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('slmflm');
  },
};


// 'use strict';

// module.exports = {
//   up: async (queryInterface, Sequelize) => {
//     await queryInterface.createTable('SlmFlm', {
//       slmId: {
//         type: Sequelize.INTEGER,
//         references: {
//           model: 'Slms',
//           key: 'id',
//         },
//         onDelete: 'CASCADE',
//       },
//       flmId: {
//         type: Sequelize.INTEGER,
//         references: {
//           model: 'Flms',
//           key: 'id',
//         },
//         onDelete: 'CASCADE',
//       },
//       createdAt: {
//         allowNull: false,
//         type: Sequelize.DATE,
//         defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
//       },
//       updatedAt: {
//         allowNull: false,
//         type: Sequelize.DATE,
//         defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
//       },
//     });
//   },

//   down: async (queryInterface, Sequelize) => {
//     await queryInterface.dropTable('SlmFlm');
//   },
// };
