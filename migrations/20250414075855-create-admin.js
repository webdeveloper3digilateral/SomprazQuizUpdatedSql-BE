'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('admins', {
      AdminId: {
        type: Sequelize.STRING,
        allowNull: false,
        primaryKey: true,
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      // role: {
      //   type: Sequelize.ENUM("SUPER_ADMIN", "CONTENT_ADMIN", "REPORT_ADMIN"),
      //   defaultValue: "CONTENT_ADMIN",
      // },
      // role: {
      //   type: Sequelize.ENUM("DEFAULT_ADMIN", "SUPER_ADMIN", "CONTENT_ADMIN", "REPORT_ADMIN"),
      //   defaultValue: "DEFAULT_ADMIN",
      // },
      
      // SUPER_ADMIN_COUNT: {
      //   type: Sequelize.INTEGER,
      //   defaultValue: 0,
      // },
      Password: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      Gender: {
        type: Sequelize.STRING,
      },
      MobileNumber: {
        type: Sequelize.STRING,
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
    await queryInterface.dropTable('admins');
  },
};


// 'use strict';

// module.exports = {
//   up: async (queryInterface, Sequelize) => {
//     await queryInterface.createTable('Admins', {
//       id: {
//         type: Sequelize.INTEGER,
//         allowNull: false,
//         autoIncrement: true,
//         primaryKey: true,
//       },
//       name: {
//         type: Sequelize.STRING,
//         allowNull: false,
//       },
//       AdminId: {
//         type: Sequelize.STRING,
//         allowNull: false,
//       },
//       role: {
//         type: Sequelize.ENUM("SUPER_ADMIN", "CONTENT_ADMIN", "REPORT_ADMIN"),
//         defaultValue: "CONTENT_ADMIN",
//       },
//       SUPER_ADMIN_COUNT: {
//         type: Sequelize.INTEGER,
//         defaultValue: 0,
//       },
//       Password: {
//         type: Sequelize.STRING,
//         allowNull: false,
//       },
//       Gender: {
//         type: Sequelize.STRING,
//       },
//       MobileNumber: {
//         type: Sequelize.STRING,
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
//     await queryInterface.dropTable('Admins');
//   },
// };
