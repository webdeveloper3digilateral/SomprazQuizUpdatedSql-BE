'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('doctors', {
      doctorId: {
        type: Sequelize.STRING(6),
        allowNull: false,
        primaryKey: true,
        unique: true
      },
      doctorName: Sequelize.STRING,
      scCode: {
        type: Sequelize.STRING,
        unique: true
      },
      city: Sequelize.STRING,
      state: Sequelize.STRING,
      locality: Sequelize.STRING,
      speciality: Sequelize.STRING,
      email: Sequelize.STRING,
      pincode: Sequelize.STRING,
      doc: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
      DrSpendTime: {
        type: Sequelize.INTEGER,
        defaultValue: 0
      },
      mrReference: {
        type: Sequelize.STRING,
        references: {
          model: 'mrs',
          key: 'MRID'
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.fn('NOW'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.fn('NOW'),
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('doctors');
  }
};



// 'use strict';
// module.exports = {
//   async up(queryInterface, Sequelize) {
//     await queryInterface.createTable('Doctors', {
//       id: {
//         allowNull: false,
//         autoIncrement: true,
//         primaryKey: true,
//         type: Sequelize.INTEGER
//       },
//       doctorName: Sequelize.STRING,
//       scCode: {
//         type: Sequelize.STRING,
//         unique: true
//       },
//       city: Sequelize.STRING,
//       state: Sequelize.STRING,
//       locality: Sequelize.STRING,
//       speciality: Sequelize.STRING,
//       email: Sequelize.STRING,
//       pincode: Sequelize.STRING,
//       doc: {
//         type: Sequelize.DATE,
//         defaultValue: Sequelize.NOW,
//       },
//       DrSpendTime: {
//         type: Sequelize.INTEGER,
//         defaultValue: 0
//       },
//       mrReference: {
//         type: Sequelize.STRING,
//         references: {
//           model: 'Mrs',
//           key: 'MRID'
//         },
//         onUpdate: 'CASCADE',
//         onDelete: 'SET NULL'
//       },
//       createdAt: Sequelize.DATE,
//       updatedAt: Sequelize.DATE
//     });
//   },

//   async down(queryInterface, Sequelize) {
//     await queryInterface.dropTable('Doctors');
//   }
// };