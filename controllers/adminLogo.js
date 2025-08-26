const { AdminLogo } = require("../models");

const handleAdminLogoPost = async(req, res) => {
    try {
      const { name } = req.body;
      const image = req.file?.filename;
  
      if (!image) {
        return res.status(400).json({ msg: "Image file is required" });
      }
  
      const adminlogo = await AdminLogo.create({
        name,
        image,
      });
  
      return res.status(200).json({ msg: "Admin logo created", adminlogo });
    } catch (error) {
      console.error(error);
      return res.status(500).json({ msg: "Internal Server Error", errmsg: error.message });
    }
  }

const handleUpdateAdminLogo = async (req, res) => {
try {
    const { id } = req.params;
    const { name } = req.body;
    const image = req.file?.filename;

    const adminlogo = await AdminLogo.findByPk(id);
    if (!adminlogo) {
    return res.status(404).json({ msg: "Logo not found" });
    }

    adminlogo.name = name || adminlogo.name;
    if (image) adminlogo.image = image;

    await adminlogo.save();
    return res.status(200).json({ msg: "Admin logo updated", adminlogo });
} catch (error) {
    console.error(error);
    return res.status(500).json({ msg: "Internal Server Error", errmsg: error.message });
}
};

const getLogoById = async (req, res) => {
    try {
      const { id } = req.params;
      const adminlogo = await AdminLogo.findByPk(id);
      if (!adminlogo) {
        return res.status(404).json({ msg: "Logo not found" });
      }
  
      return res.status(200).json( adminlogo );
    } catch (error) {
      console.error(error);
      return res.status(500).json({ msg: "Internal Server Error", errmsg: error.message });
    }
  };

  module.exports = {
    handleAdminLogoPost,
    handleUpdateAdminLogo,
    getLogoById
}