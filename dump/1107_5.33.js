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
          nameField: 'USERNAME'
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
          nameField: 'BDMName'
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
          nameField: 'SLMName'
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
          nameField: 'TLMName'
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
        nameField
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
        // 1. Find the source user
        const user = await sourceModel.findOne({ where: { [sourceKey]: userId }, transaction: t });
        if (!user) {
          await t.rollback();
          return res.status(404).json({ error: `${role.toUpperCase()} not found.` });
        }
    
        const oldValues = { ...user.get() };
        const vacantId = `vacant_${lowerRole}_${uuidv4().slice(0, 5)}`;
    
        // 2. Handle TLM→Admin special case
        if (lowerRole === 'tlm') {
          const promoCreds = await getUserCredentialsForLog(sourceModel, userId, role, t);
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
            oldUsername: promoCreds?.oldUsername,
            oldPassword: promoCreds?.oldPassword,
            metadata: promoCreds?.metadata || null
          }, { transaction: t });
    
          // Mark TLM as vacant
          await sourceModel.update({ [sourceKey]: vacantId }, { where: { [sourceKey]: userId }, transaction: t });
          if (joinTable) {
            await joinTable.update({ [joinSourceKey]: vacantId }, { where: { [joinSourceKey]: userId }, transaction: t });
          }
    
          await t.commit();
          return res.status(201).json({ message: `TLM promoted to ADMIN, current place marked vacant.` });
        }
    
        // 3. For MR→FLM, FLM→SLM, SLM→TLM promotions
        let newUser;
        
        if (replacesUserId) {
          // Promotion with replacement
          const isVacant = replacesUserId.startsWith('vacant_');
          
          // Get credentials of user being replaced (for logging)
          const replacedCreds = await getUserCredentialsForLog(targetModel, replacesUserId, promoteTo, t);
          
          // Update the replaced user's record with promoted user's info
          const updateObj = {
            [targetKey]: replacesUserId,
            [nameField]: user[nameField],
            PASSWORD: user.PASSWORD || user.Password,
            HQ: newHQ,
            REGION: newRegion,
            ZONE: newZone
          };
          if (managerField) updateObj[managerField] = req.body[managerField];
          
          await targetModel.update(updateObj, { where: { [targetKey]: replacesUserId }, transaction: t });
          
          // Create new association
          if (joinTable) {
            await joinTable.create({ 
              [joinTargetKey]: replacesUserId, 
              [joinSourceKey]: userId 
            }, { transaction: t });
          }
          
          // Log the replacement
          await UserReplacementLog.create({
            createdBy: adminIdSession,
            userId: replacesUserId,
            replacesUserId: userId,
            action: isVacant ? 'replaced_vacant' : 'replaced_by_promotion',
            oldId: replacesUserId,
            newId: userId,
            oldRole: promoteTo.toUpperCase(),
            newRole: promoteTo.toUpperCase(),
            oldHQ: newHQ,
            newHQ: newHQ,
            oldRegion: newRegion,
            newRegion: newRegion,
            oldZone: newZone,
            newZone: newZone,
            oldManagerId: null,
            newManagerId: req.body[managerField] || null,
            moveSubtree: false,
            oldUsername: replacedCreds?.oldUsername,
            oldPassword: replacedCreds?.oldPassword,
            metadata: replacedCreds?.metadata || null
          }, { transaction: t });
          
          newUser = await targetModel.findOne({ where: { [targetKey]: replacesUserId }, transaction: t });
          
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
            [nameField]: user[nameField],
            PASSWORD: user.PASSWORD || user.Password,
            HQ: newHQ,
            REGION: newRegion,
            ZONE: newZone
          };
          if (managerField) createObj[managerField] = req.body[managerField];
          
          newUser = await targetModel.create(createObj, { transaction: t });
          
          // Create new association
          if (joinTable) {
            await joinTable.create({ 
              [joinTargetKey]: newUser[targetKey], 
              [joinSourceKey]: userId 
            }, { transaction: t });
          }
        }
    
        // 4. Mark source user as vacant (AFTER creating the new record)
        await sourceModel.update({ [sourceKey]: vacantId }, { where: { [sourceKey]: userId }, transaction: t });
        
        // Update join tables to point to vacant
        if (joinTable) {
          await joinTable.update({ [joinSourceKey]: vacantId }, { where: { [joinSourceKey]: userId }, transaction: t });
        }
        
        // For MR→FLM, update FLMMR table to point to vacant
        if (lowerRole === 'mr') {
          await FlmMr.update({ MRID: vacantId }, { where: { MRID: userId }, transaction: t });
        }
        // For FLM→SLM, update SLMFLM table to point to vacant
        else if (lowerRole === 'flm') {
          await SlmFlm.update({ flmId: vacantId }, { where: { flmId: userId }, transaction: t });
        }
        // For SLM→TLM, update TLMSLM table to point to vacant
        else if (lowerRole === 'slm') {
          await TlmSlm.update({ slmId: vacantId }, { where: { slmId: userId }, transaction: t });
        }
    
        // 5. Log the promotion
        const promoCreds = await getUserCredentialsForLog(sourceModel, userId, role, t);
        await UserReplacementLog.create({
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
          oldUsername: promoCreds.oldUsername,
          oldPassword: promoCreds.oldPassword,
          metadata: promoCreds.metadata,
        }, { transaction: t });
    
        // 6. Complete any pending tasks for promoted user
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
          promoted: newUser
        });
      } catch (err) {
        await t.rollback();
        console.error("Promotion transaction failed:", err);
        return res.status(500).json({ error: err.message });
      }
    }