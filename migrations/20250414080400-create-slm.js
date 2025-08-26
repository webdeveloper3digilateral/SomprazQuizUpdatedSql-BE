'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('slms', {
      SLMEmpID: {
        type: Sequelize.STRING,
        allowNull: false,
        primaryKey: true,
        unique: true,
      },
      SLMName: {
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
    await queryInterface.dropTable('slms');
  },
};


// 'use strict';

// module.exports = {
//   up: async (queryInterface, Sequelize) => {
//     await queryInterface.createTable('Slms', {
//       id: {
//         allowNull: false,
//         autoIncrement: true,
//         primaryKey: true,
//         type: Sequelize.INTEGER,
//       },
//       SLMEmpID: {
//         type: Sequelize.STRING,
//         unique: true,
//       },
//       SLMName: {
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
//     await queryInterface.dropTable('Slms');
//   },
// };
