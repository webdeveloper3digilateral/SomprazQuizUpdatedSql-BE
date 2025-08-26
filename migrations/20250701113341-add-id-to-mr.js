'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    // 1. Add id column as UUID, allowNull: true (temporarily)
    await queryInterface.addColumn('mrs', 'id', {
      type: Sequelize.UUID,
      allowNull: true,
    });

    // 2. Set UUID for all existing records
    await queryInterface.sequelize.query('UPDATE `mrs` SET `id` = (UUID()) WHERE `id` IS NULL;');

    // 3. Alter id column to NOT NULL
    await queryInterface.changeColumn('mrs', 'id', {
      type: Sequelize.UUID,
      allowNull: false,
    });

    // 4. Drop foreign key constraints referencing MRID (add here if any)
    // Example: await queryInterface.removeConstraint('SomeTable', 'SomeConstraintName');

    // 5. Remove primary key constraint from MRID
    await queryInterface.sequelize.query('ALTER TABLE `mrs` DROP PRIMARY KEY;');

    // 6. Set id as primary key
    await queryInterface.sequelize.query('ALTER TABLE `mrs` ADD PRIMARY KEY (`id`);');

    // 7. Add unique constraint to MRID
    await queryInterface.addConstraint('mrs', {
      fields: ['MRID'],
      type: 'unique',
      name: 'unique_mrid'
    });

    // 8. Re-create any dropped foreign key constraints if needed
    // Example: await queryInterface.addConstraint('SomeTable', { ... });
  },

  async down (queryInterface, Sequelize) {
    // 1. Drop foreign key constraints referencing MRID (add here if any)
    // Example: await queryInterface.removeConstraint('SomeTable', 'SomeConstraintName');

    // 2. Drop primary key from id
    await queryInterface.sequelize.query('ALTER TABLE `mrs` DROP PRIMARY KEY;');

    // 3. Remove unique constraint from MRID
    await queryInterface.removeConstraint('mrs', 'unique_mrid');

    // 4. Remove id column
    await queryInterface.removeColumn('mrs', 'id');

    // 5. Restore primary key to MRID
    await queryInterface.sequelize.query('ALTER TABLE `mrs` ADD PRIMARY KEY (`MRID`);');

    // 6. Re-create any dropped foreign key constraints if needed
    // Example: await queryInterface.addConstraint('SomeTable', { ... });
  }
};
