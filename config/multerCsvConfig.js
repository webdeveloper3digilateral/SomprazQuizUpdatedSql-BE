// const multer = require("multer");
// const path = require("path");


// // Multer Upload Storage
// const storage = multer.diskStorage({
//     destination: (req, file, cb) => {
//     //   cb(null, __basedir + "/uploads/");
//     cb(null, path.join(__dirname, "../uploads")); 
//     },
//     filename: (req, file, cb) => {
//       cb(null, file.fieldname + "-" + Date.now() + "-" + file.originalname);
//     },
//   });


//   // Filter for CSV file
// const csvFilter = (req, file, cb) => {
//     if (file.mimetype.includes("csv")) {
//       cb(null, true);
//     } else {
//       cb("Please upload only csv file.", false);
//     }
//   };
  
//   const upload = multer({ storage: storage, fileFilter: csvFilter });

//   module.exports = upload

const multer = require("multer");
const path = require("path");

// Block EXE and executable file types
const blockedExtensions = [
  ".exe",
  ".bat",
  ".cmd",
  ".msi",
  ".sh",
  ".js",
  ".php",
  ".jsp",
  ".aspx"
];

// CSV-only filter + executable protection
const csvFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();

  // ❌ Block dangerous extensions
  if (blockedExtensions.includes(ext)) {
    return cb(new Error("Executable files are not allowed"), false);
  }

  // ❌ Block double-extension attacks like file.csv.exe
  const parts = file.originalname.split(".");
  if (parts.length > 2) {
    return cb(new Error("Invalid filename: double extensions not allowed"), false);
  }

  // ✔ Allow only CSV mime type
  if (!file.mimetype.includes("csv")) {
    return cb(new Error("Please upload only CSV files."), false);
  }

  cb(null, true);
};

// Storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "../uploads"));
  },
  filename: (req, file, cb) => {
    // Remove spaces + sanitize name
    const safeName = file.originalname.replace(/\s+/g, "");

    cb(null, `${file.fieldname}-${Date.now()}-${safeName}`);
  },
});

// Final secure upload object
const upload = multer({
  storage,
  fileFilter: csvFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit (recommended)
});

module.exports = upload;
