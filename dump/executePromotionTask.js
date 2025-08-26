// Controller to execute a pending promotion task and create the promoted user
const {
  Mr, Flm, Slm, Tlm, Admin,
  FlmMr, SlmFlm, TlmSlm, AdminTlm,
  UserReplacementLog, Task
} = require('../models');

/**
 * Execute a pending promotion Task (future promotion)
 * @param {*} req req.body = { taskId }
 * @param {*} res
 */
exports.executePromotionTask = async function(req, res) {
  const { taskId } = req.body;
  if (!taskId) return res.status(400).json({ error: 'taskId is required' });
  try {
    const task = await Task.findOne({ where: { id: taskId, taskStatus: 'pending', event: 'update_user' } });
    if (!task) return res.status(404).json({ error: 'Pending promotion task not found' });
    // Find the user to promote
    // The userId in the task is the new user (future FLM, etc.), so we need to find the source user
    // Let's assume the original userId is embedded in the newId (e.g., MR ID)
    // You may want to store more info in the Task in production
    // For now, let's try to find the MR with the same ID as the FLM empId
    // We'll check all models for a match
    let user = await Mr.findOne({ where: { MRID: task.userId } });
    let role = 'mr', promoteTo = 'flm';
    let promotionMap = {
      'mr': {
        nextRole: 'flm', sourceModel: Mr, targetModel: Flm, sourceKey: 'MRID', targetKey: 'FLMEmpID',
        fieldMap: (mr) => ({
          FLMEmpID: mr.MRID,
          BDMName: mr.MRName,
          HQ: mr.HQ,
          REGION: mr.REGION,
          ZONE: mr.ZONE,
          Email: mr.Email,
          slmId: task.data?.slmId || null,
          Password: mr.Password,
        }),
        joinTable: FlmMr, joinSourceKey: 'MRID', joinTargetKey: 'FLMEmpID',
      },
      // Add other roles if needed
    };
    if (!user) return res.status(404).json({ error: 'Source user for promotion not found' });
    // Create the promoted user
    const { targetModel, targetKey, fieldMap, joinTable, joinSourceKey, joinTargetKey } = promotionMap[role];
    const targetData = fieldMap(user);
    const newUser = await targetModel.create(targetData);
    // Add join table entry if applicable
    if (joinTable && newUser[targetKey] && user["MRID"]) {
      await joinTable.destroy({ where: { [joinSourceKey]: user["MRID"] } });
      await joinTable.create({ [joinTargetKey]: newUser[targetKey], [joinSourceKey]: user["MRID"] });
    }
    // Create audit log
    await UserReplacementLog.create({
      createdBy: task.createdBy,
      userId: user.MRID,
      replacesUserId: null,
      action: 'promoted',
      oldId: user.MRID,
      newId: newUser[targetKey],
      oldRole: 'MR',
      newRole: 'FLM',
      oldHQ: user.HQ,
      newHQ: newUser.HQ,
      oldRegion: user.REGION,
      newRegion: newUser.REGION,
      oldZone: user.ZONE,
      newZone: newUser.ZONE,
      oldManagerId: user.flmId || null,
      newManagerId: newUser.slmId || null,
      moveSubtree: false,
    });
    // Mark task as completed
    task.taskStatus = 'completed';
    await task.save();
    return res.status(200).json({ message: 'Promotion executed', promoted: newUser });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
};
