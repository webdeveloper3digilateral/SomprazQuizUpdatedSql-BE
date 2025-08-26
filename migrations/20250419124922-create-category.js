const { customAlphabet } = require('nanoid');
const nanoid = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', 6); // 6-char ID

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Create the 'categories' table
    await queryInterface.createTable('categories', {
      id: {
        type: Sequelize.STRING(6), // Changing to STRING(6) for nanoid-based ID
        allowNull: false,
        primaryKey: true,  // This sets 'id' as the primary key
        unique: true,      // Ensures the ID is unique
      },
      name: {
        type: Sequelize.STRING,
        allowNull: false,
        unique: true,  // Ensures 'name' is unique
      },
      description: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      isActive: {
        type: Sequelize.STRING,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),  // Automatically sets the creation time
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),  // Automatically sets the update time
      },
    });

    // Add trigger to generate unique ID using nanoid (This is generally not done directly in migration, 
    // so the logic will be handled in the model's `beforeCreate` hook)
  },

  down: async (queryInterface, Sequelize) => {
    // Drop the 'categories' table
    await queryInterface.dropTable('categories');
  },
};


// // migrations/xxxxxx-create-category.js

// module.exports = {
//   up: async (queryInterface, Sequelize) => {
//     await queryInterface.createTable('categories', {
//       id: {
//         type: Sequelize.INTEGER,
//         allowNull: false,
//         autoIncrement: true,
//         primaryKey: true,  // This sets 'id' as the primary key
//       },
//       name: {
//         type: Sequelize.STRING,
//         allowNull: false,
//         unique: true,  // Ensures 'name' is unique
//       },
//       description: {
//         type: Sequelize.STRING,
//         allowNull: false,
//       },
//       isActive: {
//         type: Sequelize.STRING,
//         // defaultValue: false,  // Default value for 'isActive' is false
//       },
//       createdAt: {
//         type: Sequelize.DATE,
//         allowNull: false,
//         defaultValue: Sequelize.fn('now'),  // Automatically sets the creation time
//       },
//       updatedAt: {
//         type: Sequelize.DATE,
//         allowNull: false,
//         defaultValue: Sequelize.fn('now'),  // Automatically sets the update time
//       },
//     });
//   },

//   down: async (queryInterface, Sequelize) => {
//     await queryInterface.dropTable('categories');
//   },
// };
