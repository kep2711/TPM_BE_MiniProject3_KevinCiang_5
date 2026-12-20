const app = require("./app");
const { port } = require("./src/config/app.config");

app.listen(port, () =>
  console.log(`Server berjalan di http://localhost:${port}`),
);
