'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('mrs', {
      MRID: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,
        primaryKey: true,
      },
      USERNAME: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      PASSWORD: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      EMAIL: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      ROLE: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      HQ: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      REGION: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      ZONE: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      BUSINESSUNIT: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      DOJ: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      lastSync: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      mrSpendTime: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
      },
      activeCount: {
        type: Sequelize.INTEGER,
        defaultValue: 0,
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
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('mrs');
  }
};


// 'use strict';

// module.exports = {
//   async up(queryInterface, Sequelize) {
//     await queryInterface.createTable('Mrs', {
//       id: {
//         allowNull: false,
//         autoIncrement: true,
//         primaryKey: true,
//         type: Sequelize.INTEGER,
//       },
//       USERNAME: {
//         type: Sequelize.STRING,
//         allowNull: true,
//       },
//       MRID: {
//         type: Sequelize.STRING,
//         allowNull: false,
//         unique: true,
//       },
//       PASSWORD: {
//         type: Sequelize.STRING,
//         allowNull: true,
//       },
//       EMAIL: {
//         type: Sequelize.STRING,
//         allowNull: true,
//       },
//       ROLE: {
//         type: Sequelize.STRING,
//         allowNull: true,
//       },
//       HQ: {
//         type: Sequelize.STRING,
//         allowNull: true,
//       },
//       REGION: {
//         type: Sequelize.STRING,
//         allowNull: true,
//       },
//       ZONE: {
//         type: Sequelize.STRING,
//         allowNull: true,
//       },
//       BUSINESSUNIT: {
//         type: Sequelize.STRING,
//         allowNull: true,
//       },
//       DOJ: {
//         type: Sequelize.STRING,
//         allowNull: true,
//       },
//       lastSync: {
//         type: Sequelize.STRING,
//         allowNull: true,
//       },
//       mrSpendTime: {
//         type: Sequelize.INTEGER,
//         defaultValue: 0,
//       },
//       activeCount: {
//         type: Sequelize.INTEGER,
//         defaultValue: 0,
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
//       }
//     });
//   },

//   async down(queryInterface, Sequelize) {
    
//     // await queryInterface.removeConstraint('loginlogsmr', 'loginlogsmr_ibfk_1');
    
   
//     await queryInterface.dropTable('Mrs');
//   }
// };
