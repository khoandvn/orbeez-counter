import express from "express";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();

// Chỉ serve static files — mọi xử lý AI chạy trên browser
// Chỉ mở đúng các file app cần, không để lộ server.js, package.json...
app.get(["/", "/index.html"], (req, res) => res.sendFile(join(__dirname, "index.html")));
app.get("/manifest.json", (req, res) => res.sendFile(join(__dirname, "manifest.json")));
app.get("/sw.js", (req, res) => res.sendFile(join(__dirname, "sw.js")));
app.get("/bo-dem.js", (req, res) => res.sendFile(join(__dirname, "bo-dem.js")));
app.use("/models", express.static(join(__dirname, "models")));
app.use("/icons", express.static(join(__dirname, "icons")));

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`\n🫧 Orbeez Counter đang chạy!`);
  console.log(`💻 Mở trên PC:    http://localhost:${PORT}`);
  console.log(`📱 Trên phone phải dùng địa chỉ HTTPS (ví dụ GitHub Pages) thì mới đăng nhập và mở camera được.\n`);
});
