const express = require("express");
const app = express();
const cors = require("cors");
const dotenv = require("dotenv");
const db = require("./config/sequelize");
const { loggerMiddleware } = require("./Bucket/Logger");


// Middleware (INBUILT);
app.use(cors());
app.use(express.json());
app.use(express.static("uploads"));
dotenv.config();


app.get("/", (req, res) => {
  return res.send(" <p>QUIZ's Backend</p>");
});

db.sequelize.authenticate()
  .then(() => console.log("Database connected"))
  .catch(err => console.error("DB connection error:", err));

//db.sequelize.sync({ force: false }).then(() => {
  //console.log("DB synced");
//});

const AdminRoutes = require("./routes/admin");
const MrRoutes = require("./routes/mr");
const FlmRoutes = require("./routes/flm");
const SlmRoutes = require("./routes/slm");
const TlmRoutes = require("./routes/tlm");
const logoRoute = require("./routes/adminLogo");
const categoryRoute = require("./routes/categories");
const questionRoute = require("./routes/question");
const quizRoutes = require("./routes/quiz");

// Use loggerMiddleware before defining routes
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



const port = process.env.PORT || 5050;
app.listen(port, () => {
  console.log("Server is running At", port);
});

