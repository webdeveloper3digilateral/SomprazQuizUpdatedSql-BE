'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Create the 'questions' table with STRING(6) id
    await queryInterface.createTable('questions', {
      id: {
        type: Sequelize.STRING(6),
        allowNull: false,
        primaryKey: true,
      },
      question: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      category: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      level: {
        type: Sequelize.ENUM('Easy', 'Medium', 'Hard'),
        allowNull: false,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
    });

    // Create the 'answerOptions' table with STRING(6) id and foreign key
    await queryInterface.createTable('answeroptions', {
      id: {
        type: Sequelize.STRING(6),
        allowNull: false,
        primaryKey: true,
      },
      answer: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      isCorrect: {
        type: Sequelize.STRING,
        defaultValue: "false",
      },
      questionId: {
        type: Sequelize.STRING(6),
        allowNull: false,
        references: {
          model: 'questions',
          key: 'id',
        },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.fn('now'),
      },
    });
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.dropTable('answeroptions');
    await queryInterface.dropTable('questions');
  },
};



// // migrations/xxxxxx-create-question.js

// module.exports = {
//   up: async (queryInterface, Sequelize) => {
//     // Create the 'questions' table
//     await queryInterface.createTable('questions', {
//       id: {
//         type: Sequelize.INTEGER,
//         allowNull: false,
//         autoIncrement: true,
//         primaryKey: true,  // Primary key
//       },
//       question: {
//         type: Sequelize.STRING,
//         allowNull: false,
//       },
//       category: {
//         type: Sequelize.STRING,
//         allowNull: false,
//       },
//       level: {
//         type: Sequelize.ENUM('easy', 'medium', 'hard'),
//         allowNull: false,
//       },
//       createdAt: {
//         type: Sequelize.DATE,
//         allowNull: false,
//         defaultValue: Sequelize.fn('now'),
//       },
//       updatedAt: {
//         type: Sequelize.DATE,
//         allowNull: false,
//         defaultValue: Sequelize.fn('now'),
//       },
//     });

//     // Create the 'answerOptions' table
//     await queryInterface.createTable('answerOptions', {
//       id: {
//         type: Sequelize.INTEGER,
//         allowNull: false,
//         autoIncrement: true,
//         primaryKey: true,  // Primary key
//       },
//       answer: {
//         type: Sequelize.STRING,
//         allowNull: false,
//       },
//       isCorrect: {
//         type: Sequelize.BOOLEAN,
//         defaultValue: false,  // Default value
//       },
//       questionId: {
//         type: Sequelize.INTEGER,
//         allowNull: false,
//         references: {
//           model: 'questions',  // This links the 'answerOptions' table to the 'questions' table
//           key: 'id',           // Foreign key references the 'id' of the 'questions' table
//         },
//         onDelete: 'CASCADE',  // If the parent (Question) is deleted, also delete related AnswerOptions
//         onUpdate: 'CASCADE',  // If the primary key of the parent (Question) is updated, update the reference
//       },
//       createdAt: {
//         type: Sequelize.DATE,
//         allowNull: false,
//         defaultValue: Sequelize.fn('now'),
//       },
//       updatedAt: {
//         type: Sequelize.DATE,
//         allowNull: false,
//         defaultValue: Sequelize.fn('now'),
//       },
//     });
//   },

//   down: async (queryInterface, Sequelize) => {
//     // Drop the 'answerOptions' table first (foreign key references the 'questions' table)
//     await queryInterface.dropTable('answerOptions');

//     // Drop the 'questions' table
//     await queryInterface.dropTable('questions');
//   },
// };
