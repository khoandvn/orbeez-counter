# 📦 Bộ đếm kho vật tư Hunex

Web app đếm hạt ô-zê (và vật tư nhỏ) bằng camera điện thoại. Mọi xử lý chạy trên trình duyệt.

## Chế độ

- **📸 Đếm không cần key**: chọn loại ở ô phía trên, không gửi ảnh đi đâu.
  - **Khoen chữ D**: bộ nhận dạng nhỏ đã học từ ảnh thật (`models/khoen-chu-d.bin`, chạy bằng `bo-dem.js`). Chỗ máy chưa chắc được tô vàng; khoen chồng nhau thì app nhắc tách ra.
  - **Ô-zê**: tìm lỗ tròn của từng hạt.
- **🤖 Đếm bằng Gemini AI**: gửi ảnh tới Gemini, cần mạng và API key.

Loại chưa có trong danh sách thì dùng Gemini và khai báo mẫu, hoặc dạy thêm một file mẫu mới trong `models/` rồi thêm vào `KINDS` (index.html) và `FILES` (sw.js).

### Khai báo vật tư mẫu

Tab Gemini → **➕ Mẫu mới** → nhập tên, thêm 1–3 ảnh chụp gần đúng 1 cái (mặt trên, mặt dưới, nằm nghiêng) → **Lưu mẫu**. Khi đếm, chọn vật tư trong danh sách. Mẫu chỉ lưu trong trình duyệt của máy đó.

Ở cả hai chế độ, chạm vào ảnh để thêm hạt, chạm vào số để xóa.

## Dùng trên điện thoại

Phải mở bằng địa chỉ **HTTPS**, ví dụ GitHub Pages (Settings → Pages). Qua `http://<IP-máy-tính>:3000`, trình duyệt chặn camera và không đăng nhập được.

Sau lần mở đầu tiên có mạng, app mở được cả khi mất mạng. Có thể chọn "Thêm vào màn hình chính" để dùng như app.

## Chạy thử trên máy tính

```bash
npm install
npm start
```

Mở `http://localhost:3000`.

## Gemini API key

1. Tạo key tại https://aistudio.google.com/apikey
2. Trong app, bấm **🔑 Cài đặt** và dán key.

Key chỉ lưu trong trình duyệt của máy đó. **Không ghi key vào mã nguồn hoặc đưa lên GitHub.** Nên giới hạn key theo tên miền của trang trong Google Cloud Console.

## Lưu ý về mật khẩu

Mật khẩu chỉ che giao diện, không phải bảo mật thật: mã nguồn và mã băm mật khẩu đều công khai. Đừng dùng lại mật khẩu này ở nơi khác.

## Mẹo đếm ô-zê trên máy

- Trải hạt **một lớp**, chụp thẳng từ trên xuống. Chỉ đếm được vật có lỗ (ô-zê, khoen); nhãn vải hoặc vật đặc thì không.
- Nền sáng, trơn, ánh sáng đều; tránh lóa trên viền kim loại vì viền bị hở thì hạt không được đếm.
- Hạt nhỏ bị sót: giảm **Cỡ lỗ ô-zê tối thiểu** hoặc đưa camera lại gần.
