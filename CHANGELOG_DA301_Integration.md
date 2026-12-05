# CHANGELOG – TÍCH HỢP NEXUSBI ↔ AGENT DA301 (ĐỀ 05)

- **Ngày thực hiện:** 2026-12-05
- **Phạm vi:** Giai đoạn 2 (Kết nối tối thiểu trong folder NexusBI) & chuẩn bị Giai đoạn 3 (Kiểm thử tích hợp cục bộ). **Chưa triển khai Production.**
- **Nguyên tắc bảo vệ:** Giữ nguyên hai dự án ở hai thư mục độc lập; không chỉnh sửa `ui/app.js` (8.118 dòng), không chỉnh sửa `ui/payload.js`, không chỉnh sửa `workflow/` hay `skills/` của AI301.

## 1. Sao lưu trước khi chỉnh sửa
- Thư mục sao lưu: `backups/pre_da301_integration_20261205/`
  - `index.html` (38.857 B)
  - `server.py` (43.678 B)
  - `vercel.json` (207 B)

## 2. Danh sách tệp tạo mới & chỉnh sửa trong `Dự án cuối môn AI301/`
| Tệp | Hành động | Nội dung thay đổi |
|---|---|---|
| `api/da301.js` | Tạo mới | Vercel Node.js Serverless Proxy mỏng (0 dependency) chuyển tiếp `/api/da301/*` → `${DA301_API_BASE_URL}/api/v1/*`, gắn `X-API-Key: process.env.DE05_API_KEY` phía server, hỗ trợ JSON, `multipart/form-data` (`bodyParser: false`) và tải nhị phân CSV/PNG/DOCX. |
| `ui/da301_connector.js` | Tạo mới | Module kết nối độc lập nạp sau `app.js`: kiểm tra API Health, kích hoạt Agent DA301 (`historical_2025` async+polling, `custom_csv` multipart, `replay_batch` 2 lần), ánh xạ kết quả thực tế (7 KPI, tách biệt COD `is_fee_revenue: false`, 6 biểu đồ PNG 300 DPI, 3 Insights, 2 Actions, tải artifact theo `run_id`) vào giao diện sẵn có của NexusBI và **bảo toàn kết quả hợp lệ cũ khi gặp HTTP 422**. |
| `ui/index.html` | Sửa 1 dòng | Thêm `<script src="da301_connector.js?v=1"></script>` ngay sau `<script src="app.js?v=30"></script>`. |
| `vercel.json` | Sửa 1 rule | Thêm `{ "source": "/api/da301/(.*)", "destination": "/api/da301?path=$1" }` lên đầu danh sách `rewrites`. |
| `server.py` | Sửa nhẹ | Bổ sung nhánh proxy cục bộ `/api/da301/*` → `DA301_API_BASE_URL/api/v1/*` (mặc định `http://127.0.0.1:8050`, kèm `DE05_API_KEY`, bỏ qua proxy hệ thống Windows) và nâng lên `ThreadingHTTPServer` cho tải đồng thời nhiều biểu đồ PNG. |
| `CHANGELOG_DA301_Integration.md` | Tạo mới | Nhật ký sao lưu và tích hợp. |

## 3. Biến môi trường dự kiến cho Giai đoạn 4 (CHƯA áp dụng lên Production)
- `DA301_API_BASE_URL`: URL HTTPS của dịch vụ DA301 API Adapter trên Render (vd: `https://da301-de05-agent-api.onrender.com`)
- `DE05_API_KEY`: API key bí mật dùng chung giữa Vercel Proxy và dịch vụ DA301 trên Render.
