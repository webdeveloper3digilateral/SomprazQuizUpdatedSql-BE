const multer = require("multer");
const path = require("path");

// 🔥 1. Block dangerous file types (blacklist approach)
const blockedExtensions = [
  ".exe", ".bat", ".cmd", ".msi", ".sh",
  ".js", ".php", ".jsp", ".aspx", ".jar",
  ".dll", ".scr", ".vbs", ".com", ".pif"
];

// 🔥 2. Valid MIME types mapping (for validation)
const validMimeTypes = {
  // Excel files
  ".xlsx": ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  ".xls": ["application/vnd.ms-excel"],
  // Images
  ".jpg": ["image/jpeg"],
  ".jpeg": ["image/jpeg"],
  ".png": ["image/png"],
  ".gif": ["image/gif"],
  ".webp": ["image/webp"],
  // Documents
  ".pdf": ["application/pdf"],
  ".csv": ["text/csv", "application/vnd.ms-excel"],
};

// 🔥 3. Sanitize filename - remove dangerous characters and path traversal
const sanitizeFilename = (filename) => {
  // Remove path traversal attempts
  let safe = filename.replace(/\.\./g, "");
  safe = safe.replace(/[\/\\]/g, ""); // Remove slashes
  
  // Remove or replace dangerous characters
  safe = safe.replace(/[<>:"|?*\x00-\x1f]/g, "");
  
  // Remove leading/trailing dots and spaces
  safe = safe.replace(/^[\s.]+|[\s.]+$/g, "");
  
  // Remove multiple consecutive spaces
  safe = safe.replace(/\s+/g, "_");
  
  // Limit length
  if (safe.length > 255) {
    const ext = path.extname(safe);
    const nameWithoutExt = path.basename(safe, ext);
    safe = nameWithoutExt.substring(0, 255 - ext.length) + ext;
  }
  
  return safe || "file_" + Date.now();
};

// 🔥 4. Enhanced file filter with multiple security checks
const fileFilter = (req, file, cb) => {
  const originalName = file.originalname || "";
  const ext = path.extname(originalName).toLowerCase();
  
  // SECURITY CHECK 1: Block dangerous extensions
  if (blockedExtensions.includes(ext)) {
    return cb(new Error("Executable files are not allowed."), false);
  }
  
  // SECURITY CHECK 2: Block double extension attacks (e.g., file.jpg.exe, file.xlsx.bat)
  const parts = originalName.split(".").filter(part => part.length > 0);
  if (parts.length > 2) {
    // Check if any part after the first is a blocked extension
    for (let i = 1; i < parts.length; i++) {
      const testExt = "." + parts[i].toLowerCase();
      if (blockedExtensions.includes(testExt)) {
        return cb(new Error("Invalid filename: suspicious double extension detected."), false);
      }
    }
  }
  
  // SECURITY CHECK 3: Validate MIME type matches extension (if we have mapping)
  if (validMimeTypes[ext]) {
    const fileMimeType = file.mimetype.toLowerCase();
    const validTypes = validMimeTypes[ext].map(t => t.toLowerCase());
    
    if (!validTypes.includes(fileMimeType)) {
      // Warning: MIME type mismatch - could be extension spoofing
      // Still allow but log for monitoring
      console.warn(`MIME type mismatch for ${originalName}: expected one of ${validTypes.join(", ")}, got ${fileMimeType}`);
    }
  }
  
  // SECURITY CHECK 4: Block files with no extension (potential security risk)
  if (!ext || ext === originalName) {
    return cb(new Error("Files must have a valid extension."), false);
  }
  
  // SECURITY CHECK 5: Block path traversal in filename
  if (originalName.includes("..") || originalName.includes("/") || originalName.includes("\\")) {
    return cb(new Error("Invalid filename: path traversal detected."), false);
  }
  
  cb(null, true);
};

// 🔥 5. Secure storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "..", "uploads"));
  },
  filename: (req, file, cb) => {
    // Sanitize the original filename
    const sanitized = sanitizeFilename(file.originalname);
    
    // Add timestamp prefix for uniqueness and additional security
    const timestamp = Date.now();
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const finalName = `${timestamp}_${randomSuffix}_${sanitized}`;
    
    cb(null, finalName);
  }
});

// 🔥 6. Create secure multer instance
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB limit
    files: 1, // Only allow single file uploads
  }
});

module.exports = upload;
