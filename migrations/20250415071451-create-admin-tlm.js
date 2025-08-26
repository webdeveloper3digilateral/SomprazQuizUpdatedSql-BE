'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('admintlm', {
      adminId: {
        type: Sequelize.STRING, // Change to STRING to match AdminId type
        primaryKey: true,
	      references: {
          model: 'admins',
          key: 'AdminId',  // Reference AdminId in the Admins table
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      tlmId: {
        type: Sequelize.STRING,  // Assuming tlmId is now a string
        primaryKey: true,
	      references: {
          model: 'tlms',
          key: 'TLMEmpID',  // tlmId references TLMEmpID instead of id
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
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

    // Add an index on the adminId field
    await queryInterface.addIndex('admintlm', ['adminId'], {
      name: 'admintlm_adminId_index',
    });
  },

  // async down(queryInterface, Sequelize) {
  //   // Remove the index on adminId
  //   await queryInterface.removeIndex('AdminTlm', 'AdminTlm_adminId_index');

  //   // Drop the AdminTlm table
  //   await queryInterface.dropTable('AdminTlm');
  // },

  async down(queryInterface, Sequelize) {
    // Remove the foreign key constraints first
    await queryInterface.removeConstraint('admintlm', 'admintlm_ibfk_1');  // Constraint for adminId
    await queryInterface.removeConstraint('admintlm', 'admintlm_ibfk_2');  // Constraint for tlmId
  
    // Remove the index on adminId
    await queryInterface.removeIndex('admintlm', 'admintlm_adminId_index');
  
    // Drop the AdminTlm table
    await queryInterface.dropTable('admintlm');
  }
  
};


// 'use strict';

// module.exports = {
//   async up(queryInterface, Sequelize) {
//     await queryInterface.createTable('AdminTlm', {
//       adminId: {
//         type: Sequelize.INTEGER,
//         references: {
//           model: 'Admins',
//           key: 'id',
//         },
//         onDelete: 'CASCADE',
//       },
//       tlmId: {
//         type: Sequelize.INTEGER,
//         references: {
//           model: 'Tlms',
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

    
//     await queryInterface.addIndex('AdminTlm', ['adminId']);
//   },

//   async down(queryInterface, Sequelize) {
//     await queryInterface.removeIndex('AdminTlm', ['adminId']);
//     await queryInterface.dropTable('AdminTlm');


//   },
// };
