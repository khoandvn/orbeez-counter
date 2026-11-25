import express from "express";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();

// Chỉ serve static files — mọi xử lý AI chạy trên browser
app.use(express.static(join(__dirname, "public")));

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`\n🫧 Orbeez Counter đang chạy!`);
  console.log(`📱 Mở trên phone: http://<IP-máy-tính>:${PORT}`);
  console.log(`💻 Mở trên PC:    http://localhost:${PORT}`);
  console.log(`\n💡 Hoặc deploy lên GitHub Pages để dùng mọi lúc!\n`);
});
