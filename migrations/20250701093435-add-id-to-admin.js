'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    // 1. Add id column as UUID, not null, default Sequelize.fn('UUID'), not primary key yet
    // 1. Add id column as UUID, allowNull: true (temporarily)
    await queryInterface.addColumn('admins', 'id', {
      type: Sequelize.UUID,
      allowNull: true,
    });

    // 2. Set UUID for all existing records (MySQL UUID() function)
    await queryInterface.sequelize.query('UPDATE `admins` SET `id` = (UUID()) WHERE `id` IS NULL;');

    // 3. Alter id column to NOT NULL
    await queryInterface.changeColumn('admins', 'id', {
      type: Sequelize.UUID,
      allowNull: false,
    });

    // 4. Drop foreign key constraint from admintlm.adminId
    await queryInterface.removeConstraint('admintlm', 'admintlm_ibfk_1');

    // 5. Remove primary key constraint from AdminId
    await queryInterface.sequelize.query('ALTER TABLE `admins` DROP PRIMARY KEY;');

    // 6. Set id as primary key
    await queryInterface.sequelize.query('ALTER TABLE `admins` ADD PRIMARY KEY (`id`);');

    // 7. Add unique constraint to AdminId (if not already present)
    await queryInterface.addConstraint('admins', {
      fields: ['AdminId'],
      type: 'unique',
      name: 'unique_adminid'
    });

    // 8. Re-create the foreign key constraint in admintlm
    await queryInterface.addConstraint('admintlm', {
      fields: ['adminId'],
      type: 'foreign key',
      name: 'admintlm_ibfk_1',
      references: {
        table: 'admins',
        field: 'AdminId'
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE'
    });
  },

  async down (queryInterface, Sequelize) {
    // 1. Remove foreign key constraint from admintlm
    await queryInterface.removeConstraint('admintlm', 'admintlm_ibfk_1');

    // 2. Drop primary key from id
    await queryInterface.sequelize.query('ALTER TABLE `admins` DROP PRIMARY KEY;');

    // 3. Remove unique constraint from AdminId
    await queryInterface.removeConstraint('admins', 'unique_adminid');

    // 4. Remove id column
    await queryInterface.removeColumn('admins', 'id');

    // 5. Restore primary key to AdminId
    await queryInterface.sequelize.query('ALTER TABLE `admins` ADD PRIMARY KEY (`AdminId`);');

    // 6. Recreate foreign key constraint in admintlm
    await queryInterface.addConstraint('admintlm', {
      fields: ['adminId'],
      type: 'foreign key',
      name: 'admintlm_ibfk_1',
      references: {
        table: 'admins',
        field: 'AdminId',
      },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });
  }
};
