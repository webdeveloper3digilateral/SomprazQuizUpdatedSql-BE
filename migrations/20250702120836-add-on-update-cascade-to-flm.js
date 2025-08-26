'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    // 1. flmmr.FLMEmpID
    await queryInterface.sequelize.query(`
      ALTER TABLE flmmr DROP FOREIGN KEY flmmr_ibfk_1;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE flmmr
      ADD CONSTRAINT flmmr_ibfk_1
        FOREIGN KEY (FLMEmpID)
        REFERENCES flms(FLMEmpID)
        ON DELETE CASCADE
        ON UPDATE CASCADE;
    `);

    // 2. slmflm.flmId
    await queryInterface.sequelize.query(`
      ALTER TABLE slmflm DROP FOREIGN KEY slmflm_ibfk_2;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE slmflm
      ADD CONSTRAINT slmflm_ibfk_2
        FOREIGN KEY (flmId)
        REFERENCES flms(FLMEmpID)
        ON DELETE CASCADE
        ON UPDATE CASCADE;
    `);

    // 3. loginlogflms.flmEmpID
    await queryInterface.sequelize.query(`
      ALTER TABLE loginlogflm DROP FOREIGN KEY loginlogflm_ibfk_1;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE loginlogflm
      ADD CONSTRAINT loginlogflm_ibfk_1
        FOREIGN KEY (flmEmpID)
        REFERENCES flms(FLMEmpID)
        ON DELETE CASCADE
        ON UPDATE CASCADE;
    `);
  },

  down: async (queryInterface, Sequelize) => {
    // Revert to original constraints (no ON UPDATE CASCADE)
    await queryInterface.sequelize.query(`
      ALTER TABLE flmmr DROP FOREIGN KEY flmmr_ibfk_1;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE flmmr
      ADD CONSTRAINT flmmr_ibfk_1
        FOREIGN KEY (FLMEmpID)
        REFERENCES flms(FLMEmpID)
        ON DELETE CASCADE;
    `);

    await queryInterface.sequelize.query(`
      ALTER TABLE slmflm DROP FOREIGN KEY slmflm_ibfk_2;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE slmflm
      ADD CONSTRAINT slmflm_ibfk_2
        FOREIGN KEY (flmId)
        REFERENCES flms(FLMEmpID)
        ON DELETE CASCADE;
    `);

    await queryInterface.sequelize.query(`
      ALTER TABLE loginlogflm DROP FOREIGN KEY loginlogflm_ibfk_1;
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE loginlogflm
      ADD CONSTRAINT loginlogflm_ibfk_1
        FOREIGN KEY (flmEmpID)
        REFERENCES flms(FLMEmpID)
        ON DELETE CASCADE;
    `);
  }
};
