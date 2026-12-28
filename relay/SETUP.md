# Cập nhật phòng chơi Wolfghost trên trình duyệt

Dùng Worker hiện có `wolfghost-relay`. Không cần tạo Worker, mật khẩu nhóm hoặc khóa TURN mới. Không dán khóa vào GitHub hay vào mã nguồn.

## 1. Kiểm tra Worker

1. Vào [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **wolfghost-relay** → **Settings**.
2. Trong **Variables and Secrets** của **Production**, kiểm tra có ba biến kiểu **Secret** là `GROUP_PASSWORD`, `TURN_KEY_ID`, `TURN_KEY_API_TOKEN`. Giữ nguyên giá trị.
3. `GAME_ORIGIN` là `https://fatcoding3.github.io`. Bản mới dùng giới hạn yêu cầu của Cloudflare. Có thể để nguyên biến cũ `RATE_LIMIT_MODE`.

## 2. Kết nối với GitHub

1. Ngay trong **Settings**, mở **Builds** hoặc **Build** → **Connect**.
2. Chọn **GitHub** và cấp quyền cho kho **FatCoding3/wolfghost**. Có thể chỉ chọn kho này.
3. Thư mục gốc của kho và thư mục `relay` đều có cấu hình triển khai cùng Worker. Chọn nhánh triển khai **main**. Trong phần cấu hình nâng cao điền các mục sau.

| Mục | Giá trị |
|---|---|
| Worker name | `wolfghost-relay` |
| Root directory | `relay` (nếu giao diện đã có dấu / ở đầu, chọn thư mục /relay) |
| Build command | Để trống |
| Deploy command | `npx wrangler deploy` |
| Builds for non-production branches | Tắt nếu không cần bản xem trước |

4. Lưu cấu hình và triển khai. Nếu chưa có lượt chạy, mở **Builds** và chọn chạy bản mới nhất nếu có. Nếu chỉ thấy trạng thái chờ commit, báo lại để đẩy commit kích hoạt sau khi đã kết nối.
5. Kiểm tra nhật ký triển khai. Tệp `relay/wrangler.toml` tự khai báo `ROOMS` (Durable Object `InvitationRoom` dùng SQLite) và `REQUESTS` (giới hạn yêu cầu). Không tạo thủ công các binding hoặc D1. Không chỉ dán nội dung `worker.mjs` vào Edit code vì Worker còn nhập các tệp khác.

Tham khảo [kết nối Worker hiện có](https://developers.cloudflare.com/workers/ci-cd/builds/#connect-an-existing-worker) và [cấu hình bản dựng](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).

## 3. Kiểm tra và phát hành

1. Mở [trang kiểm tra phòng](https://wolfghost-relay.luongdoan000.workers.dev/health). Kết quả mong đợi là `{"protocol":1,"ready":true}`. Trang này chỉ kiểm tra có đủ cấu hình, chưa thử khóa TURN.
2. Giữ nguyên biến GitHub `VITE_RELAY_URL` là `https://wolfghost-relay.luongdoan000.workers.dev/ice`. Khi Worker đã sẵn sàng, chạy [Publish Wolfghost](https://github.com/FatCoding3/wolfghost/actions/workflows/pages.yml) → **Run workflow** → **main** → **Run workflow**. Nếu máy chủ chưa sẵn sàng, bước deploy sẽ bị bỏ qua để giữ bản game cũ.
3. Kiểm tra cả **build** và **deploy** đều thành công. Tải lại [game](https://fatcoding3.github.io/wolfghost/) trên cả hai máy.
4. Dùng Wi-Fi tạo phòng và nhập mật khẩu nhóm khi tạo mã. Đóng cửa sổ mời. Dùng 4G/5G vào phòng bằng mã 6 ký tự. Thử chat và thoại. Khi đang chơi, khách mới sẽ chờ đến khi trở lại sảnh có chỗ trống. Thử đóng tab chủ phòng rồi dùng lại mã cũ để kiểm tra việc thu hồi mã.

Không công khai mã mời. Ai biết mã đều có thể vào mà không cần chủ phòng duyệt. Nếu lộ mã, kết thúc phòng và tạo phòng mới.
