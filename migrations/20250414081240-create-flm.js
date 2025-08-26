'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('flms', {
      FLMEmpID: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
        primaryKey: true,
      },
      BDMName: {
        type: Sequelize.STRING,
      },
      Password: {
        type: Sequelize.STRING,
      },
      HQ: {
        type: Sequelize.STRING,
      },
      REGION: {
        type: Sequelize.STRING,
      },
      ZONE: {
        type: Sequelize.STRING,
      },
      doc: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
      status: {
        type: Sequelize.STRING,
        defaultValue: "Active",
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
    await queryInterface.dropTable('flms');
  },
};

// 'use strict';

// module.exports = {
//   up: async (queryInterface, Sequelize) => {
//     await queryInterface.createTable('Flms', {
//       id: {
//         allowNull: false,
//         autoIncrement: true,
//         primaryKey: true,
//         type: Sequelize.INTEGER,
//       },
//       FLMEmpID: {
//         type: Sequelize.STRING,
//         unique: true,
//       },
//       BDMName: {
//         type: Sequelize.STRING,
//       },
//       Password: {
//         type: Sequelize.STRING,
//       },
//       HQ: {
//         type: Sequelize.STRING,
//       },
//       REGION: {
//         type: Sequelize.STRING,
//       },
//       ZONE: {
//         type: Sequelize.STRING,
//       },
//       doc: {
//         type: Sequelize.DATE,
//         defaultValue: Sequelize.NOW,

//       },
//       status: {
//         type: Sequelize.STRING,
//         defaultValue: "Active",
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
//     await queryInterface.dropTable('Flms');
//   },
// };
