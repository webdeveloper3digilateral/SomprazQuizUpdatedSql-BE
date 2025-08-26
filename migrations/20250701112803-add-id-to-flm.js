'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    // 1. Add id column as UUID, allowNull: true (temporarily)
    await queryInterface.addColumn('flms', 'id', {
      type: Sequelize.UUID,
      allowNull: true,
    });

    // 2. Set UUID for all existing records
    await queryInterface.sequelize.query('UPDATE `flms` SET `id` = (UUID()) WHERE `id` IS NULL;');

    // 3. Alter id column to NOT NULL
    await queryInterface.changeColumn('flms', 'id', {
      type: Sequelize.UUID,
      allowNull: false,
    });

    // 4. Drop foreign key constraints referencing FLMEmpID (add here if any)
    // Example: await queryInterface.removeConstraint('SomeTable', 'SomeConstraintName');

    // 5. Remove primary key constraint from FLMEmpID
    await queryInterface.sequelize.query('ALTER TABLE `flms` DROP PRIMARY KEY;');

    // 6. Set id as primary key
    await queryInterface.sequelize.query('ALTER TABLE `flms` ADD PRIMARY KEY (`id`);');

    // 7. Add unique constraint to FLMEmpID
    await queryInterface.addConstraint('flms', {
      fields: ['FLMEmpID'],
      type: 'unique',
      name: 'unique_flmempid'
    });

    // 8. Re-create any dropped foreign key constraints if needed
    // Example: await queryInterface.addConstraint('SomeTable', { ... });
  },

  async down (queryInterface, Sequelize) {
    // 1. Drop foreign key constraints referencing FLMEmpID (add here if any)
    // Example: await queryInterface.removeConstraint('SomeTable', 'SomeConstraintName');

    // 2. Drop primary key from id
    await queryInterface.sequelize.query('ALTER TABLE `flms` DROP PRIMARY KEY;');

    // 3. Remove unique constraint from FLMEmpID
    await queryInterface.removeConstraint('flms', 'unique_flmempid');

    // 4. Remove id column
    await queryInterface.removeColumn('flms', 'id');

    // 5. Restore primary key to FLMEmpID
    await queryInterface.sequelize.query('ALTER TABLE `flms` ADD PRIMARY KEY (`FLMEmpID`);');

    // 6. Re-create any dropped foreign key constraints if needed
    // Example: await queryInterface.addConstraint('SomeTable', { ... });
  }
};
