# Lịch Dạy & Tính Học Phí — Lớp Học Số

Ứng dụng web quản lý lịch dạy dạng Calendar (chia slot 30 phút từ 07:00 đến 22:30), theo dõi vị trí dạy, lọc đa tiêu chí và tổng kết xuất phiếu thông báo học phí từ template HTML ra ảnh PNG/JPG sắc nét.

## Tính năng chính
- **Calendar Tuần (30p/ô đến 22:30) & Tháng**: Xếp lịch cả ngày hiện tại lẫn trước ngày thực tế để tổng kết tháng; hỗ trợ xếp lịch lặp theo thứ trong tuần.
- **Chọn nhanh ca học & Hệ màu cùng tông**: Chọn nhanh `1 ca (1h30')` / `2 ca gộp (3h)` / `Học bù` / `Nghỉ (0đ)` — tất cả cùng 1 tông màu riêng của từng học sinh, phân biệt bằng độ đậm/nhạt & viền.
- **Vị trí dạy đặt sẵn**: Tạo danh sách vị trí dạy cố định, gán mặc định cho học sinh và chọn nhanh trong lịch.
- **Bộ lọc hoàn chỉnh**: Lọc theo học sinh, môn học, vị trí dạy, hình thức (Trực tiếp/Zoom), đơn vị (buổi/ca), trạng thái và tìm kiếm từ khóa.
- **Thanh toán & Template phiếu HTML**: Tự tổng hợp từ lịch hoặc điền Form nhanh, xem trước trực tiếp, **Tải ảnh PNG/JPG (2x)**, **Copy ảnh dán Zalo**, **Tải file HTML**, đánh dấu Đã thu/Chưa thu.
- **Tự động triển khai GitHub Pages** qua `.github/workflows/deploy.yml`.

## Chạy local
```bash
npm install
npm run dev
```

## Deploy lên GitHub Pages (`phamtuan0709`)
```bash
gh auth login
gh repo create phamtuan0709/tuition-calendar --public --source=. --remote=origin --push
gh api -X POST repos/phamtuan0709/tuition-calendar/pages -f build_type=workflow
```
Sau khi GitHub Action `Deploy to GitHub Pages` chạy xong, trang web sẽ có tại:
`https://phamtuan0709.github.io/tuition-calendar/`
