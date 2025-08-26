const {Flm,Slm,Tlm,LoginLogFlm} = require('../models')

const flmRegister = async (req, res) => {
    try {
        const { ID, NAME, PASSWORD, HQ, REGION, ZONE } = req.body;
        const flm = await Flm.findOne({ where: { FLMEmpID: ID } });

        const Id = req.params.id;
        // const slm = await Slm.findByPk(Id);
        const slm = await Slm.findOne({ where: { SLMEmpID: Id } });

        if (!slm) {
            return res.status(404).json({
                msg: "SLM not found",
                success: false
            });
        }

        if (flm) {
            return res.status(400).json({
                msg: "Flm Already Exists",
                success: false
            });
        }

        const newFlm = await Flm.create({
            FLMEmpID: ID,
            BDMName: NAME,
            Password: PASSWORD,
            HQ: HQ,
            REGION: REGION,
            ZONE: ZONE,
            slmId: Id
        });

        await slm.addFlm(newFlm); 

        return res.status(201).json({
            msg: 'Flm created successfully',
            success: true,
            Flm: newFlm,
        });
    } catch (error) {
        const errMsg = error.message;
        return res.status(500).json({
            success: false,
            errMsg
        });
    }
}

const flmLogin = async (req, res) => {
    try {
        const { ID, PASSWORD } = req.body;

        const flm = await Flm.findOne({ where: { FLMEmpID: ID } });

        if (!flm) {
            return res.status(400).json({
                msg: "Flm not Found",
                success: false
            });
        }

        if (PASSWORD === flm.Password) {
            const logCount = await LoginLogFlm.count({ where: { flmEmpID: ID } });

            await LoginLogFlm.create({
                flmEmpID: ID,
                timestamp: new Date(),
                cnt: logCount + 1
            });

            const flmData = { ...flm.toJSON() };
            delete flmData.Password;

            return res.status(200).json({
                msg: "Login Done",
                success: true,
                flm: flmData
            });
        } else {
            return res.status(400).json({
                msg: "Password is not correct",
                success: false
            });
        }
    } catch (error) {
        return res.status(500).json({
            success: false,
            errMsg: error.message
        });
    }
};


module.exports = { flmRegister, flmLogin }
