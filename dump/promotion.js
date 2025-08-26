 // // --- Generalized Promotion Logic for All User Types ---
    // const promotionMap = {
    //   'mr': {
    //     nextRole: 'flm',
    //     sourceModel: Mr,
    //     targetModel: Flm,
    //     sourceKey: 'MRID',
    //     targetKey: 'FLMEmpID',
    //     fieldMap: (mr, req) => ({
    //       FLMEmpID: mr.MRID,
    //       BDMName: mr.USERNAME,
    //       Password: mr.PASSWORD || req.body.Password || null,
    //       HQ: req.body.newHQ,
    //       REGION: req.body.newRegion,
    //       ZONE: req.body.newZone,
    //       Email: mr.Email,
    //       slmId: req.body.slmId || null,
    //     }),
    //     joinTable: FlmMr,
    //     joinSourceKey: 'MRID',
    //     joinTargetKey: 'FLMEmpID',
    //   },
    //   'flm': {
    //     nextRole: 'slm',
    //     sourceModel: Flm,
    //     targetModel: Slm,
    //     sourceKey: 'FLMEmpID',
    //     targetKey: 'SLMEmpID',
    //     fieldMap: (flm, req) => ({
    //       SLMEmpID: flm.FLMEmpID,
    //       SLMName: flm.BDMName,
    //       Password: flm.Password || req.body.Password || null,
    //       HQ: req.body.newHQ,
    //       REGION: req.body.newRegion,
    //       ZONE: req.body.newZone,
    //       Email: flm.Email,
    //       tlmId: req.body.tlmId || null,
    //     }),
    //     joinTable: SlmFlm,
    //     joinSourceKey: 'flmId',
    //     joinTargetKey: 'slmId',
    //   },
    //   'slm': {
    //     nextRole: 'tlm',
    //     sourceModel: Slm,
    //     targetModel: Tlm,
    //     sourceKey: 'SLMEmpID',
    //     targetKey: 'TLMEmpID',
    //     fieldMap: (slm, req) => ({
    //       TLMEmpID: slm.SLMEmpID,
    //       TLMName: slm.SLMName,
    //       Password: slm.Password || req.body.Password || null,
    //       HQ: req.body.newHQ,
    //       ZONE: req.body.newZone,
    //       Email: slm.Email,
    //       adminId: req.body.adminId || null,
    //     }),
    //     joinTable: TlmSlm,
    //     joinSourceKey: 'slmId',
    //     joinTargetKey: 'tlmId',
    //   },
    //   'tlm': {
    //     nextRole: 'admin',
    //     sourceModel: Tlm,
    //     targetModel: Admin,
    //     sourceKey: 'TLMEmpID',
    //     targetKey: 'AdminId',
    //     fieldMap: (tlm, req) => ({
    //       AdminId: tlm.TLMEmpID,
    //       Name: tlm.TLMName,
    //       Password: tlm.Password || req.body.Password || null,
    //       HQ: req.body.newHQ,
    //       ZONE: req.body.newZone,
    //       Email: tlm.Email,
    //     }),
    //     joinTable: AdminTlm,
    //     joinSourceKey: 'tlmId',
    //     joinTargetKey: 'adminId',
    //   },    };

    // const lowerRole = role.toLowerCase();
    // const promoteToLower = promoteTo && promoteTo.toLowerCase();
    // if (promotionMap[lowerRole] && promotionMap[lowerRole].nextRole === promoteToLower) {
    //   // --- Promotion Field Validation ---
    //   const requiredFields = ['promoteTo', 'userId', 'role'];
    //   // For location/manager validation
    //   let managerField = '';
    //   switch (promoteToLower) {
    //     case 'flm': managerField = 'slmId'; break;
    //     case 'slm': managerField = 'tlmId'; break;
    //     case 'tlm': managerField = 'adminId'; break;
    //     case 'mr': managerField = 'flmId'; break;
    //   }
    //   // Always require HQ/REGION/ZONE for promotion
    //   requiredFields.push('newHQ', 'newRegion', 'newZone');
    //   if (managerField) requiredFields.push(managerField);
    //   // Do NOT require name/password fields from request, as they are copied from old user
    //   for (const field of requiredFields) {
    //     if (!req.body[field]) {
    //       return res.status(400).json({ error: `${field} is required for promotion.` });
    //     }
    //   }
    //   // --- END Promotion Field Validation ---
    //   const {
    //     sourceModel,
    //     targetModel,
    //     sourceKey,
    //     targetKey,
    //     fieldMap,
    //     joinTable,
    //     joinSourceKey,
    //     joinTargetKey,
    //   } = promotionMap[lowerRole];
    //   // Find the source user
    //   const user = await sourceModel.findOne({ where: { [sourceKey]: userId } });
    //   if (!user) {
    //     return res.status(404).json({ error: `${role.toUpperCase()} not found` });
    //   }
    //   // Optional: Check for pending/in progress tasks for this user
    //   let pendingTask = null;
    //   try {
    //     // const Task = require('../models').Task;
    //     pendingTask = await Task.findOne({
    //       where: {
    //         userId: userId,
    //         taskStatus: ['pending', 'in progress']
    //       }
    //     });
    //   } catch (e) { /* Task model may not exist for all roles */ }
    //   // Save old values for logging
    //   const oldValues = { ...user.get() };

    //   // Promotion logic (no future scheduling, no futureUserId)
    //   let task = null;
    //   // No logic for handleInFuture or futureUserId. Only create a Task for replaced user if needed (handled below).

    //   // --- Promotion Logic ---
    //   // Helper to generate a unique vacant ID
    //   const { v4: uuidv4 } = require('uuid');
    //   function makeVacantId(role) {
    //     return `vacant_${role}_${uuidv4().slice(0, 5)}`;
    //   }

    //   // 1. Set old record(s) of promoting user to vacant
    //     const vacantId = makeVacantId(lowerRole);
    //     // 1. Set all old records/associations of the promoting user to vacant
    //     await sourceModel.update({ [sourceKey]: vacantId }, { where: { [sourceKey]: userId } });
    //     if (joinTable) {
    //       await joinTable.update({ [joinSourceKey]: vacantId }, { where: { [joinSourceKey]: userId } });
    //     }
    //   // Update subordinates' manager field if needed (e.g., for FLM->MR, update MR.flmId)
    //     if (lowerRole === 'flm') {
    //       await Mr.update({ flmId: vacantId }, { where: { flmId: userId } });
    //     } else if (lowerRole === 'slm') {
    //       await Flm.update({ slmId: vacantId }, { where: { slmId: userId } });
    //     } else if (lowerRole === 'tlm') {
    //       await Slm.update({ tlmId: vacantId }, { where: { tlmId: userId } });
    //     }

    //     let replacedLog = null;
    //     let newUser = null;
    //     let replacedUser = null;
    //     let replacedWasVacant = false;
    //     // 2. If replacing another user (replacesUserId provided)
    //     if (req.body.replacesUserId) {
    //       // Check if replaced user is vacant
    //       replacedWasVacant = typeof req.body.replacesUserId === 'string' && req.body.replacesUserId.startsWith('vacant_');
    //       // Find replaced user
    //       replacedUser = await targetModel.findOne({ where: { [targetKey]: req.body.replacesUserId } });
    //       // Update replaced user's record/associations with the new promoted user's info
    //       // Retain username, password, empid from the promoting user; update HQ/region/zone/manager
    //       if (replacedUser) {
    //         const updateObj = {
    //           [targetKey]: replacedUser[targetKey], // Keep the same empid (or use newUser's if required)
    //           // Retain username/password from promoting user
    //           [Object.keys(replacedUser.toJSON()).find(k => k.toLowerCase().includes('name'))]: user[Object.keys(user.toJSON()).find(k => k.toLowerCase().includes('name'))],
    //           Password: user.Password || user.PASSWORD,
    //           HQ: req.body.newHQ,
    //           REGION: req.body.newRegion,
    //           ZONE: req.body.newZone,
    //         };
    //         // Set manager ID
    //         if (promoteToLower === 'flm') updateObj['slmId'] = req.body.slmId;
    //         else if (promoteToLower === 'slm') updateObj['tlmId'] = req.body.tlmId;
    //         else if (promoteToLower === 'tlm') updateObj['adminId'] = req.body.adminId;
    //         await targetModel.update(updateObj, { where: { [targetKey]: req.body.replacesUserId } });
    //         // Update join table association for replaced user
    //         if (joinTable) {
    //           let joinUpdate = {};
    //           joinUpdate[joinTargetKey] = replacedUser[targetKey];
    //           joinUpdate[joinSourceKey] = userId;
    //           await joinTable.update(joinUpdate, { where: { [joinTargetKey]: replacedUser[targetKey] } });
    //         }
    //       }
    //       // Only create a pending Task for replaced user if NOT vacant
    //       if (!replacedWasVacant) {
    //         await Task.create({
    //           createdBy: adminId,
    //           userId: req.body.replacesUserId,
    //           taskStatus: 'pending',
    //           event: 'update_user',
    //           note: 'Automated: replaced user must be handled for promotion, resignation, or lateral shift.'
    //         });
    //       }
    //       // Log for replaced user
    //       replacedLog = await UserReplacementLog.create({
    //         createdBy: adminId,
    //         userId: req.body.replacesUserId,
    //         replacesUserId: userId,
    //         action: replacedWasVacant ? 'replaced_vacant' : 'replaced_by_promotion',
    //         oldId: req.body.replacesUserId,
    //         newId: userId,
    //         oldRole: promoteTo.toUpperCase(),
    //         newRole: promoteTo.toUpperCase(),
    //         oldHQ: req.body.newHQ,
    //         newHQ: req.body.newHQ,
    //         oldRegion: req.body.newRegion,
    //         newRegion: req.body.newRegion,
    //         oldZone: req.body.newZone,
    //         newZone: req.body.newZone,
    //         oldManagerId: null,
    //         newManagerId: null,
    //         moveSubtree: false,
    //         oldUsername: user[Object.keys(user.toJSON()).find(k => k.toLowerCase().includes('name'))],
    //         oldPassword: user.Password || user.PASSWORD,
    //         metadata: null
    //       });
    //       // For scenarios (2) and (3), the promoted user is now at replacedUser's position, so do not create a new record, just update
    //       newUser = await targetModel.findOne({ where: { [targetKey]: req.body.replacesUserId } });
    //     } else {
    //       // 3. Promotion to new role (not replacing anyone): create new record for promoted role
    //       const targetData = {};
    //       // Retain username, password, empid
    //       targetData[targetKey] = user[sourceKey];
    //       targetData[Object.keys(user.toJSON()).find(k => k.toLowerCase().includes('name'))] = user[Object.keys(user.toJSON()).find(k => k.toLowerCase().includes('name'))];
    //       targetData['Password'] = user.Password || user.PASSWORD;
    //       targetData['HQ'] = req.body.newHQ;
    //       targetData['REGION'] = req.body.newRegion;
    //       targetData['ZONE'] = req.body.newZone;
    //       // Set manager ID
    //       if (promoteToLower === 'flm') targetData['slmId'] = req.body.slmId;
    //       else if (promoteToLower === 'slm') targetData['tlmId'] = req.body.tlmId;
    //       else if (promoteToLower === 'tlm') targetData['adminId'] = req.body.adminId;
    //       newUser = await targetModel.create(targetData);
    //       // Create join table association
    //       if (joinTable && newUser[targetKey] && userId) {
    //         await joinTable.create({ [joinTargetKey]: newUser[targetKey], [joinSourceKey]: userId });
    //       }
    //     }
    //     // 4. Mark task as completed if found
    //     if (pendingTask) {
    //       pendingTask.status = 'completed';
    //       await pendingTask.save();
    //     }

    //   // 5. Add join table entry if applicable (new associations)
    //   if (joinTable && newUser[targetKey] && userId) {
    //     await joinTable.create({ [joinTargetKey]: newUser[targetKey], [joinSourceKey]: userId });
    //   }
    //   // Add record to UserReplacementLog
    //   // const UserReplacementLog = require('../models').UserReplacementLog;
    //   // Determine old and new manager IDs for audit log
    //   let oldManagerId = null, newManagerId = null;
    //   if (role.toLowerCase() === 'mr') {
    //     oldManagerId = user.flmId || null;
    //     newManagerId = req.body.slmId || null;
    //   } else if (role.toLowerCase() === 'flm') {
    //     oldManagerId = user.slmId || null;
    //     newManagerId = req.body.tlmId || null;
    //   } else if (role.toLowerCase() === 'slm') {
    //     oldManagerId = user.tlmId || null;
    //     newManagerId = req.body.adminId || null;
    //   } else if (role.toLowerCase() === 'tlm') {
    //     oldManagerId = user.adminId || null;
    //     newManagerId = null; // No higher manager for admin
    //   }
    //     const promoCreds = await getUserCredentialsForLog(sourceModel, userId, role, t);
    //     const log = await UserReplacementLog.create({
    //       createdBy: adminId,
    //       userId: userId,
    //       replacesUserId: req.body.replacesUserId || null,
    //       action: req.body.replacesUserId ? (replacedWasVacant ? 'promoted_and_replaced_vacant' : 'promoted_and_replaced') : 'promoted',
    //       oldId: userId,
    //       newId: newUser[targetKey],
    //       oldRole: role.toUpperCase(),
    //       newRole: promoteTo.toUpperCase(),
    //       oldHQ: oldValues.HQ,
    //       newHQ: newUser.HQ,
    //       oldRegion: oldValues.REGION,
    //       newRegion: newUser.REGION,
    //       oldZone: oldValues.ZONE,
    //       newZone: newUser.ZONE,
    //       oldManagerId: null,
    //       newManagerId: null,
    //       moveSubtree: false,
    //       oldUsername: promoCreds.oldUsername,
    //       oldPassword: promoCreds.oldPassword,
    //       metadata: promoCreds.metadata,
    //     });

    //     return res.status(201).json({ 
    //       message: `${role.toUpperCase()} promoted to ${promoteTo.toUpperCase()}${req.body.replacesUserId ? ' (replaced user: ' + req.body.replacesUserId + ')' : ''}`,
    //       promoted: newUser, 
    //       log, 
    //       replacedLog, 
    //       task: pendingTask 
    //     });
    //   }

    const lowerRole = role.toLowerCase();
    const promoteToLower = promoteTo && promoteTo.toLowerCase();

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
      }
    };

    if (!promotionMap[lowerRole] || promotionMap[lowerRole].nextRole !== promoteToLower) {
      return res.status(400).json({ error: 'Unsupported promotion path.' });
    }

    // --- Validate required fields ---
    const { sourceModel, targetModel, sourceKey, targetKey, joinTable, joinSourceKey, joinTargetKey, managerField } = promotionMap[lowerRole];
    const requiredFields = ['promoteTo', 'userId', 'role', 'newHQ', 'newRegion', 'newZone'];
    if (managerField) requiredFields.push(managerField);
    for (const field of requiredFields) {
      if (!req.body[field]) {
        return res.status(400).json({ error: `${field} is required for promotion.` });
      }
    }

    const user = await sourceModel.findOne({ where: { [sourceKey]: userId } });
    if (!user) return res.status(404).json({ error: `${role.toUpperCase()} not found.` });

    const oldValues = { ...user.get() };
    let pendingTask = await Task.findOne({
      where: {
        userId,
        taskStatus: ['pending', 'in progress']
      }
    });

// Update subordinates if needed
if (lowerRole === 'flm') await Mr.update({ flmId: vacantId }, { where: { flmId: userId } });
if (lowerRole === 'slm') await Flm.update({ slmId: vacantId }, { where: { slmId: userId } });
if (lowerRole === 'tlm') await Slm.update({ tlmId: vacantId }, { where: { tlmId: userId } });

if (lowerRole === 'tlm') {
  // --- Special Case: TLM to ADMIN does not create new record ---
  const promoCreds = await getUserCredentialsForLog(sourceModel, userId, role);
  const log = await UserReplacementLog.create({
    // ... (rest of the code remains the same)
        createdBy: adminId,
        userId,
        replacesUserId: null,
        action: 'promoted',
        oldId: userId,
        newId: null,
        oldRole: 'TLM',
        newRole: 'ADMIN',
        oldHQ: oldValues.HQ,
        newHQ: req.body.newHQ,
        oldRegion: oldValues.REGION,
        newRegion: req.body.newRegion,
        oldZone: oldValues.ZONE,
        newZone: req.body.newZone,
        oldManagerId: oldValues.adminId || null,
        newManagerId: null,
        moveSubtree: false,
        oldUsername: promoCreds.oldUsername,
        oldPassword: promoCreds.oldPassword,
        metadata: promoCreds.metadata,
      });

      if (pendingTask) {
        pendingTask.taskStatus = 'completed';
        await pendingTask.save();
      }

      return res.status(201).json({ message: `TLM promoted to ADMIN`, log });
    }

    // --- Promotion replacing someone ---
    if (replacesUserId) {
      const isVacant = replacesUserId.startsWith('vacant_');
      replacedUser = await targetModel.findOne({ where: { [targetKey]: replacesUserId } });
      if (!replacedUser) return res.status(404).json({ error: `User to be replaced not found.` });

      const nameKey = Object.keys(replacedUser.toJSON()).find(k => k.toLowerCase().includes('name'));
      const updateObj = {
        [targetKey]: replacesUserId,
        [nameKey]: user[nameKey],
        Password: user.Password || user.PASSWORD,
        HQ: req.body.newHQ,
        REGION: req.body.newRegion,
        ZONE: req.body.newZone,
      };
      if (managerField) updateObj[managerField] = req.body[managerField];
      await targetModel.update(updateObj, { where: { [targetKey]: replacesUserId } });
      if (joinTable) {
        await joinTable.update({
          [joinTargetKey]: replacesUserId,
          [joinSourceKey]: userId
        }, { where: { [joinTargetKey]: replacesUserId } });
      }

      if (!isVacant) {
        await Task.create({
          createdBy: adminId,
          userId: replacesUserId,
          taskStatus: 'pending',
          event: 'update_user',
          note: 'Automated: replaced user must be handled.'
        });
      }

      replacedLog = await UserReplacementLog.create({
        createdBy: adminId,
        userId: replacesUserId,
        replacesUserId: userId,
        action: isVacant ? 'replaced_vacant' : 'replaced_by_promotion',
        oldId: replacesUserId,
        newId: userId,
        oldRole: promoteTo.toUpperCase(),
        newRole: promoteTo.toUpperCase(),
        oldHQ: req.body.newHQ,
        newHQ: req.body.newHQ,
        oldRegion: req.body.newRegion,
        newRegion: req.body.newRegion,
        oldZone: req.body.newZone,
        newZone: req.body.newZone,
        oldManagerId: null,
        newManagerId: null,
        moveSubtree: false,
        oldUsername: user[nameKey],
        oldPassword: user.Password || user.PASSWORD,
        metadata: null
      });

      newUser = await targetModel.findOne({ where: { [targetKey]: replacesUserId } });
    } else {
      // --- Promotion to new role (no replacement) ---
      const nameKey = Object.keys(user.toJSON()).find(k => k.toLowerCase().includes('name'));
      const createObj = {
        [targetKey]: user[sourceKey],
        [nameKey]: user[nameKey],
        Password: user.Password || user.PASSWORD,
        HQ: req.body.newHQ,
        REGION: req.body.newRegion,
        ZONE: req.body.newZone,
      };
      if (managerField) createObj[managerField] = req.body[managerField];
      newUser = await targetModel.create(createObj);

      if (joinTable) {
        await joinTable.create({
          [joinTargetKey]: newUser[targetKey],
          [joinSourceKey]: userId
        });
      }
    }

    const promoCreds = await getUserCredentialsForLog(sourceModel, userId, role);
    let log=null
    try{
      log = await UserReplacementLog.create({
        createdBy: adminId,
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
      });
    }
    catch(err){
      console.error("Failed to log promotion:", e.message);
    }
    

    if (pendingTask) {
      pendingTask.taskStatus = 'completed';
      await pendingTask.save();
    }

    return res.status(201).json({
      message: `${role.toUpperCase()} promoted to ${promoteTo.toUpperCase()}${replacesUserId ? ' (replaced user: ' + replacesUserId + ')' : ''}`,
      promoted: newUser,
      log,
      replacedLog,
      task: pendingTask
    });

  } catch (err) {
    if (err.name === 'SequelizeValidationError') {
      return res.status(400).json({ error: err.errors.map(e => e.message) });
    }
    return res.status(500).json({ error: err.message });
  }
};

//       return res.status(400).json({ error: 'Invalid action or unsupported promotion path.' });
//   }
//    catch (err) {
//     // res.status(500).json({ error: err.message });
//     if (err.name === 'SequelizeValidationError') {
//       return res.status(400).json({ error: err.errors.map(e => e.message) });
//     }
//     return res.status(500).json({ error: err.message });
//   }
// }
