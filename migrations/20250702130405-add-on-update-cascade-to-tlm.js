'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.sequelize.query(`
      ALTER TABLE tlmslm DROP FOREIGN KEY tlmslm_ibfk_1;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE tlmslm
      ADD CONSTRAINT tlmslm_ibfk_1
        FOREIGN KEY (tlmId)
        REFERENCES tlms(TLMEmpID)
        ON DELETE CASCADE
        ON UPDATE CASCADE;
    `);
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.sequelize.query(`
      ALTER TABLE tlmslm DROP FOREIGN KEY tlmslm_ibfk_1;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE tlmslm
      ADD CONSTRAINT tlmslm_ibfk_1
        FOREIGN KEY (tlmId)
        REFERENCES tlms(TLMEmpID)
        ON DELETE CASCADE;
    `);
  }
};
