'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.sequelize.query(`
      ALTER TABLE flmmr DROP FOREIGN KEY flmmr_ibfk_2;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE flmmr
      ADD CONSTRAINT flmmr_ibfk_2
        FOREIGN KEY (MRID)
        REFERENCES mrs(MRID)
        ON DELETE CASCADE
        ON UPDATE CASCADE;
    `);
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.sequelize.query(`
      ALTER TABLE flmmr DROP FOREIGN KEY flmmr_ibfk_2;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE flmmr
      ADD CONSTRAINT flmmr_ibfk_2
        FOREIGN KEY (MRID)
        REFERENCES mrs(MRID)
        ON DELETE CASCADE;
    `);
  }
};
