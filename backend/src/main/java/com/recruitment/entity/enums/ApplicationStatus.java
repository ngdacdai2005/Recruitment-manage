package com.recruitment.entity.enums;

public enum ApplicationStatus {
    APPLIED,                // 1. Đã ứng tuyển (Mới tiếp nhận hồ sơ)
    SENT_TO_LEADER,         // 2. HR đã gửi hồ sơ cho Leader thẩm định chuyên môn
    PENDING_SCHEDULE,       // 3. Leader duyệt Đạt - Chờ HR lập lịch phỏng vấn
    INTERVIEW_SCHEDULED,    // 4. HR đã lên lịch phỏng vấn (Chờ tới ngày phỏng vấn)
    INTERVIEW_PASSED,       // 5. Đạt phỏng vấn (Chờ gửi offer / xác nhận nhận việc)
    HIRED,                  // 6. Tuyển dụng thành công (Đi làm / Ký HĐ -> Tự động tạo Hồ sơ nhân sự)
    REJECTED,               // 7. Từ chối hồ sơ (ở bất kỳ vòng nào)
    WITHDRAWN,              // 8. Ứng viên chủ động rút đơn

    // Backward-compatible statuses
    SCREENING,
    INTERVIEW,
    ASSESSMENT,
    OFFER
}
