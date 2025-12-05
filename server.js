const express = require("express");
const app = express();
const cors = require("cors");
const dotenv = require("dotenv");
const db = require("./config/sequelize");
const helmet = require("helmet");
const path = require("path");
const { loggerMiddleware } = require("./Bucket/Logger");

dotenv.config();

// ----------------------
// 4.6 Hide Server Info
// ----------------------
app.disable("x-powered-by");



// --------------------------------
// 4.9 Correct & Secure CORS
// --------------------------------
const allowedOrigins = [
  "http://localhost:3001",
];

// Helper function to validate origin
const isOriginAllowed = (origin) => {
  if (!origin) return false; // Reject requests without origin (security: prevents bypass)
  return allowedOrigins.includes(origin);
};

app.use(
  cors({
    origin: function (origin, callback) {
      // SECURITY FIX: Strictly validate origin for browser requests
      // Browser requests ALWAYS include Origin header - reject if missing or invalid
      if (!origin) {
        // Allow no-origin only for server-to-server calls (they should be authenticated)
        return callback(null, false); 
      }
      
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "PATCH"], // Allow standard REST methods
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
    maxAge: 86400, // Cache preflight requests for 24 hours (reduces load)
  })
);


// ----------------------
// 4.1 Secure HTTP Headers
// ----------------------
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        // scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"],
        objectSrc: ["'none'"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'"],
        // styleSrc: ["'self'", "'unsafe-inline'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        frameAncestors: ["'self'"],
      },
    },
    frameguard: { action: "sameorigin" },
    xssFilter: true,
    noSniff: true,
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    crossOriginOpenerPolicy: { policy: "same-origin" },
    hsts: {
      maxAge: 63072000,
      includeSubDomains: true,
      preload: true,
    },
  })
);


app.use(express.json());

// ---------------------------------------------
// 4.5 Restrict File Serving to ONLY images
// Prevent path traversal & serving HTML, JS, PHP
// ---------------------------------------------
app.use(
  "/uploads",
  express.static("uploads", {
    setHeaders: (res, filePath) => {
      if (!/\.(png|jpg|jpeg|gif|webp)$/i.test(filePath)) {
        res.status(403);
        throw new Error("Forbidden file type");
      }
    },
  })
);

// -----------------------------------------
// 4.7 Block Insecure HTTP Methods
// -----------------------------------------
app.use((req, res, next) => {
  const origin = req.headers.origin;

  // SECURITY FIX: Validate origin for OPTIONS preflight requests
  // The cors() middleware handles this, but we add an extra layer of validation
  if (req.method === "OPTIONS") {
    // Validate origin before responding to preflight
    if (!origin || !isOriginAllowed(origin)) {
      return res.status(403).json({
        success: false,
        message: "CORS: Origin not allowed"
      });
    }
    
    // Set CORS headers for allowed origin
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, PATCH");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Max-Age", "86400"); // Cache for 24 hours
    return res.sendStatus(204);
  }

  // Set origin header for allowed origins (cors() middleware handles this, but keeping for consistency)
  if (isOriginAllowed(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  // Block truly dangerous HTTP methods (reconnaissance and attack vectors)
  // HEAD: Can be used for reconnaissance without full response
  // TRACE: Can leak sensitive information (XSS attacks)
  // CONNECT: Used for tunneling/proxy attacks
  const blockedMethods = ["HEAD", "TRACE", "CONNECT"];
  if (blockedMethods.includes(req.method)) {
    return res.status(405).json({ 
      success: false,
      message: "Method Not Allowed" 
    });
  }

  next();
});

// -----------------------------------------
// Routes
// -----------------------------------------
app.get("/", (req, res) => {
  return res.send("<p>QUIZ's Backend</p>");
});

db.sequelize
  .authenticate()
  .then(() => console.log("Database connected"))
  .catch((err) => console.error("DB connection error:", err));

// ROUTES
const AdminRoutes = require("./routes/admin");
const MrRoutes = require("./routes/mr");
const FlmRoutes = require("./routes/flm");
const SlmRoutes = require("./routes/slm");
const TlmRoutes = require("./routes/tlm");
const logoRoute = require("./routes/adminLogo");
const categoryRoute = require("./routes/categories");
const questionRoute = require("./routes/question");
const quizRoutes = require("./routes/quiz");

// Logger before routes
app.use(loggerMiddleware);

app.use("/api", AdminRoutes);
app.use("/api", MrRoutes);
app.use("/api", FlmRoutes);
app.use("/api", SlmRoutes);
app.use("/api", TlmRoutes);
app.use("/api", logoRoute);
app.use("/api", categoryRoute);
app.use("/api", questionRoute);
app.use("/api", quizRoutes);

// -----------------------------------------
// 4.6 Secure Error Handler (no server info leak)
// -----------------------------------------
app.use((err, req, res, next) => {
  console.error("Internal Error:", err.message);

  return res.status(500).json({
    success: false,
    message: "Something went wrong. Please try again later.",
  });
});

const port = process.env.PORT || 5050;
app.listen(port, () => {
  console.log("Server is running At", port);
});
