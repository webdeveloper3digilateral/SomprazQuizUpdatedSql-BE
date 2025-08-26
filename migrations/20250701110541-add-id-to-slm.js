'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    // 1. Add id column as UUID, allowNull: true (temporarily)
    await queryInterface.addColumn('slms', 'id', {
      type: Sequelize.UUID,
      allowNull: true,
    });

    // 2. Set UUID for all existing records
    await queryInterface.sequelize.query('UPDATE `slms` SET `id` = (UUID()) WHERE `id` IS NULL;');

    // 3. Alter id column to NOT NULL
    await queryInterface.changeColumn('slms', 'id', {
      type: Sequelize.UUID,
      allowNull: false,
    });

    // 4. Drop foreign key constraints referencing SLMEmpID (add here if any)
    // Example: await queryInterface.removeConstraint('SomeTable', 'SomeConstraintName');

    // 5. Remove primary key constraint from SLMEmpID
    await queryInterface.sequelize.query('ALTER TABLE `slms` DROP PRIMARY KEY;');

    // 6. Set id as primary key
    await queryInterface.sequelize.query('ALTER TABLE `slms` ADD PRIMARY KEY (`id`);');

    // 7. Add unique constraint to SLMEmpID
    await queryInterface.addConstraint('slms', {
      fields: ['SLMEmpID'],
      type: 'unique',
      name: 'unique_slmempid'
    });

    // 8. Re-create any dropped foreign key constraints if needed
    // Example: await queryInterface.addConstraint('SomeTable', { ... });
  },

  async down (queryInterface, Sequelize) {
    // 1. Drop foreign key constraints referencing SLMEmpID (add here if any)
    // Example: await queryInterface.removeConstraint('SomeTable', 'SomeConstraintName');

    // 2. Drop primary key from id
    await queryInterface.sequelize.query('ALTER TABLE `slms` DROP PRIMARY KEY;');

    // 3. Remove unique constraint from SLMEmpID
    await queryInterface.removeConstraint('slms', 'unique_slmempid');

    // 4. Remove id column
    await queryInterface.removeColumn('slms', 'id');

    // 5. Restore primary key to SLMEmpID
    await queryInterface.sequelize.query('ALTER TABLE `slms` ADD PRIMARY KEY (`SLMEmpID`);');

    // 6. Re-create any dropped foreign key constraints if needed
    // Example: await queryInterface.addConstraint('SomeTable', { ... });
  }
};
