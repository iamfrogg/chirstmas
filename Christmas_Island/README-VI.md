# Một miền Giáng sinh — bản 0.7 (chờ kiểm chứng hình ảnh)

Chạy bằng `node server.mjs`, mở http://127.0.0.1:4173/. Không cần npm install.

**Trạng thái v07:** đã kiểm tra mã, dữ liệu mô hình và hình học; chưa kiểm tra render/FPS trong trình duyệt của bản này. Việc khởi động máy chủ xem thử và tải thêm nhân vật bị dừng bởi kiểm duyệt tự động do một kết nối telemetry Visual Studio ngoài dự kiến. Không xem kết quả render v06 bên dưới là kết quả của v07. Nhân vật Noel, tuần lộc và kiến trúc bên ngoài vẫn cần đánh giá/thay tiếp để đạt ảnh tham chiếu.

Trước mỗi lần sửa phải đọc `YEU_CAU_THIET_KE.md` và `AGENTS.md`.

## Thay đổi trong bản 0.7

- Sửa tận gốc UV cây lớn: bỏ atlas hai cột và phép xoay texture cũ; dùng nguyên ảnh `/images/fir-bough.png` như cây rừng. Mỗi cụm có 6 cành ảnh cong theo đúng tỉ lệ của cành rừng; giữ 5.760 cụm, vị trí đồ trang trí và đèn. Tuyết lấy từ chính ảnh cành, không phủ trắng phẳng che lá. Chưa xác nhận bằng ảnh render độ phủ/độ sáng cuối cùng.
- Thay sofa dựng thủ công bằng mô hình sofa da/chạm gỗ, bàn trà bằng bàn gỗ chạm, bàn thư bằng mô hình gỗ có texture và bánh giữa bàn bằng mô hình scan. Bốn tài nguyên CC0 từ Poly Haven, giữ normal/roughness/AO và texture 2K. Chỉnh va chạm theo kích thước mới, giữ đường tới thư/máy đĩa/quà.
- Thay toàn bộ thành xe trượt, thanh trượt, túi và đống quà trên xe bằng **Santa Claus's Sleigh** của **unleasharun**, CC BY 4.0. Giữ đội 9 tuần lộc và lịch bay mỗi 5 phút. Bỏ 12 hộp quà dài xếp lặp phía sau xe. Nhân vật Santa trên xe hiện vẫn là mô hình thủ công cũ, chưa được thay bằng mô hình đạt yêu cầu.
- Tất cả mô hình/texture được đóng gói local; không tải từ nhà cung cấp trong lúc chơi. Thông tin tác giả, giấy phép, nguồn và SHA-256 nằm trong `public/models/credits.json` và `CREDITS.md`. Cài đặt có liên kết tác giả.
- Tổng hình học CPU mức thấp: 1.782.884 tam giác, 2.609 mesh trước gộp; mức cao: 2.932.346 tam giác. Đây là toàn cảnh, **không phải số lượt vẽ/FPS**. Cây lớn giảm từ 506.880 xuống 207.360 tam giác, giữ số cụm cành. Số Light vẫn là 9.

## Lịch sử bản 0.6 (không phải kiểm chứng v07)



- Cổng bỏ các hàng xoắn/oval lặp lại: nét sắt dẹt thuôn, đầu lá có gân, nơ vải uốn. Hai bên lá, quả, đèn phản chiếu từ cùng mẫu để không lệch.
- 9 tuần lộc chuyển thành tượng đan vàng nâu, có bản đồ phát sáng bên trong thân. Sửa chỗ thắt khớp chân, làm sừng ngắn và dày hơn. Noel đỏ–trắng, sửa lỗi dùng texture bao bố nâu khiến viền lông vàng; xe đỏ viền LED vàng theo mép thật.
- Bỏ 20 đèn đường thời gian thực. Ánh sáng cố định được cộng vào bề mặt khi khám phá, giữ nguyên khi quay lại. Tổng số Light trong cảnh giảm từ 35 xuống 9.
- Giữ số đèn trong shader ổn định qua các vùng để tránh biên dịch lại khi culling. Gộp cụm tượng tĩnh; giữ mật độ 5.760 cụm cành thông, giảm phần cành chồng khuất và tessellation đèn nhỏ.
- Tự động mặc định mức nhẹ trên cả máy tính. Độ phân giải thích ứng 0,65–1,0 ở mức nhẹ; không bớt cây khi FPS thấp. Mức cao vẫn có thể chọn ở cài đặt.
- Bỏ bóng trăng toàn đảo mỗi khung hình; bóng lửa mức cao cập nhật khi cần. Bỏ cảnh ngoài nhà khỏi lượt vẽ khi bị tường sau che kín; vẫn vẽ khi nhìn về cửa/cửa sổ phía trước.
- Lửa chiếu tập trung, giảm ánh sáng tràn trắng khắp phòng. Di chuyển chia bước nhỏ, giữ tốc độ ở 10/60 FPS và tránh xuyên đồ khi khựng.
- Chế độ kiểm chứng có nút **Chơi từ đây** để bỏ khóa camera. Chơi bình thường bằng URL không có `review`.

## Lịch sử bản 0.5 (một phần đã thay ở v07)


- Nhà chalet: cửa vòm, hai chậu thông cân đối, cửa sổ/ô gác mái có khoảng khoét, khung sâu, chớp gỗ và rèm. Có xà gỗ, mái tuyết và đèn hiên khung sắt.
- Khu ngồi quanh lò đá: sofa vải kem, gối đỏ rượu/xanh rừng, chăn caro rủ, thảm dệt có tua, bàn trà và tách, tủ thấp sát tường. Giữ lối đi hai bên.
- Lò có phần đá phía trên, vòng lá, tất may liền, giỏ lửa sắt, củi và dụng cụ. Máy đĩa than đặt trên bệ sâu hơn, không xuyên đá. Thư trên bàn cạnh sofa; quà theo số ảnh.
- Bàn bánh có bánh phủ kem, bánh quy và bánh sao. Nến có chân đỡ đúng cao độ.
- Sửa mất bóng sau gộp mesh. Thêm va chạm bàn trà/tủ, kiểm tra đường tới thư, quà và máy đĩa than.
- Bỏ cây trụi lá; 8 cây thông phủ tuyết quấn đèn. Giữ chất liệu cành rừng đã được chấp nhận.
- Cây thông chính dùng cùng ảnh cành với rừng; giữ 5.760 cụm cành, bố trí tán/đồ trang trí/đèn và thông số màu/phát sáng. Cành có tuyết cùng hiệu ứng tuyết trên mặt hướng lên.
- Giữ đội 9 tuần lộc, xe và quà; vật liệu đã được thay bằng yêu cầu mới ở bản 0.6.
- Đèn đường cố định, giữ trạng thái đã sáng. Culling tách biệt với trạng thái khám phá; rừng chia ô để bỏ lượt vẽ ngoài tầm nhìn.
- Tuyết tăng lên 2.000/4.600 hạt, tập trung trong vùng 44 m quanh camera, không lọt mái nhà.

Giữ các chức năng: đường hai nhánh đối xứng, vòm dừng trước cây thông, 5 người tuyết bên trái, Noel mỗi 5 phút, hướng dẫn ẩn sau lần đi đầu tiên, nhạc chỉ nghe trong nhà.

Nếu đang mở bản cũ, dừng server cũ bằng Ctrl+C, chạy bản mới rồi tải lại trang bằng Ctrl+F5. Để giữ các mã đã tạo local, sao chép thư mục `data` từ bản cũ sang bản mới khi cả hai server đều đã dừng. Gói tải xuống không chứa dữ liệu quà của bạn.

## Chạy trên máy

Cần Node.js 22.13 trở lên, khuyến nghị bản LTS còn được hỗ trợ. Giải nén, mở Terminal tại thư mục chứa `package.json`, chạy:

```powershell
node server.mjs
```

Mở **http://127.0.0.1:4173**. Không mở `index.html` bằng cách nhấp đúp. Không cần `npm install` để chạy bản local. Giữ Terminal mở; Ctrl+C để dừng. Có thể dùng `start.ps1` nếu máy cho phép chạy PowerShell script.

Máy chủ lưu mã, ảnh và thư vào `data/christmas.sqlite`. Dữ liệu còn sau khi khởi động lại. Mã trên máy local chỉ dùng được khi truy cập đúng máy chủ đó; chưa tự đồng bộ lên Internet.

## Trải nghiệm

- Trang đầu: nhập mã hoặc tạo món quà; có nút dạo thử không cần mã.
- Tạo quà: tên người gửi/nhận, thư tối đa 5.000 ký tự, 0–3 ảnh. Chọn tệp, kéo thả hoặc Ctrl+V; ảnh được thu nhỏ trước khi gửi.
- Mã có 20 ký tự, hết hạn sau 30 ngày. Người có mã hoặc liên kết có thể đọc quà.
- Chạm màn hình đen → máy tự đưa đến cổng → E mở cổng → pháo hoa → đi theo mũi tên. Ánh đèn mở dần và giữ sáng khi quay lại.
- Đi theo một trong hai nhánh quanh cây thông để tới nhà. Đứng gần và nhìn về cửa, lá thư, hộp quà hoặc máy đĩa than rồi nhấn E khi hiện lời nhắc.
- Ông già Noel xuất hiện mỗi 300 giây kể từ lúc mở cổng, mỗi chuyến khoảng 32 giây. Thời gian tạm dừng khi tab bị ẩn.

| Điều khiển | Thao tác |
| --- | --- |
| Di chuyển | W/A/S/D hoặc phím mũi tên |
| Nhìn quanh | Giữ và kéo chuột; F để khóa con trỏ, Esc để thoát |
| Đi nhanh | Giữ Shift trái |
| Tương tác | E hoặc nút hiện trên màn hình |
| Điện thoại | Joystick bên trái; vuốt bên phải; chạm nút tương tác |
| Cài đặt | Bánh răng ở trang đầu; mức nhẹ/chi tiết, giảm rung/chớp, tắt âm |

## Thêm âm nhạc của bạn

Đặt MP3, WAV, OGG hoặc M4A vào `public/audio/music/`. Tên bài hiển thị theo tên file, bỏ đuôi mở rộng. Ví dụ `Đêm Giáng sinh.mp3` hiển thị “Đêm Giáng sinh”. Đóng rồi mở lại máy đĩa than để tải danh sách mới trên server local.

Chọn bài, kéo kim vào đĩa hoặc nhấn nút kim/Phát. Ra khỏi nhà âm lượng về 0; quay vào nghe tiếp. Trình duyệt có thể yêu cầu thao tác chạm trước khi cho phép phát âm thanh.

Đặt hiệu ứng vào `public/audio/sfx/` với các tên sau (có thể thay đuôi bằng định dạng được hỗ trợ):

| Tên file | Công dụng |
| --- | --- |
| `santa-laugh.mp3` | Tiếng cười khi Noel xuất hiện |
| `santa-music.mp3` | Nhạc trong chuyến bay |
| `door.mp3` | Mở cổng/cửa |
| `fireworks.mp3` | Pháo hoa khi qua cổng |
| `fireplace.mp3` | Lửa cháy trong nhà |

**Gói này chưa kèm nhạc hoặc tiếng cười thu âm.** Dùng các bản nhạc bạn có quyền sử dụng. Sau khi thêm nhạc để đưa lên hosting, chạy `npm run build` rồi triển khai lại; hosting dùng danh sách được tạo lúc build.

## Đưa lên Internet bằng Cloudflare Workers và D1

Đã chuẩn bị mã Worker và migration; **chưa triển khai**, chưa có URL công khai. Cần tài khoản Cloudflare của bạn và Internet. Mã dùng tài nguyên miễn phí nhưng vẫn chịu hạn mức của nhà cung cấp; không tự nâng cấp gói trả phí.

```powershell
npx wrangler login
npx wrangler d1 create christmas-gifts
```

Điền `database_id` vừa nhận vào chỗ `REPLACE_WITH_YOUR_D1_DATABASE_ID` trong `wrangler.jsonc`, rồi chạy:

```powershell
npm run build
npx wrangler d1 migrations apply christmas-gifts --remote
npx wrangler deploy
```

Dùng URL HTTPS được trả về để tạo và chia sẻ mã giữa các thiết bị. SQLite local và D1 online là hai kho dữ liệu riêng. Không tải `data/` lên thư mục public.

Worker dùng cron 15 phút để xóa dữ liệu hết hạn; mã hết hạn bị từ chối ngay cả trước lượt dọn. Giới hạn ứng dụng: 20 quà/địa chỉ IP/ngày và khoảng 350 quà còn hạn trên D1 để hạn chế dung lượng. Cron và hạn mức phải được kiểm tra sau triển khai. Mỗi tệp nhạc trên Workers Static Assets phải trong giới hạn kích thước của nhà cung cấp.

Tài liệu: https://developers.cloudflare.com/workers/static-assets/ · https://developers.cloudflare.com/d1/get-started/ · https://developers.cloudflare.com/d1/reference/migrations/

## Kiểm thử và kiểm chứng

```powershell
npm test
npm run test:scene
$env:SCENE_QUALITY='high'
npm run test:scene
```

**v07:** 23/23 kiểm thử chức năng và tính toàn vẹn tài nguyên đạt. Các bài glTF kiểm tra file thật; phần giải mã ảnh/GPU của bài scene vẫn là mock.  Kiểm tra scene ở `low` và `high` đạt: cổng đối xứng, đèn đã mở không giảm khi quay lại, culling rừng, 9 tuần lộc, tuyết ngoài nhà, đường đến thư/đĩa/quà và khung cổng ngang/dọc.

**Chỉ ở v06:** Đã mở trình duyệt thật ở 1280×720, xem cổng, đường, tuần lộc, xe Noel, nội thất; thử phím E, W và hướng dẫn tự ẩn. Có mẫu ổn định 54–60 FPS, nhưng đã thấy khựng ở lần đầu tải/chuyển cảnh. Sau tối ưu đèn ổn định, mẫu chuyển nhà → vườn là 59 FPS ở DPR 0,65; đây không phải benchmark dài hạn hay bảo đảm FPS cho máy khác. Chưa thử trực tiếp điện thoại và chưa có file nhạc để kiểm âm thanh.

**Số liệu v06, chưa đo lại ở v07:** Góc trong nhà nhìn về lò: 88 lượt vẽ, 153.640 tam giác thay vì 170 lượt/1.310.709 tam giác trước khi bỏ phần cảnh bị tường che. Tổng hình học mức cao: 3.550.200 tam giác (trước đây 4.734.364), đây là tổng toàn cảnh chứ không phải lượng nhìn thấy mỗi khung.

Mở `/?review=gate`, `/?review=deer` hoặc `/?review=inside` để xem các góc. Chọn **Chơi từ đây** để di chuyển, hoặc mở `/` để trải nghiệm từ đầu. Thanh thống kê chỉ có trong chế độ kiểm chứng.

## Mã nguồn và tài nguyên

- `public/models/`, `public/scene/models.js`, `GLTFLoader.js`: mô hình có giấy phép và bộ nạp local.
- `public/scene/chalet.js`, `interior.js`: nhà, nội thất, tuyết và ánh sáng.
- `public/scene/forest.js`: đường, đèn cố định, tượng, culling rừng.
- `public/scene/detail.js`, `craft.js`, `batch.js`: vật liệu, hình học, gộp mesh.
- `public/scene/tree.js`, `santa.js`: cây thông và chuyến bay Noel.
- `public/scene/engine.js`: điều khiển, va chạm, tương tác.
- `public/review.js`: góc kiểm chứng.
- `public/app.js`, `style.css`, `index.html`: giao diện tiếng Việt.
- `public/audio/`: nhạc/hiệu ứng.
- `server.mjs`, `lib/`, `worker/`, `migrations/`: dữ liệu và máy chủ.
- `docs/PHUONG_PHAP_3D.md`: nguồn tham khảo và giới hạn.

Three.js r128 có giấy phép MIT tại `public/scene/THREE-LICENSE.txt`. Ảnh nền và ảnh cành/gỗ được tạo riêng, không phải bộ scan PBR đo thực. Không đóng gói ảnh tham khảo của tác giả khác. Các mô hình mới có nguồn và giấy phép cụ thể tại `public/models/CREDITS.md`; khi phân phối phải giữ attribution cho xe trượt CC BY 4.0.
