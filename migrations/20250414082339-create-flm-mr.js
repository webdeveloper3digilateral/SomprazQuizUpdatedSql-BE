'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('flmmr', {
      FLMEmpID: {
        type: Sequelize.STRING,  // Change to STRING as FLMEmpID is a string
        references: {
          model: 'flms',
          key: 'FLMEmpID',  // Reference to FLMEmpID in Flms table
        },
        onDelete: 'CASCADE',
      },
      MRID: {
        type: Sequelize.STRING,  // Change to STRING as MRID is a string
        references: {
          model: 'mrs', 
          key: 'MRID',  // Reference to MRID in Mrs table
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
    await queryInterface.dropTable('flmmr');
  },
};



// 'use strict';

// module.exports = {
//   up: async (queryInterface, Sequelize) => {
//     await queryInterface.createTable('FlmMr', {
//       FLMEmpID: {
//         type: Sequelize.INTEGER,
//         references: {
//           model: 'Flms',
//           key: 'FLMEmpID',
//         },
//         onDelete: 'CASCADE',
//       },
//       MRID: {
//         type: Sequelize.INTEGER,
//         references: {
//           model: 'Mrs', 
//           key: 'MRID',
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
//     await queryInterface.dropTable('FlmMr');
//   },
// };
