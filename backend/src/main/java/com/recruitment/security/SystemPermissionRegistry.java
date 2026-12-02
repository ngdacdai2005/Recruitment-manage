package com.recruitment.security;

import java.util.List;

/**
 * Danh mục Module & Quyền chuẩn của hệ thống dùng cho chức năng "Đồng bộ quyền".
 */
public final class SystemPermissionRegistry {

    private SystemPermissionRegistry() {
    }

    public record ModuleDef(String code, String nameVi, String nameEn, String color, int sortOrder) {
    }

    public record PermissionDef(String moduleCode, String code, String nameVi, String nameEn, String description) {
    }

    public static final List<ModuleDef> MODULES = List.of(
            new ModuleDef("dashboard", "Tổng quan", "Dashboard", "indigo", 1),
            new ModuleDef("job", "Yêu cầu tuyển dụng", "Job", "blue", 2),
            new ModuleDef("application", "Hồ sơ ứng tuyển", "Application", "cyan", 3),
            new ModuleDef("candidate", "Ứng viên", "Candidate", "teal", 4),
            new ModuleDef("interview", "Lịch phỏng vấn", "Interview", "purple", 5),
            new ModuleDef("leader_slot", "Thời gian phỏng vấn", "Leader Slot", "violet", 6),
            new ModuleDef("report", "Báo cáo", "Report", "amber", 7),
            new ModuleDef("employee", "Nhân viên", "Employee", "emerald", 8),
            new ModuleDef("department", "Phòng ban", "Department", "sky", 9),
            new ModuleDef("position", "Chức vụ", "Position", "orange", 10),
            new ModuleDef("user", "Người dùng", "User", "slate", 11),
            new ModuleDef("role_group", "Nhóm quyền", "Role Group", "rose", 12),
            new ModuleDef("candidate_portal", "Cổng ứng viên", "Candidate Portal", "pink", 13)
    );

    public static final List<PermissionDef> PERMISSIONS = List.of(
            // Dashboard
            new PermissionDef("dashboard", "dashboard:read", "Xem bảng tổng quan", "Read dashboard", "Xem thống kê tổng quan tuyển dụng"),

            // Job
            new PermissionDef("job", "job:read", "Xem yêu cầu tuyển dụng", "Read jobs", "Xem danh sách và chi tiết yêu cầu tuyển dụng"),
            new PermissionDef("job", "job:create", "Tạo yêu cầu tuyển dụng", "Create job", "Tạo mới yêu cầu tuyển dụng"),
            new PermissionDef("job", "job:update", "Cập nhật yêu cầu tuyển dụng", "Update job", "Chỉnh sửa nội dung yêu cầu tuyển dụng"),
            new PermissionDef("job", "job:approve", "Duyệt / Đổi trạng thái tin", "Approve job status", "Xuất bản, đóng hoặc thay đổi trạng thái yêu cầu tuyển dụng"),
            new PermissionDef("job", "job:delete", "Xóa yêu cầu tuyển dụng", "Delete job", "Xóa yêu cầu tuyển dụng"),

            // Application
            new PermissionDef("application", "application:read", "Xem hồ sơ được phân công", "Read assigned applications", "Xem danh sách hồ sơ được giao thẩm định hoặc phỏng vấn"),
            new PermissionDef("application", "application:read:all", "Xem tất cả hồ sơ ứng tuyển", "Read all applications", "Xem toàn bộ danh sách hồ sơ và Kanban pipeline của công ty"),
            new PermissionDef("application", "application:create", "Thêm hồ sơ thủ công", "Create manual application", "Nhập hồ sơ ứng viên thủ công vào hệ thống"),
            new PermissionDef("application", "application:update_status", "Chuyển trạng thái hồ sơ", "Update application status", "Kéo thả Kanban và cập nhật vòng tuyển dụng"),
            new PermissionDef("application", "application:assign_leader", "Gửi Leader duyệt CV", "Assign leader review", "Chỉ định Leader chuyên môn thẩm định hồ sơ"),
            new PermissionDef("application", "application:leader_review", "Thẩm định CV (Leader)", "Leader review CV", "Duyệt hoặc từ chối CV ở bước thẩm định chuyên môn"),
            new PermissionDef("application", "application:leader_review:any", "Thẩm định CV thay bất kỳ Leader nào", "Leader review any CV", "Duyệt hoặc từ chối CV kể cả khi hồ sơ đã giao cho Leader khác"),
            new PermissionDef("application", "application:send_offer", "Gửi thư mời nhận việc (Offer)", "Send offer", "Chuyển hồ sơ đạt phỏng vấn sang trạng thái gửi Offer"),
            new PermissionDef("application", "application:hire", "Chốt tuyển dụng (Hired)", "Hire candidate", "Xác nhận ứng viên trúng tuyển và tự động tạo hồ sơ nhân sự"),
            new PermissionDef("application", "application:reject", "Từ chối hồ sơ ứng tuyển", "Reject application", "Đánh rớt hồ sơ ứng tuyển ở các vòng xử lý"),
            new PermissionDef("application", "application:delete", "Xóa hồ sơ ứng tuyển", "Delete application", "Xóa hồ sơ ứng tuyển khỏi hệ thống"),

            // Candidate
            new PermissionDef("candidate", "candidate:read", "Xem danh sách ứng viên", "Read candidates", "Xem danh sách hồ sơ ứng viên"),
            new PermissionDef("candidate", "candidate:read:detail", "Xem chi tiết ứng viên", "Read candidate detail", "Xem thông tin CV, kỹ năng và kinh nghiệm chi tiết"),

            // Interview
            new PermissionDef("interview", "interview:read", "Xem lịch phỏng vấn của tôi", "Read my interviews", "Xem danh sách và chi tiết các buổi phỏng vấn được phân công cho mình"),
            new PermissionDef("interview", "interview:read:all", "Xem tất cả lịch phỏng vấn", "Read all interviews", "Xem toàn bộ lịch phỏng vấn của mọi Leader trong hệ thống"),
            new PermissionDef("interview", "interview:create", "Đặt lịch phỏng vấn", "Schedule interview", "Tạo lịch phỏng vấn mới cho ứng viên"),
            new PermissionDef("interview", "interview:update", "Đổi lịch phỏng vấn", "Reschedule interview", "Cập nhật thời gian hoặc thông tin phỏng vấn"),
            new PermissionDef("interview", "interview:cancel", "Hủy lịch phỏng vấn của tôi", "Cancel my interview", "Hủy buổi phỏng vấn do mình phụ trách"),
            new PermissionDef("interview", "interview:cancel:any", "Hủy bất kỳ lịch phỏng vấn nào", "Cancel any interview", "Hủy buổi phỏng vấn của bất kỳ Leader nào"),
            new PermissionDef("interview", "interview:evaluate", "Chấm điểm phỏng vấn của tôi", "Evaluate my interview", "Đánh giá và chấm điểm ứng viên trong buổi phỏng vấn được phân công"),
            new PermissionDef("interview", "interview:evaluate:any", "Chấm điểm thay người phỏng vấn khác", "Evaluate any interview", "Chấm điểm buổi phỏng vấn kể cả khi không phải người phỏng vấn được giao"),

            // Leader Slot
            new PermissionDef("leader_slot", "leader_slot:read:my", "Xem khung giờ của tôi", "Read my slots", "Xem danh sách khung giờ rảnh đã đăng ký"),
            new PermissionDef("leader_slot", "leader_slot:read:available", "Xem khung giờ Leader trống", "Read available slots", "Xem các khung giờ trống của Leader để xếp lịch"),
            new PermissionDef("leader_slot", "leader_slot:create", "Đăng ký khung giờ rảnh", "Create leader slot", "Tạo mới khung giờ phỏng vấn"),
            new PermissionDef("leader_slot", "leader_slot:delete", "Xóa khung giờ của tôi", "Delete my slot", "Hủy bỏ khung giờ rảnh do chính mình đăng ký"),
            new PermissionDef("leader_slot", "leader_slot:delete:any", "Xóa khung giờ của Leader khác", "Delete any leader slot", "Xóa khung giờ rảnh chưa đặt lịch của Leader khác"),

            // Report
            new PermissionDef("report", "report:read", "Xem báo cáo tuyển dụng", "Read recruitment report", "Xem số liệu phân tích hiệu quả tuyển dụng"),
            new PermissionDef("report", "report:export", "Xuất báo cáo Excel", "Export report", "Xuất file Excel báo cáo tuyển dụng"),

            // Employee
            new PermissionDef("employee", "employee:read", "Xem danh sách nhân viên", "Read employees", "Xem thông tin nhân viên nội bộ"),
            new PermissionDef("employee", "employee:create", "Thêm mới nhân viên", "Create employee", "Tạo hồ sơ nhân viên và tài khoản nội bộ"),
            new PermissionDef("employee", "employee:update", "Cập nhật nhân viên", "Update employee", "Chỉnh sửa hồ sơ nhân viên"),
            new PermissionDef("employee", "employee:delete", "Xóa nhân viên", "Delete employee", "Xóa hoặc vô hiệu hóa hồ sơ nhân viên"),

            // Department
            new PermissionDef("department", "department:read", "Xem phòng ban", "Read departments", "Xem cơ cấu phòng ban trong cổng quản trị"),
            new PermissionDef("department", "department:create", "Tạo phòng ban", "Create department", "Thêm mới phòng ban"),

            // Position
            new PermissionDef("position", "position:read", "Xem chức vụ", "Read positions", "Xem danh mục chức vụ trong cổng quản trị"),
            new PermissionDef("position", "position:create", "Tạo chức vụ", "Create position", "Thêm mới chức vụ"),
            new PermissionDef("position", "position:update", "Cập nhật chức vụ", "Update position", "Chỉnh sửa thông tin chức vụ"),
            new PermissionDef("position", "position:toggle_active", "Bật/Tắt trạng thái chức vụ", "Toggle position status", "Kích hoạt hoặc tạm ngưng chức vụ"),

            // User
            new PermissionDef("user", "user:read", "Xem danh sách tài khoản", "Read users", "Xem danh sách tài khoản người dùng trong hệ thống"),
            new PermissionDef("user", "user:update_role", "Phân quyền vai trò tài khoản", "Update user role", "Thay đổi nhóm quyền cho người dùng"),
            new PermissionDef("user", "user:toggle_active", "Khóa / Mở khóa tài khoản", "Toggle user active", "Khóa hoặc mở khóa tài khoản người dùng"),

            // Role Group & Permissions
            new PermissionDef("role_group", "role_group:read", "Xem nhóm quyền", "Read role groups", "Xem danh sách nhóm quyền và quyền thuộc nhóm"),
            new PermissionDef("role_group", "role_group:create", "Tạo nhóm quyền mới", "Create role group", "Thêm nhóm quyền (vai trò động) mới"),
            new PermissionDef("role_group", "role_group:update", "Cập nhật nhóm quyền & gán quyền", "Update role group", "Chỉnh sửa thông tin nhóm quyền và lưu danh sách quyền thuộc nhóm"),
            new PermissionDef("role_group", "role_group:delete", "Xóa nhóm quyền", "Delete role group", "Xóa nhóm quyền tùy chỉnh"),
            new PermissionDef("role_group", "permission:read", "Xem danh sách quyền", "Read permissions", "Xem tất cả mã quyền trong hệ thống"),
            new PermissionDef("role_group", "permission:create", "Thêm quyền mới", "Create permission", "Tạo mới một mã quyền vào module"),
            new PermissionDef("role_group", "permission:update", "Cập nhật quyền", "Update permission", "Chỉnh sửa thông tin mã quyền"),
            new PermissionDef("role_group", "permission:delete", "Xóa quyền tùy chỉnh", "Delete permission", "Xóa quyền không còn sử dụng"),
            new PermissionDef("role_group", "permission:sync", "Đồng bộ quyền hệ thống", "Sync permissions", "Đồng bộ danh sách quyền chuẩn từ hệ thống"),
            new PermissionDef("role_group", "permission_module:manage", "Quản lý nhóm quyền (Module)", "Manage permission modules", "Thêm, sửa, xóa các module phân quyền"),

            // Candidate Portal
            new PermissionDef("candidate_portal", "candidate_portal:dashboard", "Tổng quan cổng ứng viên", "Candidate dashboard", "Truy cập trang tổng quan ứng viên"),
            new PermissionDef("candidate_portal", "candidate_portal:profile", "Quản lý hồ sơ & CV cá nhân", "Candidate profile", "Xem và cập nhật hồ sơ cá nhân, tải CV"),
            new PermissionDef("candidate_portal", "candidate_portal:apply", "Nộp đơn ứng tuyển", "Apply job", "Nộp hồ sơ ứng tuyển vào tin tuyển dụng"),
            new PermissionDef("candidate_portal", "candidate_portal:application_manage", "Quản lý hồ sơ đã nộp", "Manage my applications", "Xem tiến độ, rút hồ sơ và phản hồi offer"),
            new PermissionDef("candidate_portal", "candidate_portal:interview", "Lịch phỏng vấn ứng viên", "Candidate interviews", "Xem, xác nhận hoặc xin đổi lịch phỏng vấn"),
            new PermissionDef("candidate_portal", "candidate_portal:saved_job", "Việc làm đã lưu", "Saved jobs", "Lưu hoặc bỏ lưu tin tuyển dụng quan tâm")
    );
}
