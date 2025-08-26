// migrations/XXXX-create-played-doctor-category.js
"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("playeddoctorcategories", {
      id: {
        allowNull: false,
        primaryKey: true,
        type: Sequelize.STRING,
      },
      doctorId: {
        type: Sequelize.STRING,
        allowNull: false,
      },
      categoryObjId: {
        type: Sequelize.STRING,
        allowNull: false,
        references: {
          model: 'categorymatrices',  // Name of the table in the database
          key: 'categoryObjId',       // Foreign key column in the referenced table
        },
        onDelete: 'CASCADE',  // If a category is deleted, related doctor entries will be deleted
      },
      datePlayed: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
      createdAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
      updatedAt: {
        type: Sequelize.DATE,
        defaultValue: Sequelize.NOW,
      },
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("playeddoctorcategories");
  },
};
