'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('tlmslm', {
      tlmId: {
        type: Sequelize.STRING,
        references: {
          model: 'tlms',
          key: 'TLMEmpID',
        },
        onDelete: 'CASCADE',
      },
      slmId: {
        type: Sequelize.STRING,
        references: {
          model: 'slms',
          key: 'SLMEmpID',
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
    await queryInterface.dropTable('tlmslm');
  },
};


// 'use strict';

// module.exports = {
//   up: async (queryInterface, Sequelize) => {
//     await queryInterface.createTable('TlmSlm', {
//       tlmId: {
//         type: Sequelize.INTEGER,
//         references: {
//           model: 'Tlms',
//           key: 'id',
//         },
//         onDelete: 'CASCADE',
//       },
//       slmId: {
//         type: Sequelize.INTEGER,
//         references: {
//           model: 'Slms',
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
//     await queryInterface.dropTable('TlmSlm');
//   },
// };
