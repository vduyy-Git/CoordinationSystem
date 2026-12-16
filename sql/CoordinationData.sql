-- Xóa toàn bộ dữ liệu cũ, reset ID về 1 và khởi tạo lại dữ liệu thực tế tại TP. Đà Nẵng (PostgreSQL / Supabase).
-- Tất cả tài khoản đều dùng email @gmail.com và mật khẩu mặc định: DemoPass123!
-- Chạy sql/Coordination.sql trước khi chạy file này.

TRUNCATE TABLE
    attachments,
    supply_movements,
    collection_points,
    service_registrations,
    social_services,
    allocation_items,
    allocations,
    request_items,
    assistance_requests,
    donation_images,
    donation_items,
    donations,
    items,
    units,
    categories,
    user_roles,
    roles,
    users
RESTART IDENTITY CASCADE;

-- 1. Vai trò hệ thống
INSERT INTO roles (role_name, description)
VALUES
    ('USER', 'Người dân / Mạnh thường quân'),
    ('ADMIN', 'Quản trị viên hệ thống'),
    ('COORDINATOR', 'Cán bộ điều phối cứu trợ');

-- 2. Đơn vị tính
INSERT INTO units (unit_name, symbol)
VALUES
    ('Thùng', 'thùng'),
    ('Kilogram', 'kg'),
    ('Cái', 'cái'),
    ('Hộp', 'hộp'),
    ('Chai', 'chai'),
    ('Bộ', 'bộ'),
    ('Lít', 'lít'),
    ('Chiếc', 'chiếc'),
    ('Gói', 'gói');

-- 3. Danh mục vật tư
INSERT INTO categories (name, description)
VALUES
    ('Lương thực & Thực phẩm khô', 'Gạo tẻ, mì ăn liền, lương khô, sữa hộp dự trữ phòng chống thiên tai'),
    ('Nước sạch & Đồ uống', 'Nước uống đóng chai, bình nước 20 lít và viên khử khuẩn nước Aquatabs'),
    ('Y tế & Sơ cấp cứu', 'Túi thuốc gia đình, bông băng, thuốc hạ sốt, dung dịch sát khuẩn'),
    ('Thiết bị cứu hộ & Ánh sáng', 'Áo phao, đèn pin sạc, máy bơm thoát nước, bạt che mưa'),
    ('Đồ dùng sinh hoạt & An sinh', 'Chăn màn, áo mưa, quần áo ấm, sách vở học sinh');

-- 4. Danh mục vật tư cứu trợ
INSERT INTO items (category_id, unit_id, name, description)
SELECT c.id, u.id, seed.name, seed.description
FROM (VALUES
    ('Gạo trắng ST25 (bao 25kg)', 'Gạo dẻo đóng bao chống ẩm, cấp phát cho hộ dân vùng ngập lụt', 'Lương thực & Thực phẩm khô', 'kg'),
    ('Mì ăn liền Hảo Hảo (thùng 30 gói)', 'Mì tôm đóng thùng tiện dụng khi mất điện, chia cắt giao thông', 'Lương thực & Thực phẩm khô', 'thùng'),
    ('Nước khoáng La Vie 500ml (thùng 24 chai)', 'Nước uống tinh khiết phục vụ vùng ngập úng, nhiễm mặn', 'Nước sạch & Đồ uống', 'chai'),
    ('Áo phao cứu sinh tiêu chuẩn', 'Áo phao xốp có còi báo hiệu, phản quang ban đêm', 'Thiết bị cứu hộ & Ánh sáng', 'cái'),
    ('Túi thuốc sơ cấp cứu gia đình', 'Gồm băng gạc, cồn sát khuẩn, hạ sốt, oresol và dầu gió', 'Y tế & Sơ cấp cứu', 'bộ'),
    ('Máy bơm chìm hút nước ngập', 'Máy bơm công suất lớn hỗ trợ tiêu úng tại các kiệt, hẻm trũng', 'Thiết bị cứu hộ & Ánh sáng', 'chiếc'),
    ('Đèn pin LED đội đầu chống nước', 'Đèn pin sạc dự phòng phục vụ cứu nạn và sinh hoạt khi mất điện', 'Thiết bị cứu hộ & Ánh sáng', 'cái'),
    ('Chăn bông giữ nhiệt mùa mưa bão', 'Chăn ấm đóng túi hút chân không cấp phát cho người già và trẻ nhỏ', 'Đồ dùng sinh hoạt & An sinh', 'cái'),
    ('Bạt xanh cam che mưa (4m x 6m)', 'Bạt chống thấm hỗ trợ che chắn tạm thời cho nhà bị tốc mái', 'Thiết bị cứu hộ & Ánh sáng', 'chiếc')
) AS seed(name, description, category_name, unit_symbol)
JOIN categories c ON c.name = seed.category_name
JOIN units u ON u.symbol = seed.unit_symbol;

-- 5. Tài khoản quản trị, điều phối viên, mạnh thường quân và người dân Đà Nẵng (tất cả @gmail.com)
INSERT INTO users (full_name, email, password, phone, citizen_id, birth_date, address, ward, beneficiary_group, situation_description, status)
SELECT
    seed.full_name,
    seed.email,
    '$2a$10$918AlOSAbceZRDUuOR7XDOK93g2aQTq3TDV47uYpcQlt5ySTdnpLe',
    seed.phone,
    seed.citizen_id,
    seed.birth_date::date,
    seed.address,
    seed.ward,
    seed.beneficiary_group,
    seed.situation_description,
    seed.status
FROM (VALUES
    ('Nguyễn Văn Duy', 'duy.admin.danang@gmail.com', '0905112233', '048088001122', '1988-05-14', '24 Bạch Đằng, Phường Thạch Thang, Quận Hải Châu, TP. Đà Nẵng', 'Phường Thạch Thang', NULL, NULL, 'ACTIVE'),
    ('Trần Văn Bình', 'binh.dieuphoi.danang@gmail.com', '0905482719', '048085003412', '1985-09-20', '486 Lê Văn Hiến, Phường Khuê Mỹ, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Khuê Mỹ', NULL, NULL, 'ACTIVE'),
    ('Trần Quốc An', 'an.dieuphoi.hoahai@gmail.com', '0905774120', '048087006541', '1987-08-12', 'UBND Phường Hòa Hải, Đường Trường Sa, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Hòa Hải', NULL, NULL, 'ACTIVE'),
    ('CLB Thiện Nguyện Sông Hàn', 'clbsonghan.thiennguyen@gmail.com', '0913405821', NULL, NULL, '118 Hoàng Diệu, Phường Hải Châu 2, Quận Hải Châu, TP. Đà Nẵng', 'Phường Hải Châu 2', NULL, NULL, 'ACTIVE'),
    ('Công ty TNHH MTV Hậu Cần Miền Trung', 'haucan.mientrung@gmail.com', '02363829100', NULL, NULL, '312 Cách Mạng Tháng 8, Phường Hòa Thọ Đông, Quận Cẩm Lệ, TP. Đà Nẵng', 'Phường Hòa Thọ Đông', NULL, NULL, 'ACTIVE'),
    ('Lê Thị Hoa', 'hoa.le.khuemy@gmail.com', '0935618204', '048190004518', '1990-01-15', 'K124/8 Lê Văn Hiến, Tổ 12, Phường Khuê Mỹ, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Khuê Mỹ', 'Hộ gia đình khó khăn', 'Nhà ở khu vực trũng thấp ven sông, có hai con nhỏ đang học tiểu học.', 'ACTIVE'),
    ('Trần Văn Hiếu', 'hieu.tran.hoahai@gmail.com', '0905234891', '048052001984', '1952-04-18', 'K12/5 Nguyễn Duy Trinh, Tổ 3, Phường Hòa Hải, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Hòa Hải', 'Người cao tuổi', 'Sống một mình, đi lại khó khăn, cần hỗ trợ lương thực và thuốc huyết áp khi mưa bão.', 'ACTIVE'),
    ('Lê Thị Hồng', 'hong.le.khuemy@gmail.com', '0935781209', '048168002741', '1968-09-02', '45/12 Lê Văn Hiến, Tổ 5, Phường Khuê Mỹ, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Khuê Mỹ', 'Người khuyết tật', 'Khuyết tật vận động, thu nhập từ bán vé số bị gián đoạn khi ngập lụt.', 'ACTIVE'),
    ('Phạm Thị Thu Hà', 'ha.pham.hoaquy@gmail.com', '0982341567', '048189005623', '1989-03-11', '8 Trần Đại Nghĩa, Tổ 2, Phường Hòa Quý, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Hòa Quý', 'Trẻ em có hoàn cảnh khó khăn', 'Gia đình có hai cháu nhỏ bị ngập sách vở, đồ dùng học tập sau đợt mưa lớn.', 'ACTIVE'),
    ('Bùi Thị Lan', 'lan.bui.myan@gmail.com', '0905918273', '048195006319', '1995-07-26', 'K21/4 Châu Thị Vĩnh Tế, Tổ 4, Phường Mỹ An, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Mỹ An', 'Phụ nữ mang thai', 'Đang mang thai tháng thứ bảy, chồng đi làm xa, cần hỗ trợ y tế và nước sạch.', 'ACTIVE'),
    ('Nguyễn Văn Hùng', 'hung.nguyen.myan@gmail.com', '0914209384', '048081007412', '1981-12-05', '6/3 Lê Quang Đạo, Tổ 1, Phường Mỹ An, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Mỹ An', 'Hộ nghèo', 'Làm phụ hồ thời vụ, mưa bão kéo dài mất thu nhập, nuôi bốn nhân khẩu.', 'ACTIVE'),
    ('Võ Thị Mai', 'mai.vo.hoahai@gmail.com', '0905663218', '048148008190', '1948-01-30', '19 Non Nước, Tổ 7, Phường Hòa Hải, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Hòa Hải', 'Người cao tuổi', 'Tuổi cao sức yếu, nhà cấp 4 gần biển cần áo phao và nước uống dự phòng.', 'ACTIVE'),
    ('Đặng Minh Khang', 'khang.dang.hoaquy@gmail.com', '0932445198', '048078009215', '1978-11-14', '72 Trần Hưng Đạo, Tổ 6, Phường Hòa Quý, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Hòa Quý', 'Hộ gia đình khó khăn', 'Khu vực ven sông Cổ Cò thường xuyên ngập sâu, cần lương thực dự trữ.', 'ACTIVE'),
    ('Hoàng Thị Cúc', 'cuc.hoang.hoaquy@gmail.com', '0977812340', '048174003811', '1974-06-09', '5 Mai Đăng Chơn, Tổ 8, Phường Hòa Quý, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Hòa Quý', 'Hộ cận nghèo', 'Nhà bị tốc một phần mái tôn sau gió lốc, cần bạt che và mì tôm.', 'ACTIVE'),
    ('Phan Văn Tâm', 'tam.phan.khuemy@gmail.com', '0905319472', '048060004920', '1960-02-21', '31 Lê Văn Hiến, Tổ 9, Phường Khuê Mỹ, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Phường Khuê Mỹ', 'Hộ gia đình khó khăn', 'Đang điều trị bệnh mãn tính, cần hỗ trợ gạo và thuốc cơ bản.', 'LOCKED')
) AS seed(full_name, email, phone, citizen_id, birth_date, address, ward, beneficiary_group, situation_description, status);

INSERT INTO user_roles (user_id, role_id, assigned_by)
SELECT u.id, r.id, NULL
FROM users u
JOIN roles r ON r.role_name = 'ADMIN'
WHERE u.email = 'duy.admin.danang@gmail.com';

INSERT INTO user_roles (user_id, role_id, assigned_by)
SELECT u.id, r.id, (SELECT id FROM users WHERE email = 'duy.admin.danang@gmail.com' LIMIT 1)
FROM (VALUES
    ('binh.dieuphoi.danang@gmail.com', 'COORDINATOR'),
    ('an.dieuphoi.hoahai@gmail.com', 'COORDINATOR'),
    ('clbsonghan.thiennguyen@gmail.com', 'USER'),
    ('haucan.mientrung@gmail.com', 'USER'),
    ('hoa.le.khuemy@gmail.com', 'USER'),
    ('hieu.tran.hoahai@gmail.com', 'USER'),
    ('hong.le.khuemy@gmail.com', 'USER'),
    ('ha.pham.hoaquy@gmail.com', 'USER'),
    ('lan.bui.myan@gmail.com', 'USER'),
    ('hung.nguyen.myan@gmail.com', 'USER'),
    ('mai.vo.hoahai@gmail.com', 'USER'),
    ('khang.dang.hoaquy@gmail.com', 'USER'),
    ('cuc.hoang.hoaquy@gmail.com', 'USER'),
    ('tam.phan.khuemy@gmail.com', 'USER')
) AS seed(email, role_name)
JOIN users u ON u.email = seed.email
JOIN roles r ON r.role_name = seed.role_name;

-- 6. Điểm tiếp nhận cứu trợ tại Đà Nẵng
INSERT INTO collection_points (name, address, contact_person, phone, start_date, status)
VALUES
    ('UBND Quận Ngũ Hành Sơn — Trung Tâm Điều Phối Khẩn Cấp', '486 Lê Văn Hiến, Phường Khuê Mỹ, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Trần Văn Bình', '02363847234', CURRENT_DATE, 'ACTIVE'),
    ('Kho Lương Thực Di Tích K20', 'Khu Di tích K20, Phường Khuê Mỹ, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Nguyễn Văn An', '0905123456', CURRENT_DATE, 'ACTIVE'),
    ('Trạm Y Tế Phường Mỹ An', 'Đường Châu Thị Vĩnh Tế, Phường Mỹ An, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'BS. Nguyễn Thị Minh', '02363847115', CURRENT_DATE, 'ACTIVE'),
    ('Điểm Tránh Trú Bão Ven Sông Hòa Quý', 'Đường Võ Chí Công, Phường Hòa Quý, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Lê Tấn Lực', '0913987654', CURRENT_DATE, 'ACTIVE'),
    ('Trạm Ca-nô Cứu Nạn Non Nước — Hòa Hải', 'Đường Trường Sa, Phường Hòa Hải, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'Đội cứu hộ Non Nước', '0905678901', CURRENT_DATE, 'ACTIVE'),
    ('Điểm Tiếp Nhận Nhà Văn Hóa Thạch Thang', '15 Lý Tự Trọng, Phường Thạch Thang, Quận Hải Châu, TP. Đà Nẵng', 'Phạm Quốc Bảo', '02363821456', CURRENT_DATE, 'ACTIVE'),
    ('Kho Dự Phòng Phường An Hải Bắc', '92 Ngô Quyền, Phường An Hải Bắc, Quận Sơn Trà, TP. Đà Nẵng', 'Võ Minh Tuấn', '0905442189', CURRENT_DATE, 'ACTIVE');

-- 7. Quy trình khép kín thực tế (Quyên góp -> Yêu cầu -> Phân bổ -> Bàn giao tại điểm tập kết)
INSERT INTO donations (donor_id, donation_code, pickup_address, donation_type, note, status, approved_by, approved_at)
VALUES (
    (SELECT id FROM users WHERE email = 'clbsonghan.thiennguyen@gmail.com' LIMIT 1),
    'DN-DN-2026-001',
    '118 Hoàng Diệu, Phường Hải Châu 2, Quận Hải Châu, TP. Đà Nẵng',
    'DONATED',
    'CLB Thiện Nguyện Sông Hàn ủng hộ 100 kg Gạo trắng ST25 cho bà con vùng ngập Phường Khuê Mỹ',
    'APPROVED',
    (SELECT id FROM users WHERE email = 'binh.dieuphoi.danang@gmail.com' LIMIT 1),
    CURRENT_TIMESTAMP - INTERVAL '1 day'
);

INSERT INTO donation_items (donation_id, item_id, offered_quantity, accepted_quantity, reserved_quantity, delivered_quantity, item_condition, status)
SELECT d.id, i.id, 100, 100, 0, 20, 'NEW', 'ACCEPTED'
FROM donations d
JOIN items i ON i.name = 'Gạo trắng ST25 (bao 25kg)'
WHERE d.donation_code = 'DN-DN-2026-001';

INSERT INTO supply_movements (donation_item_id, movement_type, quantity, to_location_type, reference_type, reference_id, created_by)
SELECT
    di.id,
    'ACCEPTED',
    100,
    'AVAILABLE',
    'DONATION',
    d.id,
    (SELECT id FROM users WHERE email = 'binh.dieuphoi.danang@gmail.com' LIMIT 1)
FROM donation_items di
JOIN donations d ON d.id = di.donation_id
WHERE d.donation_code = 'DN-DN-2026-001';

INSERT INTO assistance_requests (recipient_id, request_code, title, description, delivery_address, priority, status, approved_by, approved_at)
VALUES (
    (SELECT id FROM users WHERE email = 'hoa.le.khuemy@gmail.com' LIMIT 1),
    'RQ-DN-2026-001',
    'Hỗ trợ gạo cứu trợ hộ gia đình vùng ngập Khuê Mỹ',
    'Nước sông Hàn dâng cao gây ngập kiệt K124, gia đình có hai cháu nhỏ cần hỗ trợ gạo ăn trong 1 tuần.',
    'K124/8 Lê Văn Hiến, Tổ 12, Phường Khuê Mỹ, Quận Ngũ Hành Sơn, TP. Đà Nẵng',
    'HIGH',
    'COMPLETED',
    (SELECT id FROM users WHERE email = 'binh.dieuphoi.danang@gmail.com' LIMIT 1),
    CURRENT_TIMESTAMP - INTERVAL '18 hours'
);

INSERT INTO request_items (request_id, item_id, requested_quantity, approved_quantity, note)
SELECT r.id, i.id, 20, 20, 'Ưu tiên giao sớm trước giờ triều cường'
FROM assistance_requests r
JOIN items i ON i.name = 'Gạo trắng ST25 (bao 25kg)'
WHERE r.request_code = 'RQ-DN-2026-001';

INSERT INTO allocations (allocation_code, request_id, coordinator_id, status, note)
SELECT
    'AL-DN-2026-001',
    r.id,
    (SELECT id FROM users WHERE email = 'binh.dieuphoi.danang@gmail.com' LIMIT 1),
    'COMPLETED',
    'Xuất kho từ Kho Lương Thực Di Tích K20'
FROM assistance_requests r
WHERE r.request_code = 'RQ-DN-2026-001';

INSERT INTO allocation_items (allocation_id, request_item_id, donation_item_id, quantity)
SELECT al.id, ri.id, di.id, 20
FROM allocations al
JOIN assistance_requests r ON r.id = al.request_id
JOIN request_items ri ON ri.request_id = r.id
JOIN items i ON i.id = ri.item_id AND i.name = 'Gạo trắng ST25 (bao 25kg)'
JOIN donations d ON d.donation_code = 'DN-DN-2026-001'
JOIN donation_items di ON di.donation_id = d.id AND di.item_id = i.id
WHERE al.allocation_code = 'AL-DN-2026-001';

INSERT INTO supply_movements (donation_item_id, movement_type, quantity, from_location_type, to_location_type, to_location_id, reference_type, reference_id, created_by)
SELECT
    di.id,
    'RESERVED',
    20,
    'AVAILABLE',
    'ALLOCATION',
    al.id,
    'ALLOCATION',
    al.id,
    (SELECT id FROM users WHERE email = 'binh.dieuphoi.danang@gmail.com' LIMIT 1)
FROM allocations al
JOIN allocation_items ai ON ai.allocation_id = al.id
JOIN donation_items di ON di.id = ai.donation_item_id
WHERE al.allocation_code = 'AL-DN-2026-001';

INSERT INTO supply_movements (donation_item_id, movement_type, quantity, from_location_type, from_location_id, to_location_type, to_location_id, reference_type, reference_id, created_by)
SELECT
    di.id,
    'DELIVERED',
    20,
    'ALLOCATION',
    al.id,
    'RECIPIENT',
    (SELECT id FROM users WHERE email = 'hoa.le.khuemy@gmail.com' LIMIT 1),
    'ALLOCATION',
    al.id,
    (SELECT id FROM users WHERE email = 'binh.dieuphoi.danang@gmail.com' LIMIT 1)
FROM allocations al
JOIN allocation_items ai ON ai.allocation_id = al.id
JOIN donation_items di ON di.id = ai.donation_item_id
WHERE al.allocation_code = 'AL-DN-2026-001';

-- 8. Các lượt quyên góp đang chờ duyệt & đã duyệt vào kho
INSERT INTO donations (donor_id, donation_code, pickup_address, donation_type, note, status, approved_by, approved_at)
SELECT
    (SELECT id FROM users WHERE email = seed.donor_email LIMIT 1),
    seed.donation_code,
    seed.pickup_address,
    seed.donation_type,
    seed.note,
    seed.status,
    CASE WHEN seed.status = 'APPROVED' THEN (SELECT id FROM users WHERE email = 'binh.dieuphoi.danang@gmail.com' LIMIT 1) ELSE NULL END,
    CASE WHEN seed.status = 'APPROVED' THEN CURRENT_TIMESTAMP - INTERVAL '6 hours' ELSE NULL END
FROM (VALUES
    ('DN-DN-2026-002', 'clbsonghan.thiennguyen@gmail.com', '118 Hoàng Diệu, Quận Hải Châu, TP. Đà Nẵng', 'DONATED', 'Ủng hộ 80 thùng nước khoáng La Vie 500ml cho các hộ ngập nước Hòa Quý', 'PENDING'),
    ('DN-DN-2026-003', 'haucan.mientrung@gmail.com', '312 Cách Mạng Tháng 8, Quận Cẩm Lệ, TP. Đà Nẵng', 'SPONSORED', 'Công ty Hậu Cần Miền Trung tài trợ gạo ST25 và nước uống bổ sung kho Quận Ngũ Hành Sơn', 'APPROVED'),
    ('DN-DN-2026-004', 'haucan.mientrung@gmail.com', 'Trạm Y Tế Phường Mỹ An, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'PROVIDED', 'Cung ứng bổ sung 15 bộ túi thuốc sơ cấp cứu và 20 chiếc áo phao cứu sinh', 'PENDING')
) AS seed(donation_code, donor_email, pickup_address, donation_type, note, status);

INSERT INTO donation_items (donation_id, item_id, offered_quantity, accepted_quantity, reserved_quantity, delivered_quantity, item_condition, status)
SELECT
    donation.id,
    item.id,
    seed.offered_quantity,
    seed.accepted_quantity,
    0,
    0,
    'NEW',
    CASE WHEN seed.accepted_quantity > 0 THEN 'ACCEPTED' ELSE 'PENDING' END
FROM (VALUES
    ('DN-DN-2026-002', 'Nước khoáng La Vie 500ml (thùng 24 chai)', 80, 0),
    ('DN-DN-2026-003', 'Gạo trắng ST25 (bao 25kg)', 150, 150),
    ('DN-DN-2026-003', 'Nước khoáng La Vie 500ml (thùng 24 chai)', 120, 120),
    ('DN-DN-2026-004', 'Túi thuốc sơ cấp cứu gia đình', 15, 0),
    ('DN-DN-2026-004', 'Áo phao cứu sinh tiêu chuẩn', 20, 0)
) AS seed(donation_code, item_name, offered_quantity, accepted_quantity)
JOIN donations donation ON donation.donation_code = seed.donation_code
JOIN items item ON item.name = seed.item_name;

INSERT INTO supply_movements (donation_item_id, movement_type, quantity, to_location_type, reference_type, reference_id, created_by)
SELECT
    line.id,
    'ACCEPTED',
    line.accepted_quantity,
    'AVAILABLE',
    'DONATION',
    donation.id,
    (SELECT id FROM users WHERE email = 'binh.dieuphoi.danang@gmail.com' LIMIT 1)
FROM donation_items line
JOIN donations donation ON donation.id = line.donation_id
WHERE donation.donation_code = 'DN-DN-2026-003'
  AND line.accepted_quantity > 0;

-- 9. Các yêu cầu cứu trợ từ người dân Đà Nẵng
INSERT INTO assistance_requests (recipient_id, request_code, title, description, delivery_address, priority, status, approved_by, approved_at)
SELECT
    u.id,
    seed.request_code,
    seed.title,
    seed.description,
    seed.delivery_address,
    seed.priority,
    seed.status,
    CASE WHEN seed.status = 'APPROVED' THEN (SELECT id FROM users WHERE email = 'binh.dieuphoi.danang@gmail.com' LIMIT 1) ELSE NULL END,
    CASE WHEN seed.status = 'APPROVED' THEN CURRENT_TIMESTAMP - INTERVAL '4 hours' ELSE NULL END
FROM (VALUES
    ('RQ-DN-2026-002', 'hieu.tran.hoahai@gmail.com', 'Cần nước sạch khẩn cấp cho người cao tuổi', 'Khu dân cư ven biển Hòa Hải mất nước sạch cục bộ sau mưa lớn, ông ở một mình không đi lấy nước được.', 'K12/5 Nguyễn Duy Trinh, Tổ 3, Phường Hòa Hải, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'URGENT', 'PENDING'),
    ('RQ-DN-2026-003', 'hong.le.khuemy@gmail.com', 'Hỗ trợ túi thuốc sơ cứu và lương thực', 'Đường vào nhà bị ngập sâu gần 50cm, cần túi thuốc y tế và mì ăn liền dùng tạm.', '45/12 Lê Văn Hiến, Tổ 5, Phường Khuê Mỹ, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'HIGH', 'PENDING'),
    ('RQ-DN-2026-004', 'ha.pham.hoaquy@gmail.com', 'Hỗ trợ gạo cho gia đình có trẻ nhỏ tại Hòa Quý', 'Nước sông Cổ Cò dâng ngập sân nhà, gia đình chưa thể đi chợ trong 3 ngày qua.', '8 Trần Đại Nghĩa, Tổ 2, Phường Hòa Quý, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'NORMAL', 'APPROVED'),
    ('RQ-DN-2026-005', 'lan.bui.myan@gmail.com', 'Hỗ trợ túi thuốc y tế cho phụ nữ mang thai', 'Thai phụ cần bổ sung thuốc dự phòng và nước uống tinh khiết trong đợt mưa bão.', 'K21/4 Châu Thị Vĩnh Tế, Tổ 4, Phường Mỹ An, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'HIGH', 'APPROVED'),
    ('RQ-DN-2026-006', 'hung.nguyen.myan@gmail.com', 'Cần gạo cứu trợ cho hộ nghèo 4 nhân khẩu', 'Mưa bão kéo dài không đi làm phụ hồ được, gia đình hết lương thực dự trữ.', '6/3 Lê Quang Đạo, Tổ 1, Phường Mỹ An, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'URGENT', 'APPROVED'),
    ('RQ-DN-2026-007', 'mai.vo.hoahai@gmail.com', 'Xin cấp 2 áo phao cứu sinh cho hộ ven biển', 'Bà ở cùng cháu nhỏ gần bãi tắm Non Nước, cần áo phao dự phòng khi có lệnh sơ tán.', '19 Non Nước, Tổ 7, Phường Hòa Hải, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'HIGH', 'PENDING'),
    ('RQ-DN-2026-008', 'khang.dang.hoaquy@gmail.com', 'Xin hỗ trợ gạo dự phòng vùng ngập Cổ Cò', 'Đã nhận hỗ trợ từ tổ dân phố đợt trước nên hồ sơ trùng.', '72 Trần Hưng Đạo, Tổ 6, Phường Hòa Quý, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'NORMAL', 'REJECTED'),
    ('RQ-DN-2026-009', 'cuc.hoang.hoaquy@gmail.com', 'Xin bạt che mái và mì ăn liền', 'Nhà bị gió giật tốc một phần mái tôn phía sau bếp.', '5 Mai Đăng Chơn, Tổ 8, Phường Hòa Quý, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'HIGH', 'PENDING'),
    ('RQ-DN-2026-010', 'tam.phan.khuemy@gmail.com', 'Hỗ trợ gạo cho hộ có người bệnh mãn tính', 'Gia đình đã được người thân tiếp tế nên chủ động hủy yêu cầu.', '31 Lê Văn Hiến, Tổ 9, Phường Khuê Mỹ, Quận Ngũ Hành Sơn, TP. Đà Nẵng', 'NORMAL', 'CANCELLED')
) AS seed(request_code, recipient_email, title, description, delivery_address, priority, status)
JOIN users u ON u.email = seed.recipient_email;

INSERT INTO request_items (request_id, item_id, requested_quantity, approved_quantity, note)
SELECT request.id, item.id, seed.requested_quantity, seed.approved_quantity, seed.note
FROM (VALUES
    ('RQ-DN-2026-002', 'Nước khoáng La Vie 500ml (thùng 24 chai)', 24, 0, 'Giao tại đầu kiệt K12 Nguyễn Duy Trinh'),
    ('RQ-DN-2026-003', 'Túi thuốc sơ cấp cứu gia đình', 2, 0, 'Cần thuốc hạ sốt và băng gạc'),
    ('RQ-DN-2026-003', 'Mì ăn liền Hảo Hảo (thùng 30 gói)', 2, 0, 'Dùng trong 4 ngày ngập lụt'),
    ('RQ-DN-2026-004', 'Gạo trắng ST25 (bao 25kg)', 25, 25, 'Đã duyệt xuất từ Kho K20'),
    ('RQ-DN-2026-005', 'Túi thuốc sơ cấp cứu gia đình', 1, 1, 'Ưu tiên thai phụ'),
    ('RQ-DN-2026-006', 'Gạo trắng ST25 (bao 25kg)', 30, 30, 'Hộ nghèo 4 nhân khẩu'),
    ('RQ-DN-2026-007', 'Áo phao cứu sinh tiêu chuẩn', 2, 0, 'Cỡ người lớn và trẻ em'),
    ('RQ-DN-2026-008', 'Gạo trắng ST25 (bao 25kg)', 10, 0, 'Từ chối do đã nhận hỗ trợ cùng đợt'),
    ('RQ-DN-2026-009', 'Bạt xanh cam che mưa (4m x 6m)', 1, 0, 'Che tạm phần mái tôn bị tốc'),
    ('RQ-DN-2026-009', 'Mì ăn liền Hảo Hảo (thùng 30 gói)', 3, 0, 'Thực phẩm dự phòng'),
    ('RQ-DN-2026-010', 'Gạo trắng ST25 (bao 25kg)', 15, 0, 'Người dân tự hủy yêu cầu')
) AS seed(request_code, item_name, requested_quantity, approved_quantity, note)
JOIN assistance_requests request ON request.request_code = seed.request_code
JOIN items item ON item.name = seed.item_name;

-- 10. Dịch vụ an sinh xã hội tại Đà Nẵng & Đăng ký dịch vụ
INSERT INTO social_services (name, description, service_type, service_area, contact_phone, available_quantity, status)
VALUES
    ('Khám sức khỏe lưu động tại nhà', 'Đoàn bác sĩ Trạm Y Tế Phường Mỹ An khám và phát thuốc cơ bản cho người già, thai phụ.', 'HEALTHCARE', 'Quận Ngũ Hành Sơn', '02363847115', 15, 'ACTIVE'),
    ('Cấp nước sạch dã chiến xe bồn', 'Xe bồn cấp nước sinh hoạt miễn phí tại các điểm ngập úng hoặc mất nước cục bộ.', 'CLEAN_WATER', 'Khuê Mỹ — Hòa Quý', '02363847234', 20, 'ACTIVE'),
    ('Cho mượn máy phát điện dự phòng', 'Hỗ trợ mượn máy phát điện mini cho hộ có người bệnh cần chạy thiết bị y tế khi mất điện.', 'EQUIPMENT', 'TP. Đà Nẵng', '0905123456', 8, 'ACTIVE'),
    ('Dựng lều bạt trú ẩn tạm thời', 'Hỗ trợ dựng bạt, gia cố mái tôn tạm cho hộ có nhà bị hư hỏng do bão lốc.', 'TEMPORARY_SHELTER', 'Hòa Hải — Hòa Quý', '0905123456', 12, 'ACTIVE'),
    ('Hỗ trợ xe lăn & di chuyển khẩn cấp', 'Cấp mượn xe lăn và hỗ trợ sơ tán người khuyết tật đến điểm tránh trú bão an toàn.', 'MOBILITY', 'Quận Ngũ Hành Sơn', '02363847115', 10, 'ACTIVE'),
    ('Hỗ trợ sách vở cho học sinh vùng ngập', 'Cấp bộ sách giáo khoa và cặp sách cho học sinh tiểu học, THCS bị ướt hỏng đồ dùng.', 'EDUCATION', 'Quận Ngũ Hành Sơn', '02363847234', 30, 'ACTIVE');

INSERT INTO service_registrations (service_id, user_id, request_details, status)
SELECT service.id, user_record.id, seed.request_details, 'PENDING'
FROM (VALUES
    ('Khám sức khỏe lưu động tại nhà', 'hieu.tran.hoahai@gmail.com', 'Bác Hiếu 74 tuổi bị cao huyết áp, cần đo huyết áp và cấp thuốc định kỳ tại nhà.'),
    ('Hỗ trợ xe lăn & di chuyển khẩn cấp', 'hong.le.khuemy@gmail.com', 'Cần hỗ trợ phương tiện di chuyển khi có thông báo sơ tán vùng ngập.'),
    ('Hỗ trợ sách vở cho học sinh vùng ngập', 'ha.pham.hoaquy@gmail.com', 'Hai cháu học lớp 3 và lớp 6 tại Trường Tiểu học Phạm Hồng Thái bị ướt hết sách vở.')
) AS seed(service_name, email, request_details)
JOIN social_services service ON service.name = seed.service_name
JOIN users user_record ON user_record.email = seed.email;

-- Kiểm tra danh sách tài khoản vừa tạo
SELECT u.id AS user_id, u.full_name, u.email, u.phone, u.citizen_id, u.ward, u.status, r.role_name
FROM users u
JOIN user_roles ur ON ur.user_id = u.id
JOIN roles r ON r.id = ur.role_id
ORDER BY u.id;
