// --- Promotion Logic ---
    if (req.body.action && req.body.action.toLowerCase() === 'promotion') {
      const { userId, role, promoteTo, replacesUserId, newHQ, newRegion, newZone } = req.body;
      const adminIdSession = req.user?.id;
      const lowerRole = role?.toLowerCase();
      const promoteToLower = promoteTo?.toLowerCase();

      const promotionMap = {
        mr: {
          nextRole: 'flm',
          sourceModel: Mr,
          targetModel: Flm,
          sourceKey: 'MRID',
          targetKey: 'FLMEmpID',
          joinTable: FlmMr,
          joinSourceKey: 'MRID',
          joinTargetKey: 'FLMEmpID',
          managerField: 'slmId',
          nameField: 'USERNAME',
          passwordField: 'PASSWORD',
          subordinateJoinTable: null,
          managerJoinTable: 'SlmFlm', // New FLM needs SLM association
          managerJoinFields: {
            sourceField: 'flmId',  // Field name in SlmFlm for FLM ID
            targetField: 'slmId'   // Field name in SlmFlm for SLM ID
          },
          nameMapping: {                 // Mapping for name and password fields to reatin teh values while promoting a user
            sourceName: 'USERNAME',    // MR field
            targetName: 'BDMName',     // FLM field
            sourcePassword: 'PASSWORD',// MR field
            targetPassword: 'Password' // FLM field
          },

        },
        flm: {
          nextRole: 'slm',
          sourceModel: Flm,
          targetModel: Slm,
          sourceKey: 'FLMEmpID',
          targetKey: 'SLMEmpID',
          joinTable: SlmFlm,
          joinSourceKey: 'flmId',
          joinTargetKey: 'slmId',
          managerField: 'tlmId',
          nameField: 'BDMName',
          passwordField: 'Password',
          subordinateJoinTable: FlmMr,
          managerJoinTable: 'TlmSlm', // New SLM needs TLM association
          managerJoinFields: {
            sourceField: 'slmId',  // Field name in TlmSlm for SLM ID
            targetField: 'tlmId'   // Field name in TlmSlm for TLM ID
          },
          nameMapping: {
            sourceName: 'BDMName',
            targetName: 'SLMName',
            sourcePassword: 'Password',
            targetPassword: 'Password',
          },
        },
        slm: {
          nextRole: 'tlm',
          sourceModel: Slm,
          targetModel: Tlm,
          sourceKey: 'SLMEmpID',
          targetKey: 'TLMEmpID',
          joinTable: TlmSlm,
          joinSourceKey: 'slmId',
          joinTargetKey: 'tlmId',
          managerField: 'adminId',
          nameField: 'SLMName',
          passwordField: 'Password',
          subordinateJoinTable: SlmFlm,
          managerJoinTable: 'AdminTlm', // New TLM needs Admin association
          managerJoinFields: {
            sourceField: 'tlmId',  // Field name in AdminTlm for TLM ID
            targetField: 'adminId' // Field name in AdminTlm for Admin ID
          },
          nameMapping: {
            sourceName: 'SLMName',
            targetName: 'TLMName',
            sourcePassword: 'Password',
            targetPassword: 'Password',
          },
        },
        tlm: {
          nextRole: 'admin',
          sourceModel: Tlm,
          targetModel: Admin,
          sourceKey: 'TLMEmpID',
          targetKey: 'AdminId',
          joinTable: AdminTlm,
          joinSourceKey: 'tlmId',
          joinTargetKey: 'adminId',
          managerField: null,
          nameField: 'TLMName',
          passwordField: 'Password',
          subordinateJoinTable: TlmSlm,
          managerJoinTable: null, // Admin has no manager
          nameMapping: {
            sourceName: 'TLMName',
            targetName: 'AdminName', // Adjust if your Admin table uses different field names
            sourcePassword: 'Password',
            targetPassword: 'Password',
          },
        }
      };

      if (!promotionMap[lowerRole] || promotionMap[lowerRole].nextRole !== promoteToLower) {
        return res.status(400).json({ error: 'Unsupported promotion path.' });
      }

      const {
        sourceModel,
        targetModel,
        sourceKey,
        targetKey,
        joinTable,
        joinSourceKey,
        joinTargetKey,
        managerField,
        nameField,
        passwordField,
        subordinateJoinTable,
        managerJoinTable
      } = promotionMap[lowerRole];

      // Validate required fields
      const requiredFields = ['promoteTo', 'userId', 'role', 'newHQ', 'newRegion', 'newZone'];
      if (managerField) requiredFields.push(managerField);
      for (const field of requiredFields) {
        if (!req.body[field]) {
          return res.status(400).json({ error: `${field} is required for promotion.` });
        }
      }

      const sequelize = require('../models').sequelize;
      const t = await sequelize.transaction();

      try {
        // 1. Find the source user with lock
        const user = await sourceModel.findOne({
          where: { [sourceKey]: userId },
          transaction: t,
          lock: t.LOCK.UPDATE
        });

        if (!user) {
          await t.rollback();
          return res.status(404).json({ error: `${role.toUpperCase()} not found.` });
        }

        const oldValues = { ...user.get() };
        const vacantId = `vacant_${lowerRole}_${uuidv4().slice(0, 5)}`;

        // 2. Handle TLM→Admin special case
        if (lowerRole === 'tlm') {
          const promoCreds = await getUserCredentialsForLog(sourceModel, userId, role, t);

          // Create promotion log
          await UserReplacementLog.create({
            createdBy: adminIdSession,
            userId: userId,
            replacesUserId: null,
            action: 'promoted_tlm_to_admin',
            oldId: userId,
            newId: null,
            oldRole: role.toUpperCase(),
            newRole: promoteTo.toUpperCase(),
            oldHQ: oldValues.HQ,
            newHQ: newHQ,
            oldRegion: oldValues.REGION,
            newRegion: newRegion,
            oldZone: oldValues.ZONE,
            newZone: newZone,
            oldManagerId: user.adminId || null,
            newManagerId: null,
            moveSubtree: false,
            oldUsername: user.TLMName,
            oldPassword: user.Password,
            metadata: JSON.stringify({
              username: user.TLMName,
              password: user.Password,
              email: user.EMAIL,
              hq: oldValues.HQ,
              region: oldValues.REGION,
              zone: oldValues.ZONE
            })
          }, { transaction: t });

          // Mark TLM as vacant
          await sourceModel.update({
            [sourceKey]: vacantId,
            [nameField]: null,
            // [passwordField]: null 
          }, {
            where: { [sourceKey]: userId },
            transaction: t
          });

          if (joinTable) {
            await joinTable.update({
              [joinSourceKey]: vacantId
            }, {
              where: { [joinSourceKey]: userId },
              transaction: t
            });
          }

          await t.commit();
          return res.status(201).json({ message: `TLM promoted to ADMIN, current place marked vacant.` });
        }

        // 3. For regular promotions (MR→FLM, FLM→SLM, SLM→TLM)
        let newUser;
        let promotionLog, vacancyLog;

        // Get all credentials before making any changes
        const sourceCreds = {
          username: user[nameField],
          password: user[passwordField],
          email: user.EMAIL || null,
          hq: oldValues.HQ,
          region: oldValues.REGION,
          zone: oldValues.ZONE
        };

        const {
          nameMapping: {
            sourceName,
            targetName,
            sourcePassword,
            targetPassword,
            sourceEmail,
            targetEmail
          }
        } = promotionMap[lowerRole];



        if (replacesUserId) {
          // Promotion with replacement
          const isVacant = replacesUserId.startsWith('vacant_');

          // Get the user being replaced (if exists)
          const replacedUser = await targetModel.findOne({
            where: { [targetKey]: replacesUserId },
            transaction: t
          });

          // For promotion with replacement:
          const updateObj = {
            [targetKey]: replacesUserId,
            [targetName]: user[sourceName],        // Mapped username
            [targetPassword]: user[sourcePassword], // Mapped password
            [targetEmail]: user[sourceEmail] || null, // Mapped email
            HQ: newHQ,
            REGION: newRegion,
            ZONE: newZone
          };
          if (managerField) updateObj[managerField] = req.body[managerField];

          if (replacedUser) {
            await targetModel.update(updateObj, {
              where: { [targetKey]: replacesUserId },
              transaction: t
            });
          } else {
            await targetModel.create(updateObj, { transaction: t });
          }

          // // Create new manager association (SLMFLM for FLM, etc.)
          // if (managerJoinTable) {
          //   const managerJoinModel = sequelize.models[managerJoinTable];
          //   await managerJoinModel.create({
          //     [joinTargetKey]: req.body[managerField], // SLM ID for FLM
          //     [joinSourceKey]: replacesUserId // New FLM ID
          //   }, { transaction: t });
          // }
          // In the promotion with replacement section:
          // if (managerJoinTable) {
          //   const managerJoinModel = sequelize.models[managerJoinTable];
          //   await managerJoinModel.create({
          //     [joinTargetKey]: req.body[managerField], // SLM ID (slmId)
          //     [joinSourceKey]: replacesUserId // FLM ID (flmId)
          //   }, { 
          //     transaction: t 
          //   });
          // }
          // Then modify the manager association creation code:
          if (managerJoinTable) {
            const managerJoinModel = sequelize.models[managerJoinTable];
            const { sourceField, targetField } = promotionMap[lowerRole].managerJoinFields;

            // Validate required fields
            if (!req.body[managerField]) {
              await t.rollback();
              return res.status(400).json({
                error: `${managerField} is required for ${promoteTo} promotion`
              });
            }

            const sourceId = replacesUserId || newUser[targetKey];
            if (!sourceId) {
              await t.rollback();
              return res.status(400).json({
                error: `Could not determine promoted user ID for association`
              });
            }

            await managerJoinModel.create({
              [targetField]: req.body[managerField], // Manager's ID (SLM for FLM)
              [sourceField]: sourceId               // Promoted user's ID
            }, {
              transaction: t
            });
          }

          // Log the replacement
          const replacedCreds = replacedUser ? {
            username: replacedUser[nameField],
            password: replacedUser[passwordField],
            email: replacedUser.EMAIL || null
          } : { username: null, password: null, email: null };

          await UserReplacementLog.create({
            createdBy: adminIdSession,
            userId: replacesUserId,
            replacesUserId: userId,
            action: isVacant ? 'replaced_vacant' : 'replaced_by_promotion',
            oldId: replacesUserId,
            newId: userId,
            oldRole: promoteTo.toUpperCase(),
            newRole: promoteTo.toUpperCase(),
            oldHQ: replacedUser?.HQ || null,
            newHQ: newHQ,
            oldRegion: replacedUser?.REGION || null,
            newRegion: newRegion,
            oldZone: replacedUser?.ZONE || null,
            newZone: newZone,
            oldManagerId: replacedUser?.[managerField] || null,
            newManagerId: req.body[managerField] || null,
            moveSubtree: false,
            oldUsername: replacedCreds.username,
            oldPassword: replacedCreds.password,
            metadata: JSON.stringify({
              username: replacedCreds.username,
              password: replacedCreds.password,
              email: replacedCreds.email,
              hq: replacedUser?.HQ || null,
              region: replacedUser?.REGION || null,
              zone: replacedUser?.ZONE || null
            })
          }, { transaction: t });

          newUser = await targetModel.findOne({
            where: { [targetKey]: replacesUserId },
            transaction: t
          });

          // Create task for replaced user if not vacant
          if (!isVacant) {
            await Task.create({
              createdBy: adminIdSession,
              userId: replacesUserId,
              taskStatus: 'pending',
              event: 'update_user',
              note: 'Automated: replaced user must be handled.'
            }, { transaction: t });
          }
        } else {
          // Promotion without replacement - create new record
          const createObj = {
            [targetKey]: user[sourceKey],
            [targetName]: user[sourceName],        // Mapped username
            [targetPassword]: user[sourcePassword], // Mapped password
            [targetEmail]: user[sourceEmail] || null, // Mapped email
            HQ: newHQ,
            REGION: newRegion,
            ZONE: newZone
          };
          if (managerField) createObj[managerField] = req.body[managerField];

          newUser = await targetModel.create(createObj, { transaction: t });

          // // Create new manager association (SLMFLM for FLM, etc.)
          // if (managerJoinTable) {
          //   const managerJoinModel = sequelize.models[managerJoinTable];
          //   await managerJoinModel.create({
          //     [joinTargetKey]: req.body[managerField], // SLM ID for FLM
          //     [joinSourceKey]: newUser[targetKey] // New FLM ID
          //   }, { transaction: t });
          // }

          // // In the promotion without replacement section:
          // if (managerJoinTable) {
          //   const managerJoinModel = sequelize.models[managerJoinTable];
          //   await managerJoinModel.create({
          //     [joinTargetKey]: req.body[managerField], // SLM ID (slmId)
          //     [joinSourceKey]: newUser[targetKey] // FLM ID (flmId)
          //   }, { 
          //     transaction: t 
          //   });
          // }
          // Then modify the manager association creation code:
          if (managerJoinTable) {
            const managerJoinModel = sequelize.models[managerJoinTable];
            const { sourceField, targetField } = promotionMap[lowerRole].managerJoinFields;

            // Validate required fields
            if (!req.body[managerField]) {
              await t.rollback();
              return res.status(400).json({
                error: `${managerField} is required for ${promoteTo} promotion`
              });
            }

            const sourceId = replacesUserId || newUser[targetKey];
            if (!sourceId) {
              await t.rollback();
              return res.status(400).json({
                error: `Could not determine promoted user ID for association`
              });
            }

            await managerJoinModel.create({
              [targetField]: req.body[managerField], // Manager's ID (SLM for FLM)
              [sourceField]: sourceId               // Promoted user's ID
            }, {
              transaction: t
            });
          }
        }

        // 4. Mark source user as vacant - set username and password to null
        await sourceModel.update({
          [sourceKey]: vacantId,
          [nameField]: null,
          // [passwordField]: null 
        }, {
          where: { [sourceKey]: userId },
          transaction: t
        });

        // Update join tables to point to vacant
        if (joinTable) {
          await joinTable.update({
            [joinSourceKey]: vacantId
          }, {
            where: { [joinSourceKey]: userId },
            transaction: t
          });
        }

        // Update subordinate join tables if needed
        if (subordinateJoinTable) {
          await subordinateJoinTable.update({
            [joinSourceKey]: vacantId
          }, {
            where: { [joinSourceKey]: userId },
            transaction: t
          });
        }

        // 5. Create vacancy log for the old position
        vacancyLog = await UserReplacementLog.create({
          createdBy: adminIdSession,
          userId: userId,
          replacesUserId: null,
          action: 'position_vacated',
          oldId: userId,
          newId: vacantId,
          oldRole: role.toUpperCase(),
          newRole: role.toUpperCase(),
          oldHQ: oldValues.HQ,
          newHQ: null,
          oldRegion: oldValues.REGION,
          newRegion: null,
          oldZone: oldValues.ZONE,
          newZone: null,
          oldManagerId: oldValues[managerField] || null,
          newManagerId: null,
          moveSubtree: false,
          oldUsername: sourceCreds.username,
          oldPassword: sourceCreds.password,
          metadata: JSON.stringify(sourceCreds)
        }, { transaction: t });

        // 6. Create promotion log
        promotionLog = await UserReplacementLog.create({
          createdBy: adminIdSession,
          userId,
          replacesUserId: replacesUserId || null,
          action: replacesUserId
            ? (replacesUserId.startsWith('vacant_') ? 'promoted_and_replaced_vacant' : 'promoted_and_replaced')
            : 'promoted',
          oldId: userId,
          newId: newUser[targetKey],
          oldRole: role.toUpperCase(),
          newRole: promoteTo.toUpperCase(),
          oldHQ: oldValues.HQ,
          newHQ: newUser.HQ,
          oldRegion: oldValues.REGION,
          newRegion: newUser.REGION,
          oldZone: oldValues.ZONE,
          newZone: newUser.ZONE,
          oldManagerId: oldValues[managerField] || null,
          newManagerId: req.body[managerField] || null,
          moveSubtree: false,
          oldUsername: sourceCreds.username,
          oldPassword: sourceCreds.password,
          metadata: JSON.stringify({
            ...sourceCreds,
            newManagerId: req.body[managerField] || null
          })
        }, { transaction: t });

        // 7. Complete any pending tasks for promoted user
        const pendingTask = await Task.findOne({
          where: { userId, taskStatus: ['pending', 'in progress'] },
          transaction: t
        });
        if (pendingTask) {
          pendingTask.taskStatus = 'completed';
          await pendingTask.save({ transaction: t });
        }

        await t.commit();
        return res.status(201).json({
          message: `${role.toUpperCase()} promoted to ${promoteTo.toUpperCase()}`,
          promoted: newUser,
          logs: {
            promotion: promotionLog,
            vacancy: vacancyLog
          }
        });
      } catch (err) {
        await t.rollback();
        console.error("Promotion transaction failed:", err);
        return res.status(500).json({ error: err.message });
      }
    }