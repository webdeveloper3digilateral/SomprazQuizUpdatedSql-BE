const { Mr, Flm } = require('../models');

// Update user API for MR to FLM promotion
const updateUser = async (req, res) => {
  try {
    const { userId, role, promoteTo } = req.body;
    if (!userId || !role || !promoteTo) {
      return res.status(400).json({ error: 'userId, role, and promoteTo are required' });
    }

    // Only handle MR to FLM promotion for now
    if (role.toLowerCase() === 'mr' && promoteTo.toLowerCase() === 'flm') {
      // Find the MR record
      const mr = await Mr.findOne({ where: { MRID: userId } });
      if (!mr) {
        return res.status(404).json({ error: 'MR not found' });
      }

      // Create a new FLM record using MR's details
      const flmData = {
        FLMEmpID: mr.MRID, // MRID becomes FLMEmpID
        FLMName: mr.MRName, // MRName becomes FLMName
        HQ: mr.HQ,
        REGION: mr.REGION,
        ZONE: mr.ZONE,
        MobileNumber: mr.MobileNumber,
        Email: mr.Email,
        // Add more field mappings as needed
      };

      const newFlm = await Flm.create(flmData);
      return res.status(201).json({ message: 'MR promoted to FLM', flm: newFlm });
    }

    return res.status(400).json({ error: 'Promotion rule not implemented for this role/action' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { updateUser };
