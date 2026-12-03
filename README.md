# pipsandpartners.github.io — trang hợp tác MIB/IB cùng TMGM (bản Africa)

Trang tĩnh, chỉ tiếng Anh, chạy thẳng trên GitHub Pages, không cần build hay cài gì.

| Trang | Địa chỉ | Nội dung |
|---|---|---|
| Pitch hợp tác | `/` | 13 slide: pháp lý, IB/MIB là gì (sơ đồ dòng tiền), năm dòng thu nhập, tài khoản, ECN Q4, cách tính Q4, lịch tiền về, hoàn swap, ưu đãi cho khách, ưu đãi khác, bắt đầu, quốc gia không hỗ trợ |
| Ưu đãi | `/promotions/` | Mỗi ưu đãi một slide: cách tham gia, điều kiện chính, link chương trình |

## Chạy thử trên máy

```bash
python -m http.server 8765 --bind 127.0.0.1
```

rồi mở http://127.0.0.1:8765 (trang ưu đãi: http://127.0.0.1:8765/promotions/). Mở thẳng `index.html` cũng được.

## Test

```bash
node --test "tests/*.test.js"
```

Chỉ cần Node (không cài thêm gì). Bộ test kiểm tra: bản Africa — người phụ trách, link đăng ký, chỉ tiếng Anh, không kênh liên hệ, không QR, không slide khóa (`africa`), slide IB/MIB là gì (`how`), slide Ưu đãi khác (`slide13`), slide Không hỗ trợ (`khong-ho-tro`), trang ưu đãi (`promotions`), hàm tính trong `calc.js` (`calc-ib`), ngày làm việc (`dates`).

## Điều khiển

| Việc | Cách |
|---|---|
| Chuyển slide | Nút "All slides" trên header, hoặc thanh cuộn |
| Đối tượng MIB / IB | Trong danh sách slide (hàng "Audience"), hoặc `?a=ib` |
| Đăng ký | Nút "Register now" trên header; bìa, slide cuối, footer có nút "Register · Africa" (cùng một link) |
| Trình bày | Nút ▶, phím `P`, hoặc `?present`; `→` `←` chuyển, `N` lời thoại, `F` toàn màn hình, `B` màn đen, `Esc` thoát |
| In ra PDF | Ctrl+P (A4 ngang, mỗi section một trang) |

## Slide 13: Quốc gia không hỗ trợ

Danh sách 29 quốc gia và vùng lãnh thổ TMGM chưa nhận khách, chia theo khu vực, có ô **Check a client's country**. Thêm/bớt nước: sửa `sections["khong-ho-tro"].regions` trong `content.js` (tên + `alias` là tên gọi khác); số trên tiêu đề tự đếm. Sửa xong chạy test `khong-ho-tro` (nó so với danh sách gốc, nên cập nhật `LIST` trong test cùng lúc).

## Trang ưu đãi (`/promotions/`)

- Dữ liệu ở `promotions/promos-data.js` (biến `window.PROMOS`). `from`/`until` là ngày bắt đầu và hết hạn: hết hạn thì tự ẩn. `hidden: true` để ẩn tay (bản Africa ẩn các ưu đãi chỉ dành cho VN, Malaysia, Đông Nam Á). Ưu đãi đã đóng đăng ký nhưng còn hoàn tất dùng nhóm `followup` kèm `regUntil`.
- Slide Ưu đãi khác của trang pitch lấy cùng dữ liệu này (một nguồn), mỗi thẻ dẫn tới đúng ưu đãi: `/promotions/?lang=en#halloween`.
- **Sửa nội dung**: mở `/promotions/?edit` để thử chỉnh và xem trước. Bản sửa chỉ lưu trong trình duyệt của bạn; muốn đưa lên web thì tải bản sao lưu JSON ở "Dữ liệu…" rồi cập nhật `promos-data.js` và đẩy lên GitHub.
- Ảnh bảng của TMGM: `pics: [{ src: "img/xxx.png", alt }]`; chép ảnh vào `promotions/img/`.

## Người phụ trách và link đăng ký

Tên và chức danh ở `presenter` trong `content.js` và `contact` trong `promotions/promos-data.js`. Link đăng ký: `meta.register.global` trong `content.js` và `contact.url` trong `promotions/promos-data.js` (hai chỗ phải giống nhau).

## File

| File | Nội dung |
|---|---|
| `content.js` | Chữ và số của trang pitch |
| `calc.js` | Tính toán: ECN Q4, ưu đãi cho khách, Points |
| `dates.js` | Ngày làm việc, lịch nhận tiền, trạng thái ưu đãi theo ngày |
| `app.js`, `style.css`, `index.html` | Giao diện trang pitch |
| `promotions/` | Trang ưu đãi (`promos.js`, `promos-data.js`, `promos.css`, `promo-art.js`, `icons.js`, `edits*.js` chỉ nạp khi `?edit`) |
| `tests/` | Bộ test |

## Đưa lên GitHub Pages

Repo `PipsAndPartners/pipsandpartners.github.io` (nhánh `main`), Pages phục vụ thẳng từ gốc repo — không có bước build. Trước khi đẩy: `node --test "tests/*.test.js"` phải xanh.

## Ảnh (`img/`)

Thiếu file thì trang hiện khung placeholder ghi tên file cần thêm (huy hiệu giải thưởng thì tự ẩn, chân dung hiện chữ cái đầu). Chỉ dùng ảnh và logo trong phạm vi TMGM cho phép đối tác sử dụng.
