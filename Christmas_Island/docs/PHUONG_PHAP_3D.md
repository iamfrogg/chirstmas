# Nhà và nội thất — phương pháp bản 0.5

Ngày cập nhật: 15/11/2026. Đọc `../YEU_CAU_THIET_KE.md` trước khi làm việc.

## Hướng thiết kế và nguồn

Chalet gỗ châu Âu trong rừng, bảng màu gỗ nâu, đá xám ấm, vải kem, đỏ rượu, xanh rừng. Mặt tiền cân đối quanh cửa vòm; khu ngồi hướng về lò, có hai lối bên và bàn bánh riêng. Kích thước là lựa chọn của dự án, không lấy từ công trình tham khảo.

| Nguồn | Điểm áp dụng |
| --- | --- |
| [GALUCHAT – Alpine Retreat](https://biid.org.uk/alpine-retreat) | Gỗ ốp/xà, đá và thép quanh lò, lò làm trung tâm |
| [Designed by Woulfe – French Alps](https://biid.org.uk/contemporary-ski-chalet-concept-french-alps) | Gỗ, đá, đồng, len; khu sinh hoạt ấm |
| [LGW – Alpine Chalet](https://biid.org.uk/alpine-chalet) | Nhà nghỉ gia đình ưu tiên thoải mái |
| [Balsam Hill – Porch](https://www.balsamhill.com/inspiration/how-to-decorate-porch-christmas) | Cây chậu hai bên cửa, vòng lá đồng bộ, đèn nhiều cao độ, khoảng mở cửa |
| [Balsam Hill – Mantel](https://www.balsamhill.com/inspiration/holiday-mantel-decoration-ideas) | Dây lá, một điểm nhấn trên lò, tất và vải caro, bố trí theo cụm |

Không tải ảnh nghiên cứu vào ứng dụng.

## Cách áp dụng kỹ thuật

- Cửa sổ có khoảng khoét, rèm bên trong, khung/chớp bên ngoài. Tuyết mái liên tục.
- Tất là hình cong đùn có mép may; chăn/rèm là lưới nếp; đệm phồng. Khối cấu kiện chỉ dùng cho đồ vốn có hình dạng đó: tấm gỗ, sách, tủ.
- Máy đĩa than nằm trước đá, bệ đủ sâu. Bàn trà/tủ có va chạm; có lối tới thư và quà.
- Gộp mesh giữ `castShadow`/`receiveShadow`; không làm mất bóng tiếp xúc.
- Three.js r128 dùng `sRGBEncoding` và `outputEncoding`; emissive không thay nguồn chiếu. Đèn đường và lửa có PointLight riêng.
- Đèn cố định và giữ cường độ đã mở. `visible` theo frustum không xóa trạng thái khám phá.
- Rừng chia ô 14 m, kiểm tra bounding sphere toàn bộ tán; bỏ các cụm ngoài tầm nhìn.
- Xoay UV ảnh cành để phù hợp hình học cây chính, giữ 5.760 cụm và thông số đèn/màu.

Nguồn kỹ thuật: [Three.js màu](https://threejs.org/manual/en/color-management.html), [bóng](https://threejs.org/manual/en/shadows.html), [Frustum](https://threejs.org/docs/#api/en/math/Frustum). Hướng dẫn đã tham khảo: [materials](https://github.com/cesartevisual/threejs-skills/blob/main/skills/threejs-materials/SKILL.md), [lighting](https://github.com/cesartevisual/threejs-skills/blob/main/skills/threejs-lighting/SKILL.md), [testing](https://github.com/cesartevisual/threejs-skills/blob/main/skills/threejs-testing/SKILL.md).

## Kiểm chứng và giới hạn

19 test chức năng đạt; hình học nhẹ/chi tiết hợp lệ. Có kiểm tra ánh sáng giữ nguyên, màu tuần lộc, culling, tuyết ngoài nhà, đường tiếp cận và bóng sau gộp. Toàn cảnh trước culling khoảng 2,41/4,73 triệu tam giác; đây không phải FPS hay số luôn được render.

Chưa kiểm chứng GPU vì preview không mở thành công, trình duyệt nhúng hết thời gian chờ. Chưa có bằng chứng màu/ánh sáng cuối, shader, độ mượt điện thoại hoặc mức chân thật. Một số mô hình vẫn thủ tục/kế thừa, chưa sculpt–retopology–bake lại toàn bộ. Không khẳng định đạt AAA hoặc giải quyết hoàn toàn mọi vấn đề thẩm mỹ.

Khi có trình duyệt: xem tám góc `?review=house`, thử 16:9/9:16, đi vào/ra nhà, quay nhìn đường đã qua, thử thư/0–3 quà/đĩa than và đo FPS. Không thay bằng test Node.


## Bản 0.6 — hiệu năng và ảnh tham chiếu mới

- Nguồn kỹ thuật chính thức: https://threejs.org/manual/pages/shadows.html (bóng PointLight có 6 hướng); https://threejs.org/manual/pages/optimize-lots-of-objects.html (gộp mesh giảm lượt vẽ). Triển khai dùng API r128 trong dự án.
- Ánh đèn đường lưu vào thuộc tính đỉnh, chỉ cập nhật khi mở thêm đèn. Đèn động giữ số lượng slot shader cố định qua culling, nguồn di động dùng attachment để giữ đúng vị trí.
- Tượng tuần lộc dùng texture đan và emissive atlas tạo bằng canvas. Đây là vật liệu mô phỏng, không phải scan thực hay mô phỏng truyền sáng thể tích.
- Cổng dùng profile dẹt thuôn và lá có mặt cong/gân; trang trí hai nửa clone phản chiếu. Gộp mesh xử lý đảo winding của phần phản chiếu.
- Xem README-VI.md để biết kết quả đo thực và giới hạn; không trình bày bản này như chất lượng AAA đã đạt.


## v07 — chuyển sang mô hình có nguồn, sửa UV đúng ảnh

Nguồn đã tải và đối chiếu checksum từ API Poly Haven:
- https://polyhaven.com/a/sofa_02
- https://polyhaven.com/a/gothic_coffee_table
- https://polyhaven.com/a/side_table_01
- https://polyhaven.com/a/carrot_cake

Xe: https://sketchfab.com/3d-models/00dfee50afad4153880d3a04d9a040aa — unleasharun, CC BY 4.0; metadata giấy phép được kiểm tra từ Sketchfab API. Bản glb qua https://huggingface.co/datasets/allenai/objaverse . Giữ cả mesh và texture; đổi scale/vị trí, thêm Santa và LED. Không dùng những mẫu low-poly khác tìm được chỉ để lấp chỗ trống.

Ảnh cành nguồn là 2172×724, một cành nằm ngang. Atlas cũ chia hai cột và xoay 90° là sai. v07 dùng UV trọn 0..1 cho mỗi cành, tỉ lệ chiều rộng/chiều dài .47 bằng cây rừng đã được chấp nhận; phân nhánh 6 cành để giữ bề rộng cụm. Tuyết có sẵn trong ảnh; bỏ phép trộn trắng phẳng làm mất chi tiết kim.

Chưa duyệt hình ảnh v07: máy chủ preview và một lượt tải thêm mô hình Santa bị kiểm duyệt tự động dừng do kết nối telemetry Visual Studio phát sinh. Không tự bật/tắt bảo vệ hệ thống hay thử vòng qua chặn. Các bài CPU không thay được kiểm chứng render. Nhà ngoài và Santa/tuần lộc vẫn chưa có mô hình thay đạt mức yêu cầu; không tuyên bố hoàn thiện.
