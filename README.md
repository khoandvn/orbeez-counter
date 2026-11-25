# 🫧 Orbeez Counter

AI-powered app đếm hạt ô zê (Orbeez) qua camera điện thoại, hỗ trợ chế độ băng chuyền.

## Cài đặt

```bash
npm install
```

## Lấy Gemini API Key (miễn phí)

1. Vào https://aistudio.google.com/apikey
2. Tạo API key
3. Copy key vào file `.env` hoặc chạy:

```bash
# Windows
set GEMINI_API_KEY=your_key_here
npm start

# Hoặc sửa trực tiếp trong server.js
```

## Chạy

```bash
npm start
```

Mở browser trên phone: `http://<IP-máy-tính>:3000`

## Chế độ

- **📸 Chụp 1 lần**: Chụp ảnh → AI đếm → hiện kết quả
- **🔄 Băng chuyền**: Auto chụp mỗi 3-4 giây, tích lũy tổng
