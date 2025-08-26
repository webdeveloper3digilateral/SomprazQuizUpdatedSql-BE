const handleResignation = async (req, res, adminId) => {
  const { userId, role } = req.body;
  if (!userId || !role) {
    return res.status(400).json({ error: 'userId and role are required for resignation' });
  }

  const resignationMap = {
    mr: {
      model: Mr,
      key: 'MRID',
      join: { model: FlmMr, key: 'MRID' }
    },
    flm: {
      model: Flm,
      key: 'FLMEmpID',
      join: { model: SlmFlm, key: 'flmId' }
    },
    slm: {
      model: Slm,
      key: 'SLMEmpID',
      join: { model: TlmSlm, key: 'slmId' }
    },
    tlm: {
      model: Tlm,
      key: 'TLMEmpID',
      join: { model: AdminTlm, key: 'tlmId' }
    },
    admin: {
      model: Admin,
      key: 'AdminId',
      join: null
    }
  };

  const r = resignationMap[role.toLowerCase()];
  const nameFields = {
    mr: 'USERNAME',
    flm: 'BDMName',
    slm: 'SLMName',
    tlm: 'TLMName'
  };
  const nameField = nameFields[role.toLowerCase()];
  let task = null;

  if (!r) return res.status(400).json({ error: 'Invalid role for resignation' });

  let user = await r.model.findOne({ where: { [r.key]: userId } });
  if (!user) {
    // Try to restore from logs/tasks
    let username = req.body[nameField] || '';
    let password = req.body.PASSWORD || '';
    const recentLog = await UserReplacementLog.findOne({ where: { userId }, order: [['createdAt', 'DESC']] });
    if ((!username || !password) && recentLog) {
      if (recentLog.metadata) {
        try {
          const meta = typeof recentLog.metadata === 'string' ? JSON.parse(recentLog.metadata) : recentLog.metadata;
          if (!username && meta && meta.username) username = meta.username;
          if (!password && meta && meta.password) password = meta.password;
        } catch (e) { }
      }
      if (!username && recentLog.oldUsername) username = recentLog.oldUsername;
      if (!password && recentLog.oldPassword) password = recentLog.oldPassword;
    }
    const recentTask = await Task.findOne({ where: { userId, taskStatus: ['pending', 'in progress'] }, order: [['createdAt', 'DESC']] });
    if ((!username || !password) && recentTask && recentTask.note) {
      try {
        const meta = typeof recentTask.note === 'string' ? JSON.parse(recentTask.note) : recentTask.note;
        if (!username && meta && meta.username) username = meta.username;
        if (!password && meta && meta.password) password = meta.password;
      } catch (e) { }
    }
    // If still missing, return error
    if (!username || !password) {
      return res.status(404).json({ error: 'User not found..' });
    }
    // Create user record
    let hq = req.body.HQ || (recentLog && recentLog.oldHQ) || '';
    let region = req.body.REGION || (recentLog && recentLog.oldRegion) || '';
    let zone = req.body.ZONE || (recentLog && recentLog.oldZone) || '';
    let managerId = req.body.flmId || req.body.slmId || req.body.tlmId || req.body.adminId || (recentLog && recentLog.oldManagerId) || null;

    let newUserData = {
      [r.key]: userId,
      [nameField]: username,
      PASSWORD: password,
      HQ: hq,
      REGION: region,
      ZONE: zone,
      ROLE: req.body.ROLE || role.toUpperCase(),
      EMAIL: req.body.EMAIL || '',
      BUSINESSUNIT: req.body.BUSINESSUNIT || '',
    };
    if (role.toLowerCase() === 'mr') newUserData.flmId = managerId;
    else if (role.toLowerCase() === 'flm') newUserData.slmId = managerId;
    else if (role.toLowerCase() === 'slm') newUserData.tlmId = managerId;
    else if (role.toLowerCase() === 'tlm') newUserData.adminId = managerId;
    user = await r.model.create(newUserData);
    // Optionally create join table association if needed
    if (r.join && managerId) {
      await r.join.create(managerId, userId, null);
    }
  }

  const { v4: uuidv4 } = require('uuid');
  const rolePart = role.toLowerCase();
  const vacantId = `vacant_${rolePart}_${uuidv4().slice(0, 5)}`; 

  if (req.body.reassignToUser) {
    const reassignId = req.body.reassignToUser;
    try {
      await sequelize.transaction(async (t) => {
        // 1. Fetch full user record from DB to ensure all fields are present
        const dbUser = await r.model.findOne({ where: { [r.key]: userId }, raw: true, transaction: t });
        // --- Populate oldUsername, oldPassword, metadata for logs ---
        let oldUsername, oldPassword;
        switch (role.toLowerCase()) {
          case 'tlm': oldUsername = dbUser.TLMName; oldPassword = dbUser.Password; break;
          case 'slm': oldUsername = dbUser.SLMName; oldPassword = dbUser.Password; break;
          case 'flm': oldUsername = dbUser.BDMName; oldPassword = dbUser.Password; break;
          case 'mr': oldUsername = dbUser.USERNAME; oldPassword = dbUser.PASSWORD; break;
          default: oldUsername = null; oldPassword = null;
        }
        const creds = await getUserCredentialsForLog(r.model, userId, role, t);
        const metadata = creds.metadata;
        await UserReplacementLog.create({
          createdBy: adminId,
          userId: userId,
          action: 'resigned',
          reassignedToUserId: reassignId,
          oldId: userId,
          newId: reassignId,
          oldRole: role.toUpperCase(),
          newRole: null,
          oldHQ: user.HQ || user.Hq || null,
          newHQ: null,
          oldRegion: user.REGION || user.Region || null,
          newRegion: null,
          oldZone: user.ZONE || user.Zone || null,
          newZone: null,
          oldManagerId: user.flmId || user.slmId || user.tlmId || user.adminId || null,
          newManagerId: null,
          oldUsername: creds.oldUsername,
          oldPassword: creds.oldPassword,
          metadata: metadata
        }, { transaction: t });

        // 2. If reassignId exists in main table, vacate it and log
        const reassignUser = await r.model.findOne({ where: { [r.key]: reassignId }, transaction: t });
        let reassignVacantId = null;
        let reassignOldValues = null;
        if (reassignUser) {
          reassignOldValues = { ...reassignUser.get() };
          reassignVacantId = `vacant_${rolePart}_${uuidv4().slice(0, 5)}`;
          // Vacate main table
          // const fieldsToNull = {
          //   mr: ['USERNAME'],
          //   flm: ['BDMName'],
          //   slm: ['SLMName'],
          //   tlm: ['TLMName'],
          // }[role.toLowerCase()] || [];
          const nameFieldToNull = {
            mr: 'USERNAME',
            flm: 'BDMName',
            slm: 'SLMName',
            tlm: 'TLMName',
          }[role.toLowerCase()];


          // fieldsToNull.forEach(f => vacateUpdateObj[f] = null);

          // const vacateUpdateObj = { [r.key]: reassignVacantId };
          // if (nameFieldToNull) vacateUpdateObj[nameFieldToNull] = null;
          // const vacateUpdateObj = { 
          //   [r.key]: reassignVacantId,
          //   [nameFieldToNull]: null  
          // };
          // console.log('Vacating record with:', vacateUpdateObj);


          // const updateResult = await r.model.update(vacateUpdateObj, { where: { [r.key]: reassignId }, transaction: t });
          // console.log('Update result:', updateResult);

          // const vacateUpdateObj = { 
          //   [r.key]: reassignVacantId,
          //   [nameFieldToNull]: null,
          //   updatedAt: new Date() // Force update timestamp
          // };

          // console.log('Vacating record with:', vacateUpdateObj);



          await sequelize.query(
            `UPDATE slms SET SLMEmpID = ?, SLMName = NULL WHERE SLMEmpID = ?`,
            {
              replacements: [reassignVacantId, reassignId],
              transaction: t
            }
          );

          // Then verify with raw query
          const [results] = await sequelize.query(
            `SELECT SLMEmpID, SLMName FROM slms WHERE SLMEmpID = ?`,
            {
              replacements: [reassignVacantId],
              transaction: t,
              type: sequelize.QueryTypes.SELECT
            }
          );
          console.log('Raw verification:', results);

          if (results && results.SLMName !== null) {
            console.log('EMERGENCY FALLBACK: Direct connection update');
            const pool = await sequelize.connectionManager.getConnection();
            try {
              await pool.query(
                `UPDATE slms SET SLMName = NULL WHERE SLMEmpID = ?`,
                [reassignVacantId]
              );
            } finally {
              sequelize.connectionManager.releaseConnection(pool);
            }
          }


          // Vacate join table(s)
          if (r.join) {
            await r.join.model.update({ [r.join.key]: reassignVacantId }, { where: { [r.join.key]: reassignId }, transaction: t });
          }
          // After vacating, update the reassigned user's HQ, REGION, ZONE to the resigning user's values
          // Update HQ, REGION, ZONE, and the role-specific name field
          // Fetch the name of the reassigned user (the one who will now hold the ID)
          let resigningName = user[nameField] || user.BDMName || user.SLMName || user.TLMName || user.USERNAME;
          const updateObj = {
            HQ: user.HQ || user.Hq || null,
            REGION: user.REGION || user.Region || null,
            ZONE: user.ZONE || user.Zone || null,
            [r.key]: reassignId
          };
          // if (nameField) updateObj[nameField] = resigningName;
          // // Also ensure the ID stays correct (e.g., FLMEmpID = flm005)
          // updateObj[r.key] = reassignId;
          // await r.model.update(updateObj, { where: { [r.key]: reassignId }, transaction: t });
          // DO NOT set updateObj[nameField] here for the vacant record!
          await r.model.update(updateObj, { where: { [r.key]: reassignId }, transaction: t });

          // After reassignment, update the resigned user's name field to the reassigned user's name
          // if (reassignUser) {
          //   const reassignedName = reassignUser[nameField] || reassignUser.BDMName || reassignUser.SLMName || reassignUser.TLMName || reassignUser.USERNAME;
          //   const updateVacatedObj = {};
          //   updateVacatedObj[nameField] = reassignedName;
          //   await r.model.update(updateVacatedObj, { where: { [r.key]: reassignVacantId }, transaction: t });
          // }
          // Log reassigned_user
          const reassignedCreds = await getUserCredentialsForLog(r.model, reassignId, role, t);
          await UserReplacementLog.create({
            createdBy: adminId,
            userId: reassignId,
            action: 'reassigned_user',
            reassignedToUserId: null,
            oldId: reassignId,
            newId: reassignVacantId,
            oldRole: role.toUpperCase(),
            newRole: null,
            oldHQ: reassignOldValues.HQ || reassignOldValues.Hq || null,
            newHQ: user.HQ || user.Hq || null,
            oldRegion: reassignOldValues.REGION || reassignOldValues.Region || null,
            newRegion: user.REGION || user.Region || null,
            oldZone: reassignOldValues.ZONE || reassignOldValues.Zone || null,
            newZone: user.ZONE || user.Zone || null,
            oldManagerId: reassignOldValues.flmId || reassignOldValues.slmId || reassignOldValues.tlmId || reassignOldValues.adminId || null,
            newManagerId: user.flmId || user.slmId || user.tlmId || user.adminId || null,
            oldUsername: reassignedCreds.oldUsername,
            oldPassword: reassignedCreds.oldPassword,
            metadata: reassignedCreds.metadata
          }, { transaction: t });
        }

        // 3. Fetch original fields of reassigned user, then update only allowed fields after ID update
        const reassignedOriginal = await r.model.findOne({ where: { [r.key]: reassignVacantId }, transaction: t });


        // Update resigning user's record to take the reassigned user's ID and name field from the reassigned user
        const reassignedName = reassignUser[nameField] || reassignUser.BDMName || reassignUser.SLMName || reassignUser.TLMName || reassignUser.USERNAME;
        await r.model.update({ [r.key]: reassignId, [nameField]: reassignedName }, { where: { [r.key]: userId }, transaction: t });

        // Restore original fields for the reassigned user, and update only HQ/REGION/ZONE
        if (reassignedOriginal) {
          await r.model.update({
            USERNAME: reassignedOriginal.USERNAME,
            PASSWORD: reassignedOriginal.PASSWORD,
            EMAIL: reassignedOriginal.EMAIL,
            HQ: user.HQ || user.Hq || null,
            REGION: user.REGION || user.Region || null,
            ZONE: user.ZONE || user.Zone || null
          }, { where: { [r.key]: reassignId }, transaction: t });
        }

        if (r.join) {
          await r.join.model.update({ [r.join.key]: reassignId }, { where: { [r.join.key]: userId }, transaction: t });
        }
        // 4. Mark tasks as completed
        // let pendingTask = await Task.findOne({ where: { userId: userId, taskStatus: ['pending', 'in progress'] }, transaction: t });
        // if (pendingTask) {
        //   console.log("checking in pendingTask",pendingTask)
        //   pendingTask.status = 'completed';
        //   await pendingTask.save({ transaction: t });
        // }

        // 4. Mark all pending/in-progress tasks as completed
        const pendingTasks = await Task.findAll({
          where: {
            userId: userId,
            taskStatus: ['pending', 'in progress']
          },
          transaction: t
        });

        console.log(`Found ${pendingTasks.length} tasks to complete for user ${userId}`);
        if (pendingTasks.length > 0) {
          await Promise.all(pendingTasks.map(task => {
            console.log(`Completing task ${task.id} (status: ${task.taskStatus}) for user ${userId}`);
            task.taskStatus = 'completed';
            task.result='Resigned';
            return task.save({ transaction: t });
          }));
        }
      });
      return res.status(200).json({ message: `${role.toUpperCase()} resigned and reassigned to ${reassignId}`, log: 'Resignation and reassignment complete.' });
    } catch (e) {
      console.error('Resignation with reassignment failed:', e);
      return res.status(500).json({ error: 'Resignation with reassignment failed', details: e.message });
    }
  } else {
    try {
      let log = null;
      await sequelize.transaction(async (t) => {
        // Only set the username field to null (role-specific)
        const vacancyUsernameFields = {
          mr: 'USERNAME',
          flm: 'BDMName',
          slm: 'SLMName',
          tlm: 'TLMName'
        };
        const usernameField = vacancyUsernameFields[role.toLowerCase()];
        const vacancyUpdateObj = { [r.key]: vacantId };
        if (usernameField) vacancyUpdateObj[usernameField] = null;
        // Fetch credentials BEFORE updating user to vacant
        const creds = await getUserCredentialsForLog(r.model, userId, role, t);
        await r.model.update(vacancyUpdateObj, { where: { [r.key]: userId }, transaction: t });
      
        log = await UserReplacementLog.create({
          createdBy: adminId,
          userId: userId,
          replacesUserId: null,
          action: 'resigned',
          oldId: userId,
          newId: vacantId,
          oldRole: role.toUpperCase(),
          newRole: null,
          oldHQ: user.HQ || user.Hq || null,
          newHQ: null,
          oldRegion: user.REGION || user.Region || null,
          newRegion: null,
          oldZone: user.ZONE || user.Zone || null,
          newZone: null,
          oldManagerId: user.flmId || user.slmId || user.tlmId || user.adminId || null,
          newManagerId: null,
          moveSubtree: false,
          reassignedToUserId: null,
          oldUsername: creds.oldUsername,
          oldPassword: creds.oldPassword,
          metadata: creds.metadata
        }, { transaction: t });

        const pendingTasks = await Task.findAll({ where: { userId: userId, taskStatus: ['pending', 'in progress'] }, transaction: t });
        for (const task of pendingTasks) {
          task.taskStatus = 'completed';
          task.result='Resigned';
          await task.save({ transaction: t });
        }
        // Automated: If this resignation is replacing another user, and that user exists and is not vacant, and no pending/in-progress task exists, create a task for them
        if (req.body.replacesUserId) {
          // Check if replaced user exists and is not vacant
          let replacedUser = null;
          for (const roleKey of Object.keys(resignationMap)) {
            const map = resignationMap[roleKey];
            replacedUser = await map.model.findOne({ where: { [map.key]: req.body.replacesUserId }, transaction: t });
            if (replacedUser && !(`${replacedUser[map.key]}`.startsWith('vacant_'))) break;
            replacedUser = null;
          }
          if (replacedUser) {
            const existingTask = await Task.findOne({ where: { userId: req.body.replacesUserId, taskStatus: ['pending', 'in progress'] }, transaction: t });
            if (!existingTask) {
              await Task.create({
                createdBy: adminId,
                userId: req.body.replacesUserId,
                taskStatus: 'pending',
                event: 'update_user',
                note: 'Automated: replaced user must be handled for promotion, resignation, or lateral shift.'
              }, { transaction: t });
            }
          }
        }
      });
      console.log(`${role.toUpperCase()} resigned and vacated`, { vacatedId: vacantId });
      return res.status(200).json({ message: `${role.toUpperCase()} resigned and vacated`, vacatedId: vacantId, log: log || null, task: task || null });
    } catch (e) {
      console.error('Resignation failed:', e);
      return res.status(500).json({ error: 'Resignation failed', details: e.message });
    }
  }
};