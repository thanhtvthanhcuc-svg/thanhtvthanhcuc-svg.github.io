# Cổng Thông Tin Lớp N1 - Cao học QLKT 32B (TMU)

Ứng dụng Web quản lý lớp học tinh gọn, hiện đại, thân thiện trên cả **Máy tính và Điện thoại (Mobile-first)** dành cho tập thể 45 học viên Lớp N1 - Cao học Quản lý Kinh tế Khóa 32B (Trường Đại học Thương mại).

## 1. Công nghệ sử dụng (Gọn nhẹ & Zero-Build)
- **Frontend:** HTML5 + CSS3 Design System (TMU Navy & Gold, chữ rõ dễ đọc cho 8x lẫn 2k) + Vanilla JavaScript ES Modules (không cần build, không `node_modules`, tải tức thì trên 4G).
- **Lưu trữ dữ liệu:**
  - Tách biệt rõ dữ liệu nguồn tại `data/students.json` (45 học viên) và `data/portal-data.json` (Thông báo, Hiếu-Hỉ, Sự kiện, Quỹ lớp, Môn học).
  - Các chỉnh sửa trực tiếp của Ban Cán Sự trên giao diện được lưu tự động trong `LocalStorage`, hỗ trợ **Xuất/Nhập JSON & CSV (UTF-8 chuẩn Excel)** để đồng bộ định kỳ.
  - Có thể nâng cấp dễ dàng lên **Supabase / Firebase / Netlify Blobs** khi cần đồng bộ nhiều thiết bị thời gian thực.

## 2. Cấu trúc thư mục
```text
├── index.html                  # Khung ứng dụng chính (Sidebar Desktop + Bottom Nav Mobile)
├── netlify.toml                # Cấu hình triển khai nhanh lên Netlify
├── data/
│   ├── students.json           # Danh sách 45 học viên (hiện có 45 dữ liệu mẫu)
│   ├── students.template.json  # File mẫu rút gọn để đối chiếu cấu trúc trường
│   └── portal-data.json        # Dữ liệu Thông báo, Hiếu-Hỉ, Sự kiện, Tài chính, Học tập
├── css/
│   ├── variables.css           # Bộ màu thương hiệu TMU Navy & Gold, khoảng cách, bóng đổ
│   ├── base.css                # Layout responsive Mobile-first + Sidebar Desktop
│   └── components.css          # Thẻ hồ sơ, bảng, modal, biểu đồ, nút bấm, badge cảnh báo
└── js/
    ├── app.js                  # Bộ định tuyến 6 phân hệ & phân quyền Ban Cán Sự (PIN)
    ├── store.js                # Quản lý trạng thái & đồng bộ JSON / LocalStorage
    ├── ui.js                   # Modal & Thông báo Toast dùng chung
    ├── utils.js                # Radar sinh nhật, phân loại 8x/9x/2k, VND, CSV/JSON, Zalo
    └── views/
        ├── dashboard.js        # 1. Trang chủ (KPIs, Radar sinh nhật, Top 3 Thông báo ghim)
        ├── directory.js        # 2. Danh bạ Kết nối (Card/Table, lọc, cảnh báo, tự cập nhật hồ sơ, Import/Export)
        ├── birthdays.js        # 3. Lịch Sinh nhật 12 tháng (lời chúc Zalo từng người & cả tháng)
        ├── events.js           # 4. Giao lưu & Sự kiện (Maps, Album, Điểm danh chốt bàn)
        └── academics.js        # 5. Thời khóa biểu (MS Teams, lịch tuần) & Chia nhóm cân bằng 8x/9x/2k
```

## 3. Phân quyền & Mã PIN Ban Cán Sự
- **Chế độ Thành viên (Mặc định):** Xem công khai 100% Danh bạ, Lịch sinh nhật, Sự kiện, Sổ Quỹ minh bạch và Lịch học; hỗ trợ tìm kiếm, lọc, copy lời chúc Zalo và chia nhóm thử.
- **Chế độ Ban Cán Sự (Admin):**
  - Bấm nút **"Đăng nhập Ban Cán Sự"** ở góc phải (Mobile) hoặc cuối Sidebar (Desktop).
  - Mã PIN mặc định: **`322026`** (có thể đổi ngay trong mục **Đổi PIN / Sao lưu**).

## 4. Cách nạp danh sách 45 học viên thực tế
Bạn có **2 cách** cực nhanh:
1. **Cách 1 (Thay trực tiếp file):** Mở `data/students.json` và thay nội dung bằng danh sách 45 học viên thực tế theo đúng cấu trúc (xem mẫu rút gọn tại `data/students.template.json`). Nếu bạn đã từng sửa dữ liệu trên trình duyệt, bấm **"Khôi phục dữ liệu gốc"** trong chế độ Admin để nạp lại từ `data/students.json`.
2. **Cách 2 (Import ngay trên web):** Đăng nhập chế độ Ban Cán Sự → vào **Danh bạ Kết nối** → bấm nút **Import** → chọn file `.json` hoặc `.csv` (UTF-8) chứa 45 học viên.

### Cấu trúc chuẩn mỗi học viên trong `data/students.json`
```json
{
  "stt": 1,
  "mhv": "32BQLKT001",
  "hoTen": "Trần Quốc Thành",
  "ngaySinh": "1986-03-14",
  "gioiTinh": "Nam",
  "sdt": "0912345601",
  "coQuan": "Phó Giám đốc - Công ty CP Thương mại & Logistics Hà Nội",
  "linhVuc": "Thương mại - XNK",
  "queQuan": "Hà Nội",
  "soThich": ["Café", "Pickleball", "Đọc sách"],
  "vaiTro": "Lớp trưởng",
  "ghiChu": "Ghi chú đặc biệt",
  "canhBao": []
}
```
> **Lưu ý:** Hệ thống sẽ **tự động phát hiện và gắn nhãn `Trùng họ tên`** nếu có từ 2 học viên trở lên trùng tên nhau, bên cạnh các nhãn cảnh báo thủ công trong mảng `canhBao`.

## 5. Chạy thử tại máy & Triển khai Online
### Chạy thử tại máy (macOS / Linux / Windows)
```bash
python3 -m http.server 8080
```
Sau đó mở trình duyệt tại: `http://localhost:8080`

### Triển khai miễn phí lên mạng (1 chạm)
- **Netlify Drop:** Kéo thả toàn bộ thư mục dự án lên [app.netlify.com/drop](https://app.netlify.com/drop) là có ngay link gửi vào nhóm Zalo lớp!
- **GitHub Pages:** Đẩy thư mục lên GitHub repository và bật Pages (Branch `main`, folder `/root`).
