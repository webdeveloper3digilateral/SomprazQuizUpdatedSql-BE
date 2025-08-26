'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    // 1. Add id column as UUID, allowNull: true (temporarily)
    await queryInterface.addColumn('tlms', 'id', {
      type: Sequelize.UUID,
      allowNull: true,
    });

    // 2. Set UUID for all existing records
    await queryInterface.sequelize.query('UPDATE `tlms` SET `id` = (UUID()) WHERE `id` IS NULL;');

    // 3. Alter id column to NOT NULL
    await queryInterface.changeColumn('tlms', 'id', {
      type: Sequelize.UUID,
      allowNull: false,
    });

    // 4. Drop foreign key constraints referencing TLMEmpID (add here if any)
    // Example: await queryInterface.removeConstraint('SomeTable', 'SomeConstraintName');

    // 5. Remove primary key constraint from TLMEmpID
    await queryInterface.sequelize.query('ALTER TABLE `tlms` DROP PRIMARY KEY;');

    // 6. Set id as primary key
    await queryInterface.sequelize.query('ALTER TABLE `tlms` ADD PRIMARY KEY (`id`);');

    // 7. Add unique constraint to TLMEmpID
    await queryInterface.addConstraint('tlms', {
      fields: ['TLMEmpID'],
      type: 'unique',
      name: 'unique_tlmempid'
    });

    // 8. Re-create any dropped foreign key constraints if needed
    // Example: await queryInterface.addConstraint('SomeTable', { ... });
  },

  async down (queryInterface, Sequelize) {
    // 1. Drop foreign key constraints referencing TLMEmpID (add here if any)
    // Example: await queryInterface.removeConstraint('SomeTable', 'SomeConstraintName');

    // 2. Drop primary key from id
    await queryInterface.sequelize.query('ALTER TABLE `tlms` DROP PRIMARY KEY;');

    // 3. Remove unique constraint from TLMEmpID
    await queryInterface.removeConstraint('tlms', 'unique_tlmempid');

    // 4. Remove id column
    await queryInterface.removeColumn('tlms', 'id');

    // 5. Restore primary key to TLMEmpID
    await queryInterface.sequelize.query('ALTER TABLE `tlms` ADD PRIMARY KEY (`TLMEmpID`);');

    // 6. Re-create any dropped foreign key constraints if needed
    // Example: await queryInterface.addConstraint('SomeTable', { ... });
  }
};
