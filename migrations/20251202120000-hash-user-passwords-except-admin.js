"use strict";

const bcrypt = require("bcrypt");
const SALT_ROUNDS = 10;

// Table → Password Column 
// This migration only processes user tables: mrs, flms, slms, tlms
const tables = {
  admins: "Password",
  mrs: "PASSWORD",
  flms: "Password",
  slms: "Password",
  tlms: "Password",
};

module.exports = {
  async up(queryInterface, Sequelize) {
    console.log("Starting password hashing migration for user tables (excluding admins)...\n");

    for (const [table, pwdCol] of Object.entries(tables)) {
      console.log(`📊 Processing table: ${table}`);

      try {
        // Fetch id + password columns (use backticks for MySQL)
        const [rows] = await queryInterface.sequelize.query(
          `SELECT id, \`${pwdCol}\` FROM \`${table}\`;`
        );

        if (rows.length === 0) {
          console.log(`   ⚠️  No records found in ${table}\n`);
          continue;
        }

        let updatedCount = 0;
        let skippedCount = 0;
        let errorCount = 0;

        for (const row of rows) {
          const pwd = row[pwdCol];
          const pk = row.id;

          // Skip empty passwords
          if (!pwd || pwd.trim() === "") {
            skippedCount++;
            continue;
          }

          // Skip if already hashed (bcrypt hashes start with $2a$, $2b$, or $2y$)
          if (
            pwd.startsWith("$2a$") ||
            pwd.startsWith("$2b$") ||
            pwd.startsWith("$2y$")
          ) {
            skippedCount++;
            continue;
          }

          try {
            // Hash the plain text password
            const hashed = await bcrypt.hash(pwd, SALT_ROUNDS);

            // Update the record using raw SQL query (MySQL requires backticks)
            await queryInterface.sequelize.query(
              `UPDATE \`${table}\` SET \`${pwdCol}\` = ? WHERE id = ?`,
              {
                replacements: [hashed, pk],
                type: queryInterface.sequelize.QueryTypes.UPDATE,
              }
            );

            updatedCount++;
            if (updatedCount % 10 === 0) {
              console.log(`   ✅ Updated ${updatedCount} records...`);
            }
          } catch (error) {
            errorCount++;
            console.error(`   ❌ Error updating ID ${pk} in ${table}:`, error.message);
          }
        }

        console.log(`\n   Summary for ${table}:`);
        console.log(`   ✅ Updated: ${updatedCount}`);
        console.log(`   ⏭️  Skipped (already hashed/empty): ${skippedCount}`);
        console.log(`   ❌ Errors: ${errorCount}\n`);
      } catch (error) {
        console.error(`   ❌ Error processing table ${table}:`, error.message);
      }
    }

    console.log("✅ Password hashing migration completed!");
  },

  async down(queryInterface, Sequelize) {
    // Password hashing cannot be reversed, so no rollback possible.
    console.log("⚠️  Down migration skipped — password hashing is irreversible.");
    console.log("   Passwords cannot be un-hashed. If you need to revert,");
    console.log("   you must restore from a database backup.");
  },
};

