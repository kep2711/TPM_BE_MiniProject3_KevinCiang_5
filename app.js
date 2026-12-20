const express = require("express");
const cors = require("cors");
const config = require("./src/config/app.config");
const routes = require("./src/routes");
const { notFound, errorHandler } = require("./src/middlewares/errorHandler");
const app = express();

// Express 5: req.body bisa undefined bila request tanpa body; beri default {}
app.use((req, res, next) => {
  req.body = req.body || {};
  next();
});
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json());

// Gambar upload dapat diakses publik di /uploads/<nama-file>
app.use(
  config.uploadUrlPrefix,
  express.static(config.uploadDir, {
    setHeaders: (res) => res.set("X-Content-Type-Options", "nosniff"),
  }),
);

app.use("/api", routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
