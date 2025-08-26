
//mixed(working)
// const updateUser = async (req, res) => {
//   // Ensure these are always declared and initialized for use in any branch
//   let oldHQ = null, oldRegion = null, oldZone = null, oldManagerId = null; // Only declared once at the top
//   try {
//     const { userId, role, promoteTo } = req.body;
//     const adminId = req.user?.id;

//     // --- Resignation Logic ---
//     if (req.body.action && req.body.action.toLowerCase() === 'resignation') {
//       if (!userId || !role) {
//         return res.status(400).json({ error: 'userId and role are required for resignation' });
//       }
//       // Map role to model and join table info
//       const resignationMap = {
//         mr: {
//           model: Mr,
//           key: 'MRID',
//           join: { model: FlmMr, key: 'MRID' }
//         },
//         flm: {
//           model: Flm,
//           key: 'FLMEmpID',
//           join: { model: SlmFlm, key: 'flmId' }
//         },
//         slm: {
//           model: Slm,
//           key: 'SLMEmpID',
//           join: { model: TlmSlm, key: 'slmId' }
//         },
//         tlm: {
//           model: Tlm,
//           key: 'TLMEmpID',
//           join: { model: AdminTlm, key: 'tlmId' }
//         },
//         admin: {
//           model: Admin,
//           key: 'AdminId',
//           join: null
//         }
//       };
//       const r = resignationMap[role.toLowerCase()];
//       const nameFields = {
//         mr: 'USERNAME',
//         flm: 'BDMName',
//         slm: 'SLMName',
//         tlm: 'TLMName'
//       };
//       const nameField = nameFields[role.toLowerCase()];
//       let task = null;

//       if (!r) return res.status(400).json({ error: 'Invalid role for resignation' });
//       // const user = await r.model.findOne({ where: { [r.key]: userId } });
//       // if (!user) return res.status(404).json({ error: 'User not found..' });
//       let user = await r.model.findOne({ where: { [r.key]: userId } });
//       if (!user) {
//         // Try to restore from logs/tasks
//         let username = req.body[nameField] || '';
//         let password = req.body.PASSWORD || '';
//         const recentLog = await UserReplacementLog.findOne({ where: { userId }, order: [['createdAt', 'DESC']] });
//         if ((!username || !password) && recentLog) {
//           if (recentLog.metadata) {
//             try {
//               const meta = typeof recentLog.metadata === 'string' ? JSON.parse(recentLog.metadata) : recentLog.metadata;
//               if (!username && meta && meta.username) username = meta.username;
//               if (!password && meta && meta.password) password = meta.password;
//             } catch (e) { }
//           }
//           if (!username && recentLog.oldUsername) username = recentLog.oldUsername;
//           if (!password && recentLog.oldPassword) password = recentLog.oldPassword;
//         }
//         const recentTask = await Task.findOne({ where: { userId, taskStatus: ['pending', 'in progress'] }, order: [['createdAt', 'DESC']] });
//         if ((!username || !password) && recentTask && recentTask.note) {
//           try {
//             const meta = typeof recentTask.note === 'string' ? JSON.parse(recentTask.note) : recentTask.note;
//             if (!username && meta && meta.username) username = meta.username;
//             if (!password && meta && meta.password) password = meta.password;
//           } catch (e) { }
//         }
//         // If still missing, return error
//         if (!username || !password) {
//           return res.status(404).json({ error: 'User not found..' });
//         }
//         // Create user record
//         let hq = req.body.HQ || (recentLog && recentLog.oldHQ) || '';
//         let region = req.body.REGION || (recentLog && recentLog.oldRegion) || '';
//         let zone = req.body.ZONE || (recentLog && recentLog.oldZone) || '';
//         let managerId = req.body.flmId || req.body.slmId || req.body.tlmId || req.body.adminId || (recentLog && recentLog.oldManagerId) || null;

//         let newUserData = {
//           [r.key]: userId,
//           [nameField]: username,
//           PASSWORD: password,
//           HQ: hq,
//           REGION: region,
//           ZONE: zone,
//           ROLE: req.body.ROLE || role.toUpperCase(),
//           EMAIL: req.body.EMAIL || '',
//           BUSINESSUNIT: req.body.BUSINESSUNIT || '',
//         };
//         if (role.toLowerCase() === 'mr') newUserData.flmId = managerId;
//         else if (role.toLowerCase() === 'flm') newUserData.slmId = managerId;
//         else if (role.toLowerCase() === 'slm') newUserData.tlmId = managerId;
//         else if (role.toLowerCase() === 'tlm') newUserData.adminId = managerId;
//         user = await r.model.create(newUserData);
//         // Optionally create join table association if needed
//         if (r.join && managerId) {
//           await r.join.create(managerId, userId, null);
//         }
//       }
//       // Generate a unique vacantId for vacancy (no collision risk)
//       const { v4: uuidv4 } = require('uuid');
//       const rolePart = role.toLowerCase();
//       const vacantId = `vacant_${rolePart}_${uuidv4().slice(0, 5)}`; // always unique, short format

//       // const sequelize = require('../models').sequelize;
//       // const UserReplacementLog = require('../models').UserReplacementLog;
//       // const Task = require('../models').Task;
//       if (req.body.reassignToUser) {
//         const reassignId = req.body.reassignToUser;
//         try {
//           await sequelize.transaction(async (t) => {
//             // 1. Fetch full user record from DB to ensure all fields are present
//             const dbUser = await r.model.findOne({ where: { [r.key]: userId }, raw: true, transaction: t });
//             // --- Populate oldUsername, oldPassword, metadata for logs ---
//             let oldUsername, oldPassword;
//             switch (role.toLowerCase()) {
//               case 'tlm': oldUsername = dbUser.TLMName; oldPassword = dbUser.Password; break;
//               case 'slm': oldUsername = dbUser.SLMName; oldPassword = dbUser.Password; break;
//               case 'flm': oldUsername = dbUser.BDMName; oldPassword = dbUser.Password; break;
//               case 'mr': oldUsername = dbUser.USERNAME; oldPassword = dbUser.PASSWORD; break;
//               default: oldUsername = null; oldPassword = null;
//             }
//             const creds = await getUserCredentialsForLog(r.model, userId, role, t);
//             const metadata = creds.metadata;
//             await UserReplacementLog.create({
//               createdBy: adminId,
//               userId: userId,
//               action: 'resigned',
//               reassignedToUserId: reassignId,
//               oldId: userId,
//               newId: reassignId,
//               oldRole: role.toUpperCase(),
//               newRole: null,
//               oldHQ: user.HQ || user.Hq || null,
//               newHQ: null,
//               oldRegion: user.REGION || user.Region || null,
//               newRegion: null,
//               oldZone: user.ZONE || user.Zone || null,
//               newZone: null,
//               oldManagerId: user.flmId || user.slmId || user.tlmId || user.adminId || null,
//               newManagerId: null,
//               oldUsername: creds.oldUsername,
//               oldPassword: creds.oldPassword,
//               metadata: metadata
//             }, { transaction: t });

//             // 2. If reassignId exists in main table, vacate it and log
//             const reassignUser = await r.model.findOne({ where: { [r.key]: reassignId }, transaction: t });
//             let reassignVacantId = null;
//             let reassignOldValues = null;
//             if (reassignUser) {
//               reassignOldValues = { ...reassignUser.get() };
//               reassignVacantId = `vacant_${rolePart}_${uuidv4().slice(0, 5)}`;
//               // Vacate main table
//               const fieldsToNull = {
//                 // mr: ['USERNAME', 'PASSWORD', 'EMAIL', 'HQ', 'REGION', 'ZONE'],
//                 // flm: ['BDMName', 'Password', 'HQ', 'REGION', 'ZONE', 'doc', 'status'],
//                 // slm: ['SLMName', 'Password', 'HQ', 'REGION', 'ZONE', 'doc', 'status'],
//                 // tlm: ['TLMName', 'Password', 'HQ', 'ZONE', 'status'],
//                 mr: ['USERNAME'],
//                 flm: ['BDMName'],
//                 slm: ['SLMName'],
//                 tlm: ['TLMName'],
//               }[role.toLowerCase()] || [];
//               const vacateUpdateObj = { [r.key]: reassignVacantId };
//               fieldsToNull.forEach(f => vacateUpdateObj[f] = null);
//               await r.model.update(vacateUpdateObj, { where: { [r.key]: reassignId }, transaction: t });
//               // Vacate join table(s)
//               if (r.join) {
//                 await r.join.model.update({ [r.join.key]: reassignVacantId }, { where: { [r.join.key]: reassignId }, transaction: t });
//               }
//               // After vacating, update the reassigned user's HQ, REGION, ZONE to the resigning user's values
//               // Update HQ, REGION, ZONE, and the role-specific name field
//               // Fetch the name of the reassigned user (the one who will now hold the ID)
//               let resigningName = user[nameField] || user.BDMName || user.SLMName || user.TLMName || user.USERNAME;
//               const updateObj = {
//                 HQ: user.HQ || user.Hq || null,
//                 REGION: user.REGION || user.Region || null,
//                 ZONE: user.ZONE || user.Zone || null
//               };
//               if (nameField) updateObj[nameField] = resigningName;
//               // Also ensure the ID stays correct (e.g., FLMEmpID = flm005)
//               updateObj[r.key] = reassignId;
//               await r.model.update(updateObj, { where: { [r.key]: reassignId }, transaction: t });
//               // After reassignment, update the resigned user's name field to the reassigned user's name
//               if (reassignUser) {
//                 const reassignedName = reassignUser[nameField] || reassignUser.BDMName || reassignUser.SLMName || reassignUser.TLMName || reassignUser.USERNAME;
//                 const updateVacatedObj = {};
//                 updateVacatedObj[nameField] = reassignedName;
//                 await r.model.update(updateVacatedObj, { where: { [r.key]: reassignVacantId }, transaction: t });
//               }
//               // Log reassigned_user
//               const reassignedCreds = await getUserCredentialsForLog(r.model, reassignId, role, t);
//               await UserReplacementLog.create({
//                 createdBy: adminId,
//                 userId: reassignId,
//                 action: 'reassigned_user',
//                 reassignedToUserId: null,
//                 oldId: reassignId,
//                 newId: reassignVacantId,
//                 oldRole: role.toUpperCase(),
//                 newRole: null,
//                 // newHQ: req.body.newHQ || reassignOldValues.HQ || reassignOldValues.Hq || null,
//                 //newHQ: null,
//                 // newRegion: req.body.newRegion || reassignOldValues.REGION || reassignOldValues.Region || null,
//                 //newRegion: null,
//                 // newZone: req.body.newZone || reassignOldValues.ZONE || reassignOldValues.Zone || null,
//                 // newZone: null,
//                 // newManagerId: reassignOldValues.flmId || reassignOldValues.slmId || reassignOldValues.tlmId || reassignOldValues.adminId || null
//                 oldHQ: reassignOldValues.HQ || reassignOldValues.Hq || null,
//                 newHQ: user.HQ || user.Hq || null,
//                 oldRegion: reassignOldValues.REGION || reassignOldValues.Region || null,
//                 newRegion: user.REGION || user.Region || null,
//                 oldZone: reassignOldValues.ZONE || reassignOldValues.Zone || null,
//                 newZone: user.ZONE || user.Zone || null,
//                 oldManagerId: reassignOldValues.flmId || reassignOldValues.slmId || reassignOldValues.tlmId || reassignOldValues.adminId || null,
//                 newManagerId: user.flmId || user.slmId || user.tlmId || user.adminId || null,
//                 oldUsername: reassignedCreds.oldUsername,
//                 oldPassword: reassignedCreds.oldPassword,
//                 metadata: reassignedCreds.metadata
//               }, { transaction: t });
//             }

//             // // 3. Replace all references to old user with reassignId in main and join tables
//             // await r.model.update({ [r.key]: reassignId }, { where: { [r.key]: userId }, transaction: t });
//             // if (r.join) {
//             //   await r.join.model.update({ [r.join.key]: reassignId }, { where: { [r.join.key]: userId }, transaction: t });
//             // }

//             // 3. Fetch original fields of reassigned user, then update only allowed fields after ID update
//             const reassignedOriginal = await r.model.findOne({ where: { [r.key]: reassignVacantId }, transaction: t });

//             // Update resigning user's record to take the reassigned user's ID and name field from the reassigned user
//             const reassignedName = reassignUser[nameField] || reassignUser.BDMName || reassignUser.SLMName || reassignUser.TLMName || reassignUser.USERNAME;
//             await r.model.update({ [r.key]: reassignId, [nameField]: reassignedName }, { where: { [r.key]: userId }, transaction: t });

//             // Restore original fields for the reassigned user, and update only HQ/REGION/ZONE
//             if (reassignedOriginal) {
//               await r.model.update({
//                 USERNAME: reassignedOriginal.USERNAME,
//                 PASSWORD: reassignedOriginal.PASSWORD,
//                 EMAIL: reassignedOriginal.EMAIL,
//                 // ...add any other fields you want to preserve
//                 HQ: user.HQ || user.Hq || null,
//                 REGION: user.REGION || user.Region || null,
//                 ZONE: user.ZONE || user.Zone || null
//               }, { where: { [r.key]: reassignId }, transaction: t });
//             }

//             if (r.join) {
//               await r.join.model.update({ [r.join.key]: reassignId }, { where: { [r.join.key]: userId }, transaction: t });
//             }
//             // 4. Mark tasks as completed
//             let pendingTask = await Task.findOne({ where: { userId: userId, taskStatus: ['pending', 'in progress'] }, transaction: t });
//             if (pendingTask) {
//               pendingTask.status = 'completed';
//               await pendingTask.save({ transaction: t });
//             }
//           });
//           return res.status(200).json({ message: `${role.toUpperCase()} resigned and reassigned to ${reassignId}`, log: 'Resignation and reassignment complete.' });
//         } catch (e) {
//           console.error('Resignation with reassignment failed:', e);
//           return res.status(500).json({ error: 'Resignation with reassignment failed', details: e.message });
//         }
//       } else {
//         try {
//           let log = null;
//           await sequelize.transaction(async (t) => {
//             // 1. Update only main table userId to vacant
//             // await r.model.update({ [r.key]: vacantId }, { where: { [r.key]: userId }, transaction: t });
//             // Only set the username field to null (role-specific)
//             const vacancyUsernameFields = {
//               mr: 'USERNAME',
//               flm: 'BDMName',
//               slm: 'SLMName',
//               tlm: 'TLMName'
//             };
//             const usernameField = vacancyUsernameFields[role.toLowerCase()];
//             const vacancyUpdateObj = { [r.key]: vacantId };
//             if (usernameField) vacancyUpdateObj[usernameField] = null;
//             // Fetch credentials BEFORE updating user to vacant
//             const creds = await getUserCredentialsForLog(r.model, userId, role, t);
//             await r.model.update(vacancyUpdateObj, { where: { [r.key]: userId }, transaction: t });
//             // 2. Create log
//             log = await UserReplacementLog.create({
//               createdBy: adminId,
//               userId: userId,
//               replacesUserId: null,
//               action: 'resigned',
//               oldId: userId,
//               newId: vacantId,
//               oldRole: role.toUpperCase(),
//               newRole: null,
//               oldHQ: user.HQ || user.Hq || null,
//               newHQ: null,
//               oldRegion: user.REGION || user.Region || null,
//               newRegion: null,
//               oldZone: user.ZONE || user.Zone || null,
//               newZone: null,
//               oldManagerId: user.flmId || user.slmId || user.tlmId || user.adminId || null,
//               newManagerId: null,
//               moveSubtree: false,
//               reassignedToUserId: null,
//               oldUsername: creds.oldUsername,
//               oldPassword: creds.oldPassword,
//               metadata: creds.metadata
//             }, { transaction: t });
//             // 3. Mark all pending/in-progress tasks as completed
//             const pendingTasks = await Task.findAll({ where: { userId: userId, taskStatus: ['pending', 'in progress'] }, transaction: t });
//             for (const task of pendingTasks) {
//               task.taskStatus = 'completed';
//               await task.save({ transaction: t });
//             }
//             // Automated: If this resignation is replacing another user, and that user exists and is not vacant, and no pending/in-progress task exists, create a task for them
//             if (req.body.replacesUserId) {
//               // Check if replaced user exists and is not vacant
//               let replacedUser = null;
//               for (const roleKey of Object.keys(resignationMap)) {
//                 const map = resignationMap[roleKey];
//                 replacedUser = await map.model.findOne({ where: { [map.key]: req.body.replacesUserId }, transaction: t });
//                 if (replacedUser && !(`${replacedUser[map.key]}`.startsWith('vacant_'))) break;
//                 replacedUser = null;
//               }
//               if (replacedUser) {
//                 const existingTask = await Task.findOne({ where: { userId: req.body.replacesUserId, taskStatus: ['pending', 'in progress'] }, transaction: t });
//                 if (!existingTask) {
//                   await Task.create({
//                     createdBy: adminId,
//                     userId: req.body.replacesUserId,
//                     taskStatus: 'pending',
//                     event: 'update_user',
//                     note: 'Automated: replaced user must be handled for promotion, resignation, or lateral shift.'
//                   }, { transaction: t });
//                 }
//               }
//             }
//           });
//           console.log(`${role.toUpperCase()} resigned and vacated`, { vacatedId: vacantId });
//           return res.status(200).json({ message: `${role.toUpperCase()} resigned and vacated`, vacatedId: vacantId, log: log || null, task: task || null });
//         } catch (e) {
//           console.error('Resignation failed:', e);
//           return res.status(500).json({ error: 'Resignation failed', details: e.message });
//         }
//       }
//     }

//     // --- Hierarchical Lateral Shift Logic ---
//     if (
//       req.body.action && req.body.action.toLowerCase() === 'lateralshift' &&
//       ['mr', 'flm', 'slm', 'tlm'].includes(role.toLowerCase())
//     ) {
//       if (!userId || !role) {
//         return res.status(400).json({ error: 'userId and role are required for lateral shift' });
//       }

//       const { newZone, newRegion, newHQ, newManagerId, replacesUserId, handleInFuture } = req.body;
//       if (!newZone || !newRegion || !newHQ) {
//         return res.status(400).json({ error: 'newZone, newRegion, and newHQ are required for lateral shift' });
//       }

//       let pendingTask = null;
//       try {
//         pendingTask = await Task.findOne({ where: { userId: userId, taskStatus: ['pending', 'in progress'] } });
//       } catch (e) { }

//       if (req.body.moveSubordinates === false && replacesUserId) {
//         // Lateral shift with replacement
//         let log = null, task = null;

//         const roleMap = {
//           mr: { model: Mr, key: 'MRID', nameField: 'USERNAME', join: { model: FlmMr, key: 'MRID', parentKey: 'flmId' } },
//           flm: { model: Flm, key: 'FLMEmpID', nameField: 'BDMName', join: { model: SlmFlm, key: 'flmId', parentKey: 'slmId' } },
//           slm: { model: Slm, key: 'SLMEmpID', nameField: 'SLMName', join: { model: TlmSlm, key: 'slmId', parentKey: 'tlmId' } },
//           tlm: { model: Tlm, key: 'TLMEmpID', nameField: 'TLMName', join: { model: AdminTlm, key: 'tlmId', parentKey: 'adminId' } }
//         };
//         const roleKey = role.toLowerCase();
//         const r = roleMap[roleKey];
//         if (!r) return res.status(400).json({ error: 'Unsupported role for lateral shift' });
//         await sequelize.transaction(async (t) => {
//           // 1. Vacate shifting user (userId)
//           const shiftingUser = await r.model.findOne({ where: { [r.key]: userId }, transaction: t });
//           const vacantId = `vacant_${roleKey}_${uuidv4().slice(0, 5)}`;
//           const vacateUpdate = { [r.key]: vacantId };
//           vacateUpdate[r.nameField] = null;
//           await r.model.update(vacateUpdate, { where: { [r.key]: userId }, transaction: t });
//           if (r.join) {
//             await r.join.model.update({ [r.join.key]: vacantId }, { where: { [r.join.key]: userId }, transaction: t });
//           }
//           // Log vacate
//           const shiftCreds = await getUserCredentialsForLog(r.model, userId, role, t);
//           await UserReplacementLog.create({
//             createdBy: adminId,
//             userId,
//             action: 'vacated_by_lateral_shift',
//             oldId: userId,
//             newId: vacantId,
//             oldRole: role.toUpperCase(),
//             newRole: null,
//             oldHQ: shiftingUser?.HQ || shiftingUser?.Hq || null,
//             newHQ: null,
//             oldRegion: shiftingUser?.REGION || shiftingUser?.Region || null,
//             newRegion: null,
//             oldZone: shiftingUser?.ZONE || shiftingUser?.Zone || null,
//             newZone: null,
//             oldManagerId: shiftingUser?.tlmId || shiftingUser?.slmId || shiftingUser?.flmId || shiftingUser?.adminId || null,
//             newManagerId: null,
//             oldUsername: shiftCreds.oldUsername,
//             oldPassword: shiftCreds.oldPassword,
//             metadata: shiftCreds.metadata
//           }, { transaction: t });

//           // 2. Fetch replaced user's credentials BEFORE any update (for logging)
//           const credFieldsMap = {
//             mr: { username: 'USERNAME', password: 'PASSWORD', email: 'EMAIL' },
//             flm: { username: 'BDMName', password: 'Password', email: 'EMAIL' },
//             slm: { username: 'SLMName', password: 'Password', email: 'EMAIL' },
//             tlm: { username: 'TLMName', password: 'Password', email: 'EMAIL' },
//           };
//           const credFields = credFieldsMap[roleKey] || {};
//           const replacedUserBefore = await r.model.findOne({ where: { [r.key]: replacesUserId }, transaction: t });
//           const replacedCreds = await getUserCredentialsForLog(r.model, replacesUserId, role, t);

//           // 3. Fetch shifting user's credentials (to copy to replaced user)
//           const shiftingUserCreds = {
//             [credFields.username]: shiftingUser?.[credFields.username] || null,
//             [credFields.password]: shiftingUser?.[credFields.password] || null,
//             [credFields.email]: shiftingUser?.[credFields.email] || null
//           };

//           // 4. Update all child references from replaced user to shifting user (to avoid constraint errors)
//           await r.model.update({ [r.key]: userId }, { where: { [r.key]: replacesUserId }, transaction: t });
//           if (r.join) {
//             await r.join.model.update({ [r.join.key]: userId }, { where: { [r.join.key]: replacesUserId }, transaction: t });
//           }

//           // 5. Update replaced user's record to match all identity fields from shifting user, plus new location/manager fields
//           const identityUpdate = {
//             [r.key]: userId,
//             ...shiftingUserCreds,
//             HQ: newHQ,
//             REGION: newRegion,
//             ZONE: newZone,
//             // Update manager field if present
//             ...(roleKey === 'mr' ? { flmId: newManagerId } : {}),
//             ...(roleKey === 'flm' ? { slmId: newManagerId } : {}),
//             ...(roleKey === 'slm' ? { tlmId: newManagerId } : {}),
//             ...(roleKey === 'tlm' ? { adminId: newManagerId } : {}),
//           };
//           await r.model.update(identityUpdate, { where: { [r.key]: userId }, transaction: t });

//           // 6. Log replaced
//           log = await UserReplacementLog.create({
//             createdBy: adminId,
//             userId: replacesUserId,
//             action: 'replaced_by_lateral_shift',
//             oldId: replacesUserId,
//             newId: userId,
//             oldRole: role.toUpperCase(),
//             newRole: role.toUpperCase(),
//             oldHQ: null,
//             newHQ: newHQ,
//             oldRegion: null,
//             newRegion: newRegion,
//             oldZone: null,
//             newZone: newZone,
//             oldManagerId: null,
//             newManagerId: newManagerId,
//             oldUsername: replacedCreds.oldUsername,
//             oldPassword: replacedCreds.oldPassword,
//             metadata: replacedCreds.metadata
//           }, { transaction: t });

//           // 3. Mark tasks for replaced user as completed
//           const tasks = await Task.findAll({ where: { userId: replacesUserId, taskStatus: ['pending', 'in progress'] }, transaction: t });
//           for (const task of tasks) {
//             task.taskStatus = 'completed';
//             await task.save({ transaction: t });
//           }
//           // 4. Create new pending task if handleInFuture and replacesUserId is NOT vacant
//           if (handleInFuture && !(typeof replacesUserId === 'string' && replacesUserId.startsWith('vacant_'))) {
//             task = await Task.create({
//               createdBy: adminId,
//               userId: replacesUserId,
//               taskStatus: 'pending',
//               event: 'update_user',
//               note: 'Automated: replaced user must be handled for promotion, resignation, or lateral shift.'
//             }, { transaction: t });
//           }
//         });
//         return res.status(200).json({ message: 'Lateral shift (replacement) completed.', log, task });
//       }
//       // --- Original moveSubordinates: false logic for non-replacement (no replacesUserId) ---
//       if (req.body.moveSubordinates === false) {
//         const roleMap = {
//           mr: {
//             model: Mr,
//             key: 'MRID',
//             nameField: 'USERNAME',
//             join: {
//               model: FlmMr,
//               key: 'MRID',
//               parentKey: 'flmId',
//               create: (parentId, userId, t) => FlmMr.create({ FLMEmpID: parentId, MRID: userId }, { transaction: t }),
//               destroy: (userId, t) => FlmMr.destroy({ where: { MRID: userId }, transaction: t }),
//             }
//           },
//           flm: {
//             model: Flm,
//             key: 'FLMEmpID',
//             nameField: 'BDMName',
//             join: {
//               model: SlmFlm,
//               key: 'flmId',
//               parentKey: 'slmId',
//               create: (parentId, userId, t) => SlmFlm.create({ slmId: parentId, flmId: userId }, { transaction: t }),
//               destroy: (userId, t) => SlmFlm.destroy({ where: { flmId: userId }, transaction: t }),
//             }
//           },
//           slm: {
//             model: Slm,
//             key: 'SLMEmpID',
//             nameField: 'SLMName',
//             join: {
//               model: TlmSlm,
//               key: 'slmId',
//               parentKey: 'tlmId',
//               create: (parentId, userId, t) => TlmSlm.create({ tlmId: parentId, slmId: userId }, { transaction: t }),
//               destroy: (userId, t) => TlmSlm.destroy({ where: { slmId: userId }, transaction: t }),
//             }
//           },
//           tlm: {
//             model: Tlm,
//             key: 'TLMEmpID',
//             nameField: 'TLMName',
//             join: {
//               model: AdminTlm,
//               key: 'tlmId',
//               parentKey: 'adminId',
//               create: (parentId, userId, t) => AdminTlm.create({ adminId: parentId, tlmId: userId }, { transaction: t }),
//               destroy: (userId, t) => AdminTlm.destroy({ where: { tlmId: userId }, transaction: t }),
//             }
//           }
//         };

//         const roleKey = role.toLowerCase();
//         const r = roleMap[roleKey];
//         if (!r) return res.status(400).json({ error: 'Unsupported role for lateral shift' });

//         let userBefore = await r.model.findOne({ where: { [r.key]: userId } });
//         // If user is missing in main table but referenced in tasks/logs, create a new record before proceeding
//         if (!userBefore) {
//           // Attempt to restore USERNAME and PASSWORD from logs/tasks only.
//           let username = req.body[r.nameField] || '';
//           let password = req.body.PASSWORD || '';
//           // Try to fetch from most recent UserReplacementLog
//           const recentLog = await UserReplacementLog.findOne({ where: { userId }, order: [['createdAt', 'DESC']] });
//           if ((!username || !password) && recentLog) {
//             if (recentLog.metadata) {
//               try {
//                 const meta = typeof recentLog.metadata === 'string' ? JSON.parse(recentLog.metadata) : recentLog.metadata;
//                 if (!username && meta && meta.username) username = meta.username;
//                 if (!password && meta && meta.password) password = meta.password;
//               } catch (e) { }
//             }
//             if (!username && recentLog.oldUsername) username = recentLog.oldUsername;
//             if (!password && recentLog.oldPassword) password = recentLog.oldPassword;
//           }
//           // Try to fetch from the most recent pending/in-progress Task (if such fields exist)
//           const recentTask = await Task.findOne({ where: { userId, taskStatus: ['pending', 'in progress'] }, order: [['createdAt', 'DESC']] });
//           if ((!username || !password) && recentTask && recentTask.note) {
//             try {
//               const meta = typeof recentTask.note === 'string' ? JSON.parse(recentTask.note) : recentTask.note;
//               if (!username && meta && meta.username) username = meta.username;
//               if (!password && meta && meta.password) password = meta.password;
//             } catch (e) { }
//           }
//           // If still missing, throw error
//           if (!username || !password) {
//             throw new Error('Cannot restore user: original username and password not found in logs or tasks.');
//           }
//           let newUserData = {
//             [r.key]: userId,
//             [r.nameField]: username,
//             HQ: newHQ,
//             REGION: newRegion,
//             ZONE: newZone,
//             PASSWORD: password,
//             ROLE: req.body.ROLE || role.toUpperCase(),
//             EMAIL: req.body.EMAIL || '',
//             BUSINESSUNIT: req.body.BUSINESSUNIT || '',
//           };
//           if (roleKey === 'mr') newUserData.flmId = newManagerId;
//           else if (roleKey === 'flm') newUserData.slmId = newManagerId;
//           else if (roleKey === 'slm') newUserData.tlmId = newManagerId;
//           else if (roleKey === 'tlm') newUserData.adminId = newManagerId;
//           userBefore = await r.model.create(newUserData);
//           // Create association in join table as well
//           await r.join.create(newManagerId, userId, null);
//           // Optionally, log this as a 'reinstated' record
//         }
//         // Always mark any pending/in-progress Task for this user as completed after any action
//         let pendingTask = await Task.findOne({ where: { userId: userId, taskStatus: ['pending', 'in progress'] } });
//         if (pendingTask) {
//           pendingTask.status = 'completed';
//           await pendingTask.save();
//         }
//         let oldHQ = userBefore.HQ || userBefore.Hq || null;
//         let oldRegion = userBefore.REGION || userBefore.Region || null;
//         let oldZone = userBefore.ZONE || userBefore.Zone || null;
//         let oldManagerId = userBefore.tlmId || userBefore.slmId || userBefore.flmId || userBefore.adminId || null;

//         let log = null, task = null;

//         await sequelize.transaction(async (t) => {
//           const shiftingVacantId = `vacant_${roleKey}_${uuidv4().slice(0, 5)}`;
//           let vacateUpdate = { [r.key]: shiftingVacantId };
//           vacateUpdate[r.nameField] = null;
//           await r.model.update(vacateUpdate, { where: { [r.key]: userId }, transaction: t });

//           // Helper to get the first non-null value from several field options
//           function getField(obj, fields, fallback = '') {
//             for (const f of fields) {
//               if (obj && obj[f] !== undefined && obj[f] !== null) return obj[f];
//             }
//             return fallback;
//           }

//           // Helper: map credential fields by role (username, password, email)
//           const roleCredentialFields = {
//             mr: { username: 'USERNAME', password: 'PASSWORD', email: 'EMAIL' },
//             flm: { username: 'BDMName', password: 'Password', email: 'EMAIL' },
//             slm: { username: 'SLMName', password: 'Password', email: 'EMAIL' },
//             tlm: { username: 'TLMName', password: 'Password', email: 'EMAIL' },
//           };
//           const credFields = roleCredentialFields[roleKey] || {};

//           let newUserData = {
//             [r.key]: userId,
//             HQ: newHQ,
//             REGION: newRegion,
//             ZONE: newZone,
//             ROLE: req.body.ROLE || getField(userBefore, ['ROLE', 'Role', 'role']),
//             BUSINESSUNIT: req.body.BUSINESSUNIT || getField(userBefore, ['BUSINESSUNIT', 'BusinessUnit', 'businessunit']),
//             // Credentials explicitly preserved:
//             [credFields.username]: req.body[credFields.username] || userBefore[credFields.username] || '',
//             [credFields.password]: req.body[credFields.password] || userBefore[credFields.password] || '',
//             [credFields.email]: req.body[credFields.email] || userBefore[credFields.email] || '',
//             // DOJ: req.body.DOJ || getField(userBefore, ['DOJ', 'Doj', 'doj'])
//           };

//           if (roleKey === 'mr') newUserData.flmId = newManagerId;
//           else if (roleKey === 'flm') newUserData.slmId = newManagerId;
//           else if (roleKey === 'slm') newUserData.tlmId = newManagerId;
//           else if (roleKey === 'tlm') newUserData.adminId = newManagerId;

//           await r.model.create(newUserData, { transaction: t });

//           await r.join.create(newManagerId, userId, t);

//           log = await UserReplacementLog.create({
//             createdBy: adminId,
//             userId,
//             replacesUserId: replacesUserId || null,
//             action: 'lateral_shift',
//             oldId: userId,
//             newId: userId,
//             oldRole: role.toUpperCase(),
//             newRole: role.toUpperCase(),
//             oldHQ,
//             newHQ,
//             oldRegion,
//             newRegion,
//             oldZone,
//             newZone,
//             oldManagerId,
//             newManagerId: newManagerId || null,
//             moveSubtree: false,
//             // Store credentials for audit and possible restoration
//             oldUsername: userBefore[r.nameField] || null,
//             oldPassword: userBefore.PASSWORD || userBefore.Password || null,
//             metadata: JSON.stringify({ username: userBefore[r.nameField], password: userBefore.PASSWORD || userBefore.Password })
//           }, { transaction: t });


//           // if (handleInFuture && req.body.futureUserId) {
//           //   task = await Task.create({
//           //     createdBy: adminId,
//           //     userId: req.body.futureUserId,
//           //     taskStatus: 'pending',
//           //     event: 'update_user'
//           //   }, { transaction: t });
//           // }

//           if (replacesUserId && !replacesUserId.startsWith('vacant_')) {
//             let replacedUser = null;
//             for (const rk of Object.keys(roleMap)) {
//               const map = roleMap[rk];
//               replacedUser = await map.model.findOne({ where: { [map.key]: replacesUserId } });
//               if (replacedUser && !(`${replacedUser[map.key]}`.startsWith('vacant_'))) break;
//               replacedUser = null;
//             }
//             if (replacedUser) {
//               const existingTask = await Task.findOne({
//                 where: { userId: replacesUserId, taskStatus: ['pending', 'in progress'] }
//               });
//               if (!existingTask) {
//                 await Task.create({
//                   createdBy: adminId,
//                   userId: replacesUserId,
//                   taskStatus: 'pending',
//                   event: 'update_user',
//                   note: 'Automated: replaced user must be handled for promotion, resignation, or lateral shift.'
//                 }, { transaction: t });
//               }
//             }
//           }
//         });

//         if (replacesUserId && handleInFuture && !replacesUserId.startsWith('vacant_')) {
//           const existingTask = await Task.findOne({
//             where: { userId: replacesUserId, taskStatus: ['pending', 'in progress'] }
//           });
//           if (!existingTask) {
//             await Task.create({
//               createdBy: adminId,
//               userId: replacesUserId,
//               taskStatus: 'pending',
//               event: 'update_user',
//               note: 'Automated: This user was replaced via lateral shift and must be handled (promotion, resignation, or further shift).'
//             });
//           }
//         }

//         return res.status(200).json({ message: 'Lateral shift (user only) completed.', log, task });
//       }

//       // --- Lateral shift with subordinates ---
//       await sequelize.transaction(async (t) => {
//         await handleLateralShiftWithSubordinates({
//           role: role.toLowerCase(),
//           userId,
//           newZone,
//           newRegion,
//           newHQ,
//           newManagerId,
//           transaction: t
//         });
//       });

//       if (pendingTask) {
//         pendingTask.status = 'completed';
//         await pendingTask.save();
//       }

//       const userBefore = await (role.toLowerCase() === 'flm'
//         ? Flm.findOne({ where: { FLMEmpID: userId } })
//         : role.toLowerCase() === 'slm'
//           ? Slm.findOne({ where: { SLMEmpID: userId } })
//           : role.toLowerCase() === 'tlm'
//             ? Tlm.findOne({ where: { TLMEmpID: userId } })
//             : Mr.findOne({ where: { MRID: userId } }));

//       let oldHQ = null, oldRegion = null, oldZone = null, oldManagerId = null; // Only declared once at the top
//       if (userBefore) {
//         oldHQ = userBefore.HQ || userBefore.Hq || null;
//         oldRegion = userBefore.REGION || userBefore.Region || null;
//         oldZone = userBefore.ZONE || userBefore.Zone || null;
//         oldManagerId = userBefore.tlmId || userBefore.slmId || userBefore.flmId || userBefore.adminId || null;
//       }

//       await UserReplacementLog.create({
//         createdBy: adminId,
//         userId,
//         replacesUserId: null,
//         action: 'lateral_shift',
//         oldId: userId,
//         newId: userId,
//         oldRole: role.toUpperCase(),
//         newRole: role.toUpperCase(),
//         oldHQ,
//         newHQ,
//         oldRegion,
//         newRegion,
//         oldZone,
//         newZone,
//         oldManagerId,
//         newManagerId: newManagerId || null,
//         moveSubtree: true,
//       });

//       return res.status(200).json({ message: 'Lateral shift completed and all subordinates updated.' });
//     }

//     // --- Promotion Logic ---
//     if (req.body.action && req.body.action.toLowerCase() === 'promotion') {
//       const { userId, role, promoteTo, replacesUserId, newHQ, newRegion, newZone } = req.body;
//       const adminIdSession = req.user?.id;
//       const lowerRole = role?.toLowerCase();
//       const promoteToLower = promoteTo?.toLowerCase();

//       const promotionMap = {
//         mr: {
//           nextRole: 'flm',
//           sourceModel: Mr,
//           targetModel: Flm,
//           sourceKey: 'MRID',
//           targetKey: 'FLMEmpID',
//           joinTable: FlmMr,
//           joinSourceKey: 'MRID',
//           joinTargetKey: 'FLMEmpID',
//           managerField: 'slmId',
//           nameField: 'USERNAME',
//           passwordField: 'PASSWORD',
//           subordinateJoinTable: null,
//           managerJoinTable: 'SlmFlm', // New FLM needs SLM association
//           managerJoinFields: {
//             sourceField: 'flmId',  // Field name in SlmFlm for FLM ID
//             targetField: 'slmId'   // Field name in SlmFlm for SLM ID
//           },
//           nameMapping: {                 // Mapping for name and password fields to reatin teh values while promoting a user
//             sourceName: 'USERNAME',    // MR field
//             targetName: 'BDMName',     // FLM field
//             sourcePassword: 'PASSWORD',// MR field
//             targetPassword: 'Password' // FLM field
//           },

//         },
//         flm: {
//           nextRole: 'slm',
//           sourceModel: Flm,
//           targetModel: Slm,
//           sourceKey: 'FLMEmpID',
//           targetKey: 'SLMEmpID',
//           joinTable: SlmFlm,
//           joinSourceKey: 'flmId',
//           joinTargetKey: 'slmId',
//           managerField: 'tlmId',
//           nameField: 'BDMName',
//           passwordField: 'Password',
//           subordinateJoinTable: FlmMr,
//           managerJoinTable: 'TlmSlm', // New SLM needs TLM association
//           managerJoinFields: {
//             sourceField: 'slmId',  // Field name in TlmSlm for SLM ID
//             targetField: 'tlmId'   // Field name in TlmSlm for TLM ID
//           },
//           nameMapping: {
//             sourceName: 'BDMName',
//             targetName: 'SLMName',
//             sourcePassword: 'Password',
//             targetPassword: 'Password',
//           },
//         },
//         slm: {
//           nextRole: 'tlm',
//           sourceModel: Slm,
//           targetModel: Tlm,
//           sourceKey: 'SLMEmpID',
//           targetKey: 'TLMEmpID',
//           joinTable: TlmSlm,
//           joinSourceKey: 'slmId',
//           joinTargetKey: 'tlmId',
//           managerField: 'adminId',
//           nameField: 'SLMName',
//           passwordField: 'Password',
//           subordinateJoinTable: SlmFlm,
//           managerJoinTable: 'AdminTlm', // New TLM needs Admin association
//           managerJoinFields: {
//             sourceField: 'tlmId',  // Field name in AdminTlm for TLM ID
//             targetField: 'adminId' // Field name in AdminTlm for Admin ID
//           },
//           nameMapping: {
//             sourceName: 'SLMName',
//             targetName: 'TLMName',
//             sourcePassword: 'Password',
//             targetPassword: 'Password',
//           },
//         },
//         tlm: {
//           nextRole: 'admin',
//           sourceModel: Tlm,
//           targetModel: Admin,
//           sourceKey: 'TLMEmpID',
//           targetKey: 'AdminId',
//           joinTable: AdminTlm,
//           joinSourceKey: 'tlmId',
//           joinTargetKey: 'adminId',
//           managerField: null,
//           nameField: 'TLMName',
//           passwordField: 'Password',
//           subordinateJoinTable: TlmSlm,
//           managerJoinTable: null, // Admin has no manager
//           nameMapping: {
//             sourceName: 'TLMName',
//             targetName: 'AdminName', // Adjust if your Admin table uses different field names
//             sourcePassword: 'Password',
//             targetPassword: 'Password',
//           },
//         }
//       };

//       if (!promotionMap[lowerRole] || promotionMap[lowerRole].nextRole !== promoteToLower) {
//         return res.status(400).json({ error: 'Unsupported promotion path.' });
//       }

//       const {
//         sourceModel,
//         targetModel,
//         sourceKey,
//         targetKey,
//         joinTable,
//         joinSourceKey,
//         joinTargetKey,
//         managerField,
//         nameField,
//         passwordField,
//         subordinateJoinTable,
//         managerJoinTable,
//         nameMapping
//       } = promotionMap[lowerRole];

//       // Validate required fields
//       const requiredFields = ['promoteTo', 'userId', 'role', 'newHQ', 'newRegion', 'newZone'];
//       if (managerField) requiredFields.push(managerField);
//       for (const field of requiredFields) {
//         if (!req.body[field]) {
//           return res.status(400).json({ error: `${field} is required for promotion.` });
//         }
//       }

//       const sequelize = require('../models').sequelize;
//       const t = await sequelize.transaction();



//       try {
//         // 1. Find the source user with lock
//         const user = await sourceModel.findOne({
//           where: { [sourceKey]: userId },
//           transaction: t,
//           lock: t.LOCK.UPDATE
//         });

//         if (!user) {
//           await t.rollback();
//           return res.status(404).json({ error: `${role.toUpperCase()} not found.` });
//         }

//         // 2. Find all pending tasks for the user
//     const pendingTasks = await Task.findAll({
//       where: {
//         userId: userId,
//         taskStatus: ['pending', 'in progress']
//       },
//       transaction: t
//     }); 

//         const oldValues = { ...user.get() };
//         const vacantId = `vacant_${lowerRole}_${uuidv4().slice(0, 5)}`;

//         // 2. Handle TLM→Admin special case
//         if (lowerRole === 'tlm') {
//           const promoCreds = await getUserCredentialsForLog(sourceModel, userId, role, t);

//           // Create promotion log
//           await UserReplacementLog.create({
//             createdBy: adminIdSession,
//             userId: userId,
//             replacesUserId: null,
//             action: 'promoted_tlm_to_admin',
//             oldId: userId,
//             newId: null,
//             oldRole: role.toUpperCase(),
//             newRole: promoteTo.toUpperCase(),
//             oldHQ: oldValues.HQ,
//             newHQ: newHQ,
//             oldRegion: oldValues.REGION,
//             newRegion: newRegion,
//             oldZone: oldValues.ZONE,
//             newZone: newZone,
//             oldManagerId: user.adminId || null,
//             newManagerId: null,
//             moveSubtree: false,
//             oldUsername: user.TLMName,
//             oldPassword: user.Password,
//             metadata: JSON.stringify({
//               username: user.TLMName,
//               password: user.Password,
//               email: user.EMAIL,
//               hq: oldValues.HQ,
//               region: oldValues.REGION,
//               zone: oldValues.ZONE
//             })
//           }, { transaction: t });

//           // Mark TLM as vacant
//           await sourceModel.update({
//             [sourceKey]: vacantId,
//             [nameField]: null,
//             // [passwordField]: null 
//           }, {
//             where: { [sourceKey]: userId },
//             transaction: t
//           });

//           if (joinTable) {
//             await joinTable.update({
//               [joinSourceKey]: vacantId
//             }, {
//               where: { [joinSourceKey]: userId },
//               transaction: t
//             });
//           }

//           await t.commit();
//           return res.status(201).json({ message: `TLM promoted to ADMIN, current place marked vacant.` });
//         }

//         // 3. For regular promotions (MR→FLM, FLM→SLM, SLM→TLM)
//         let newUser;
//         let promotionLog, vacancyLog;

//         // Get all credentials before making any changes
//         const sourceCreds = {
//           username: user[nameField],
//           password: user[passwordField],
//           email: user.EMAIL || null,
//           hq: oldValues.HQ,
//           region: oldValues.REGION,
//           zone: oldValues.ZONE
//         };

//         const {
//           nameMapping: {
//             sourceName,
//             targetName,
//             sourcePassword,
//             targetPassword,
//             sourceEmail,
//             targetEmail
//           }
//         } = promotionMap[lowerRole];



//         if (replacesUserId) {
//           // Promotion with replacement
//           const isVacant = replacesUserId.startsWith('vacant_');

//           // Get the user being replaced (if exists)
//           const replacedUser = await targetModel.findOne({
//             where: { [targetKey]: replacesUserId },
//             transaction: t
//           });

//           // 1. Vacate all MR records and associations for the promoted MR
//           if (lowerRole === 'mr') {
//             const { v4: uuidv4 } = require('uuid');
//             const vacantMrId = `vacant_mr_${uuidv4().slice(0, 5)}`;
//              // Vacate in flmmr association
//             //  await FlmMr.update({ MRID: vacantMrId }, { where: { MRID: userId }, transaction: t });
//             // Vacate in mrs
//             await Mr.update({ MRID: vacantMrId, USERNAME: null, PASSWORD: null }, { where: { MRID: userId }, transaction: t });

//           }

//           // 2. Update replaced FLM's FLMEmpID in flms and all slmflm associations to the promoted MR's ID
//           if (lowerRole === 'mr' && promoteToLower === 'flm') {
//             // Update in flms (parent table) first
//             const [affectedRows] = await Flm.update(
//               { FLMEmpID: userId },
//               { where: { FLMEmpID: replacesUserId }, transaction: t }
//             );
//             if (affectedRows === 0) {
//               await t.rollback();
//               return res.status(500).json({
//                 error: 'Promotion failed: No FLM row was updated. Please check if the replaced FLM exists.'
//               });
//             }
//             // Then update in slmflm association table (child table)
//             // await SlmFlm.update({ flmId: userId }, { where: { flmId: replacesUserId }, transaction: t });
//             // Optionally: If the replaced FLM had subordinates, handle their reassignment here (future work)
//             // TODO: Handle the replaced FLM's new status (resignation/lateral shift/etc) in future
//           }

//           // For promotion with replacement:
//           const updateObj = {
//             [targetKey]: replacesUserId,
//             [targetName]: user[sourceName],        // Mapped username
//             [targetPassword]: user[sourcePassword], // Mapped password
//             [targetEmail]: user[sourceEmail] || null, // Mapped email
//             HQ: newHQ,
//             REGION: newRegion,
//             ZONE: newZone
//           };
//           if (managerField) updateObj[managerField] = req.body[managerField];

//           if (replacedUser) {
//             await targetModel.update(updateObj, {
//               where: { [targetKey]: replacesUserId },
//               transaction: t
//             });
//           } else {
//             await targetModel.create(updateObj, { transaction: t });
//           }

//           // Create new manager association (SLMFLM for FLM, etc.)
//           if (managerJoinTable) {
//             const managerJoinModel = sequelize.models[managerJoinTable];
//             const { sourceField, targetField } = promotionMap[lowerRole].managerJoinFields;

//             // Validate required fields
//             if (!req.body[managerField]) {
//               await t.rollback();
//               return res.status(400).json({
//                 error: `${managerField} is required for ${promoteTo} promotion`
//               });
//             }

//             // const sourceId = replacesUserId || newUser[targetKey];
//             const sourceId = userId;
//             if (!sourceId) {
//               await t.rollback();
//               return res.status(400).json({
//                 error: `Could not determine promoted user ID for association`
//               });
//             }

//             await managerJoinModel.create({
//               [targetField]: req.body[managerField], // Manager's ID (SLM for FLM)
//               [sourceField]: sourceId               // Promoted user's ID
//             }, {
//               transaction: t
//             });
//           }

//           // Log the replacement
//           const replacedCreds = replacedUser ? {
//             username: replacedUser[nameField],
//             password: replacedUser[passwordField],
//             email: replacedUser.EMAIL || null
//           } : { username: null, password: null, email: null };

//           await UserReplacementLog.create({
//             createdBy: adminIdSession,
//             userId: replacesUserId,
//             replacesUserId: userId,
//             action: isVacant ? 'replaced_vacant' : 'replaced_by_promotion',
//             oldId: replacesUserId,
//             newId: userId,
//             oldRole: promoteTo.toUpperCase(),
//             newRole: promoteTo.toUpperCase(),
//             oldHQ: replacedUser?.HQ || null,
//             newHQ: newHQ,
//             oldRegion: replacedUser?.REGION || null,
//             newRegion: newRegion,
//             oldZone: replacedUser?.ZONE || null,
//             newZone: newZone,
//             oldManagerId: replacedUser?.[managerField] || null,
//             newManagerId: req.body[managerField] || null,
//             moveSubtree: false,
//             oldUsername: replacedCreds.username,
//             oldPassword: replacedCreds.password,
//             metadata: JSON.stringify({
//               username: replacedCreds.username,
//               password: replacedCreds.password,
//               email: replacedCreds.email,
//               hq: replacedUser?.HQ || null,
//               region: replacedUser?.REGION || null,
//               zone: replacedUser?.ZONE || null
//             })
//           }, { transaction: t });

//           newUser = await targetModel.findOne({
//             where: { [targetKey]: userId },
//             transaction: t
//           });
//           if (!newUser) {
//             await t.rollback();
//             return res.status(500).json({
//               error: 'Promotion failed: Could not find the promoted user after update.'
//             });
//           }

//           // Create task for replaced user if not vacant
//           if (!isVacant) {
//             await Task.create({
//               createdBy: adminIdSession,
//               userId: replacesUserId,
//               taskStatus: 'pending',
//               event: 'update_user',
//               note: 'Automated: replaced user must be handled.'
//             }, { transaction: t });
//           }
//         } else {
//           // Promotion without replacement - create new record
//           const createObj = {
//             [targetKey]: user[sourceKey],
//             [targetName]: user[sourceName],        // Mapped username
//             [targetPassword]: user[sourcePassword], // Mapped password
//             [targetEmail]: user[sourceEmail] || null, // Mapped email
//             HQ: newHQ,
//             REGION: newRegion,
//             ZONE: newZone
//           };
//           if (managerField) createObj[managerField] = req.body[managerField];

//           newUser = await targetModel.create(createObj, { transaction: t });

//           // // Create new manager association (SLMFLM for FLM, etc.)
//           // if (managerJoinTable) {
//           //   const managerJoinModel = sequelize.models[managerJoinTable];
//           //   await managerJoinModel.create({
//           //     [joinTargetKey]: req.body[managerField], // SLM ID for FLM
//           //     [joinSourceKey]: newUser[targetKey] // New FLM ID
//           //   }, { transaction: t });
//           // }

//           // // In the promotion without replacement section:
//           // if (managerJoinTable) {
//           //   const managerJoinModel = sequelize.models[managerJoinTable];
//           //   await managerJoinModel.create({
//           //     [joinTargetKey]: req.body[managerField], // SLM ID (slmId)
//           //     [joinSourceKey]: newUser[targetKey] // FLM ID (flmId)
//           //   }, { 
//           //     transaction: t 
//           //   });
//           // }
//           // Then modify the manager association creation code:
//           if (managerJoinTable) {
//             const managerJoinModel = sequelize.models[managerJoinTable];
//             const { sourceField, targetField } = promotionMap[lowerRole].managerJoinFields;

//             // Validate required fields
//             if (!req.body[managerField]) {
//               await t.rollback();
//               return res.status(400).json({
//                 error: `${managerField} is required for ${promoteTo} promotion`
//               });
//             }

//             const sourceId = replacesUserId || newUser[targetKey];
//             if (!sourceId) {
//               await t.rollback();
//               return res.status(400).json({
//                 error: `Could not determine promoted user ID for association`
//               });
//             }

//             await managerJoinModel.create({
//               [targetField]: req.body[managerField], // Manager's ID (SLM for FLM)
//               [sourceField]: sourceId               // Promoted user's ID
//             }, {
//               transaction: t
//             });
//           }
//         }

//         // 4. Mark source user as vacant - set username and password to null
//         await sourceModel.update({
//           [sourceKey]: vacantId,
//           [nameField]: null,
//           // [passwordField]: null 
//         }, {
//           where: { [sourceKey]: userId },
//           transaction: t
//         });

//         // Update join tables to point to vacant
//         if (joinTable) {
//           await joinTable.update({
//             [joinSourceKey]: vacantId
//           }, {
//             where: { [joinSourceKey]: userId },
//             transaction: t
//           });
//         }

//         // Update subordinate join tables if needed
//         if (subordinateJoinTable) {
//           await subordinateJoinTable.update({
//             [joinSourceKey]: vacantId
//           }, {
//             where: { [joinSourceKey]: userId },
//             transaction: t
//           });
//         }

//         // 5. Create vacancy log for the old position
//         vacancyLog = await UserReplacementLog.create({
//           createdBy: adminIdSession,
//           userId: userId,
//           replacesUserId: null,
//           action: 'position_vacated',
//           oldId: userId,
//           newId: vacantId,
//           oldRole: role.toUpperCase(),
//           newRole: role.toUpperCase(),
//           oldHQ: oldValues.HQ,
//           newHQ: null,
//           oldRegion: oldValues.REGION,
//           newRegion: null,
//           oldZone: oldValues.ZONE,
//           newZone: null,
//           oldManagerId: oldValues[managerField] || null,
//           newManagerId: null,
//           moveSubtree: false,
//           oldUsername: sourceCreds.username,
//           oldPassword: sourceCreds.password,
//           metadata: JSON.stringify(sourceCreds)
//         }, { transaction: t });

//         // 6. Create promotion log
//         promotionLog = await UserReplacementLog.create({
//           createdBy: adminIdSession,
//           userId,
//           replacesUserId: replacesUserId || null,
//           action: replacesUserId
//             ? (replacesUserId.startsWith('vacant_') ? 'promoted_and_replaced_vacant' : 'promoted_and_replaced')
//             : 'promoted',
//           oldId: userId,
//           newId: newUser[targetKey],
//           oldRole: role.toUpperCase(),
//           newRole: promoteTo.toUpperCase(),
//           oldHQ: oldValues.HQ,
//           newHQ: newUser.HQ,
//           oldRegion: oldValues.REGION,
//           newRegion: newUser.REGION,
//           oldZone: oldValues.ZONE,
//           newZone: newUser.ZONE,
//           oldManagerId: oldValues[managerField] || null,
//           newManagerId: req.body[managerField] || null,
//           moveSubtree: false,
//           oldUsername: sourceCreds.username,
//           oldPassword: sourceCreds.password,
//           metadata: JSON.stringify({
//             ...sourceCreds,
//             newManagerId: req.body[managerField] || null
//           })
//         }, { transaction: t });

//         // // 7. Complete any pending tasks for promoted user
//         // const pendingTask = await Task.findOne({
//         //   where: { userId, taskStatus: ['pending', 'in progress'] },
//         //   transaction: t
//         // });
//         // if (pendingTask) {
//         //   pendingTask.taskStatus = 'completed';
//         //   await pendingTask.save({ transaction: t });
//         // }

//     // 7. Update pending tasks
//     if (pendingTasks.length > 0) {
//       await Promise.all(pendingTasks.map(task => {
//         task.taskStatus = 'completed';
//         task.result = 'promoted';
//         return task.save({ transaction: t });
//       }));
//     }



//         await t.commit();
//         return res.status(201).json({
//           message: `${role.toUpperCase()} promoted to ${promoteTo.toUpperCase()}`,
//           promoted: newUser,
//           completedTasks: pendingTasks.length,
//           logs: {
//             promotion: promotionLog,
//             vacancy: vacancyLog
//           }
//         });
//       } catch (err) {
//         await t.rollback();
//         console.error("Promotion transaction failed:", err);
//         return res.status(500).json({ error: 'Promotion failed',
//           details: err.message });
//       }
//     }

//     /**
//      * Promotion Logic (2025-07-11):
//      * 1) If user is promoted to a new role (not replacing anyone):
//      *    - Create new association records for promoted user in new role.
//      *    - Old associations for this user become vacant.
//      *    - Log the promotion.
//      * 2) If user is promoted and replaces another user:
//      *    - Old associations for promoted user become vacant.
//      *    - Replaced user's records/associations updated with promoted user's credentials (username, password, empid retained).
//      *    - Create a task for replaced user (unless vacant).
//      *    - Log promotion and replacement.
//      * 3) If user is promoted and replaces a vacant user:
//      *    - Same as (2) but no task for vacant user.
//      * 4) TLM special case: mark current place vacant, no new record, log promotion.
//      * 5) Always retain username, password, empid for promoted user.
//      * 6) Mark any pending/in-progress tasks for promoted/replaced user as completed after promotion.
//      */


//     const promotionMap = {
//       mr: { nextRole: 'flm', sourceModel: Mr, targetModel: Flm, sourceKey: 'MRID', targetKey: 'FLMEmpID', joinTable: FlmMr, joinSourceKey: 'MRID', joinTargetKey: 'FLMEmpID', managerField: 'slmId' },
//       flm: { nextRole: 'slm', sourceModel: Flm, targetModel: Slm, sourceKey: 'FLMEmpID', targetKey: 'SLMEmpID', joinTable: SlmFlm, joinSourceKey: 'flmId', joinTargetKey: 'slmId', managerField: 'tlmId' },
//       slm: { nextRole: 'tlm', sourceModel: Slm, targetModel: Tlm, sourceKey: 'SLMEmpID', targetKey: 'TLMEmpID', joinTable: TlmSlm, joinSourceKey: 'slmId', joinTargetKey: 'tlmId', managerField: 'adminId' },
//       tlm: { nextRole: 'admin', sourceModel: Tlm, targetModel: Admin, sourceKey: 'TLMEmpID', targetKey: 'AdminId', joinTable: AdminTlm, joinSourceKey: 'tlmId', joinTargetKey: 'adminId', managerField: null }
//     };
//     if (!promotionMap[lowerRole] || promotionMap[lowerRole].nextRole !== promoteToLower) {
//       return res.status(400).json({ error: 'Unsupported promotion path.' });
//     }
//     const { sourceModel, targetModel, sourceKey, targetKey, joinTable, joinSourceKey, joinTargetKey, managerField } = promotionMap[lowerRole];
//     // Validate required fields
//     const requiredFields = ['promoteTo', 'userId', 'role', 'newHQ', 'newRegion', 'newZone'];
//     if (managerField) requiredFields.push(managerField);
//     for (const field of requiredFields) {
//       if (!req.body[field]) {
//         return res.status(400).json({ error: `${field} is required for promotion.` });
//       }
//     }
//     // Find the source user
//     const user = await sourceModel.findOne({ where: { [sourceKey]: userId } });
//     if (!user) return res.status(404).json({ error: `${role.toUpperCase()} not found.` });
//     // Save old values for logging
//     const oldValues = { ...user.get() };
//     // Check for pending/in-progress tasks for this user
//     let pendingTask = await Task.findOne({ where: { userId, taskStatus: ['pending', 'in progress'] } });
//     // Helper for vacantId
//     const makeVacantId = r => `vacant_${r}_${uuidv4().slice(0, 5)}`;
//     // 1. Prepare vacant ID
//     const vacantId = makeVacantId(lowerRole);
//     await sourceModel.update({ [sourceKey]: vacantId }, { where: { [sourceKey]: userId } });
//     if (joinTable) {
//       await joinTable.update({ [joinSourceKey]: vacantId }, { where: { [joinSourceKey]: userId } });
//     }
//     // Update subordinates' manager field if needed
//     if (lowerRole === 'flm') await Mr.update({ flmId: vacantId }, { where: { flmId: userId } });
//     if (lowerRole === 'slm') await Flm.update({ slmId: vacantId }, { where: { slmId: userId } });
//     if (lowerRole === 'tlm') await Slm.update({ tlmId: vacantId }, { where: { tlmId: userId } });
//     // --- TLM Special Case ---
//     if (lowerRole === 'tlm') {
//       // Only mark current place vacant, do not create new Admin record
//       const promoCreds = await getUserCredentialsForLog(sourceModel, userId, role);
//       await UserReplacementLog.create({
//         createdBy: adminIdSession,
//         userId: userId,
//         replacesUserId: null,
//         action: 'promoted_tlm_to_admin',
//         oldId: userId,
//         newId: null,
//         oldRole: role.toUpperCase(),
//         newRole: promoteTo.toUpperCase(),
//         oldHQ: oldValues.HQ,
//         newHQ: newHQ,
//         oldRegion: oldValues.REGION,
//         newRegion: newRegion,
//         oldZone: oldValues.ZONE,
//         newZone: newZone,
//         oldManagerId: user.adminId || null,
//         newManagerId: null,
//         moveSubtree: false,
//         oldUsername: promoCreds?.oldUsername,
//         oldPassword: promoCreds?.oldPassword,
//         metadata: promoCreds?.metadata || null
//       });
//       if (pendingTask) {
//         pendingTask.taskStatus = 'completed';
//         await pendingTask.save();
//       }
//       return res.status(201).json({ message: `TLM promoted to ADMIN, current place marked vacant.`, log: true });
//     }
//     // --- If replacing another user ---
//     let replacedLog = null;
//     let newUser = null;
//     let replacedUser = null;
//     let replacedWasVacant = false;
//     if (req.body.replacesUserId) {
//       const isVacant = req.body.replacesUserId.startsWith('vacant_');
//       replacedUser = await targetModel.findOne({ where: { [targetKey]: req.body.replacesUserId } });
//       if (!replacedUser) return res.status(404).json({ error: `User to be replaced not found.` });
//       // Update replaced user's record/associations with the new promoted user's info
//       const nameKey = Object.keys(replacedUser.toJSON()).find(k => k.toLowerCase().includes('name'));
//       const updateObj = {
//         [targetKey]: req.body.replacesUserId,
//         [nameKey]: user[nameKey],
//         Password: user.Password || user.PASSWORD,
//         HQ: newHQ,
//         REGION: newRegion,
//         ZONE: newZone
//       };
//       if (managerField) updateObj[managerField] = req.body[managerField];
//       await targetModel.update(updateObj, { where: { [targetKey]: replacesUserId } });
//       if (joinTable) {
//         await joinTable.update({ [joinTargetKey]: replacesUserId, [joinSourceKey]: userId });
//       }
//       // Only create a pending Task for replaced user if NOT vacant
//       if (!isVacant) {
//         await Task.create({ createdBy: adminIdSession, userId: req.body.replacesUserId, taskStatus: 'pending', event: 'update_user', note: 'Automated: replaced user must be handled.' });
//       }
//       await UserReplacementLog.create({
//         createdBy: adminIdSession,
//         userId: replacesUserId,
//         replacesUserId: userId,
//         action: replacesUserId.startsWith('vacant_') ? 'replaced_vacant' : 'replaced_by_promotion',
//         oldId: replacesUserId,
//         newId: userId,
//         oldRole: promoteToLower.toUpperCase(),
//         newRole: promoteToLower.toUpperCase(),
//         oldHQ: newHQ,
//         newHQ: newHQ,
//         oldRegion: newRegion,
//         newRegion: newRegion,
//         oldZone: newZone,
//         newZone: newZone,
//         oldManagerId: null,
//         newManagerId: null,
//         moveSubtree: false,
//         oldUsername: user[nameKey],
//         oldPassword: user.Password || user.PASSWORD,
//         metadata: null
//       });
//       newUser = await targetModel.findOne({ where: { [targetKey]: req.body.replacesUserId } });
//     } else {
//       // --- Promotion to new role (no replacement) ---
//       const nameKey = Object.keys(user.toJSON()).find(k => k.toLowerCase().includes('name'));
//       const createObj = {
//         [targetKey]: user[sourceKey],
//         [nameKey]: user[nameKey],
//         Password: user.Password || user.PASSWORD,
//         HQ: newHQ,
//         REGION: newRegion,
//         ZONE: newZone
//       };
//       if (managerField) createObj[managerField] = req.body[managerField];
//       newUser = await targetModel.create(createObj);
//       if (joinTable) {
//         await joinTable.create({ [joinTargetKey]: newUser[targetKey], [joinSourceKey]: userId });
//       }
//     }
//     // Log promotion
//     const promoCreds = await getUserCredentialsForLog(sourceModel, userId, role);
//     let log = null;
//     try {
//       log = await UserReplacementLog.create({
//         createdBy: adminIdSession,
//         userId,
//         replacesUserId: req.body.replacesUserId || null,
//         action: req.body.replacesUserId
//           ? (req.body.replacesUserId.startsWith('vacant_') ? 'promoted_and_replaced_vacant' : 'promoted_and_replaced')
//           : 'promoted',
//         oldId: userId,
//         newId: newUser[targetKey],
//         oldRole: role.toUpperCase(),
//         newRole: promoteTo.toUpperCase(),
//         oldHQ: oldValues.HQ,
//         newHQ: newUser.HQ,
//         oldRegion: oldValues.REGION,
//         newRegion: newUser.REGION,
//         oldZone: oldValues.ZONE,
//         newZone: newUser.ZONE,
//         oldManagerId: oldValues[managerField] || null,
//         newManagerId: req.body[managerField] || null,
//         moveSubtree: false,
//         oldUsername: promoCreds.oldUsername,
//         oldPassword: promoCreds.oldPassword,
//         metadata: promoCreds.metadata,
//       });
//     } catch (err) {
//       console.error("Failed to log promotion:", err.message);
//     }
//     if (pendingTask) {
//       pendingTask.taskStatus = 'completed';
//       await pendingTask.save();
//     }
//     return res.status(201).json({
//       message: `${role.toUpperCase()} promoted to ${promoteToLower.toUpperCase()}${replacesUserId ? ' (replaced user: ' + replacesUserId + ')' : ''}`,
//       promoted: newUser
//     });
//   } catch (err) {
//     if (t) await t.rollback();
//     console.error("Promotion transaction failed:", err);
//     return res.status(500).json({ error: err.message });
//   }
// }