'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // Drop and re-add the constraint with ON UPDATE CASCADE for slmflm
    await queryInterface.sequelize.query(`
      ALTER TABLE slmflm DROP FOREIGN KEY slmflm_ibfk_1;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE slmflm
      ADD CONSTRAINT slmflm_ibfk_1
        FOREIGN KEY (slmId)
        REFERENCES slms(SLMEmpID)
        ON DELETE CASCADE
        ON UPDATE CASCADE;
    `);

    await queryInterface.sequelize.query(`
      ALTER TABLE tlmslm DROP FOREIGN KEY tlmslm_ibfk_2;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE tlmslm
      ADD CONSTRAINT tlmslm_ibfk_2
        FOREIGN KEY (slmId)
        REFERENCES slms(SLMEmpID)
        ON DELETE CASCADE
        ON UPDATE CASCADE;
    `);


  },

  down: async (queryInterface, Sequelize) => {
    // Revert to original constraint (no ON UPDATE CASCADE)
    await queryInterface.sequelize.query(`
      ALTER TABLE slmflm DROP FOREIGN KEY slmflm_ibfk_1;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE slmflm
      ADD CONSTRAINT slmflm_ibfk_1
        FOREIGN KEY (slmId)
        REFERENCES slms(SLMEmpID)
        ON DELETE CASCADE;
    `);

    await queryInterface.sequelize.query(`
      ALTER TABLE tlmslm DROP FOREIGN KEY tlmslm_ibfk_2;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE tlmslm
      ADD CONSTRAINT tlmslm_ibfk_2
        FOREIGN KEY (slmId)
        REFERENCES slms(SLMEmpID)
        ON DELETE CASCADE;
    `);
  }
};