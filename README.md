# 🏢 RecruitPro Enterprise — Hệ thống Quản trị Tuyển dụng (ATS) & Nhân sự Lõi (Core HRM)

> Nền tảng quản lý tuyển dụng doanh nghiệp (Applicant Tracking System - ATS) kết hợp phân hệ quản trị nhân sự lõi (Core HRM), chuẩn hóa quy trình từ đăng tin, ứng tuyển, thẩm định chuyên môn, phỏng vấn đến tự động tạo hồ sơ nhân viên khi nhận việc.

---

## 📑 Mục lục
1. [Tổng quan Kiến trúc 3 Khu vực (Portals)](#-1-tổng-quan-kiến-trúc-3-khu-vực-portals)
2. [Công nghệ & Hạ tầng Kỹ thuật](#-2-công-nghệ--hạ-tầng-kỹ-thuật)
3. [Hệ thống Phân quyền (RBAC 4 Roles) & Tài khoản Kiểm thử](#-3-hệ-thống-phân-quyền-rbac-4-roles--tài-khoản-kiểm-thử)
4. [Các Luồng Nghiệp vụ Cốt lõi (Business Flows)](#-4-các-luồng-nghiệp-vụ-cốt-lõi-business-flows)
5. [Cơ sở dữ liệu & Cấu trúc Thư mục](#-5-cơ-sở-dữ-liệu--cấu-trúc-thư-mục)
6. [Danh sách API Endpoints chính](#-6-danh-sách-api-endpoints-chính)
7. [Hướng dẫn Cài đặt & Khởi chạy Hệ thống](#-7-hướng-dẫn-cài-đặt--khởi-chạy-hệ-thống)

---

## 🌟 1. Tổng quan Kiến trúc 3 Khu vực (Portals)

Ứng dụng Frontend (React SPA) được tổ chức thành **3 cổng thông tin tách biệt** theo luồng người dùng, giao tiếp với cùng một Backend REST API (Spring Boot) và cơ sở dữ liệu PostgreSQL:

| Khu vực | Tuyến đường (Frontend Routes) | Chức năng chính |
| :--- | :--- | :--- |
| **1. Public Careers Website** | `/`, `/jobs`, `/jobs/:id`, `/culture`, `/auth` | • Trang chủ giới thiệu thương hiệu tuyển dụng (Employer Branding).<br>• Danh sách việc làm đang `PUBLISHED` với bộ lọc đa tiêu chí (từ khóa, phòng ban, địa điểm, cấp bậc, hình thức làm việc).<br>• Trang chi tiết tin tuyển dụng (`slug` hoặc `id`) & trang Văn hóa - Đãi ngộ.<br>• Cửa sổ nộp hồ sơ trực tuyến (`ApplyModal`) và trang Đăng nhập / Đăng ký (`/auth`). |
| **2. Candidate Portal** | `/candidate/dashboard`, `/candidate/applications`, `/candidate/interviews`, `/candidate/profile`, `/candidate/cv` | • **Dashboard cá nhân**: Thống kê hồ sơ đã nộp, hồ sơ đang xét duyệt, lịch phỏng vấn sắp tới, việc làm đã lưu.<br>• **Theo dõi tiến độ hồ sơ**: Xem chi tiết các đơn đã nộp và dòng thời gian xử lý (*Tracking Timeline*).<br>• **Lịch phỏng vấn**: Xem ngày giờ, người phỏng vấn, địa điểm hoặc mở link họp Google Meet.<br>• **Hồ sơ & CV**: Cập nhật thông tin ứng viên và CV mặc định. |
| **3. Admin / ATS & HRM Portal** | `/admin/dashboard`, `/admin/pipeline`, `/admin/jobs`, `/admin/candidates`, `/admin/interviews`, `/admin/employees`, `/admin/departments`, `/admin/profile` | • **Dashboard KPI**: Thống kê tin đang mở, tổng ứng viên, tổng hồ sơ, lịch phỏng vấn, số lượng `HIRED`, tỷ lệ chuyển đổi.<br>• **Kanban Pipeline & Kho ứng viên**: Xử lý hồ sơ theo 7 cột trạng thái, chỉ định Leader thẩm định CV, duyệt/từ chối hồ sơ, xem Audit History.<br>• **Quản lý tin tuyển dụng**: Tạo tin và điều phối vòng đời `DRAFT` ➔ `PENDING_APPROVAL` ➔ `PUBLISHED` ➔ `CLOSED`.<br>• **Lịch & Đánh giá phỏng vấn**: Lên lịch Online/Offline và chấm điểm theo 4 tiêu chí chuẩn hóa.<br>• **Core HRM & Cơ cấu tổ chức**: Quản lý hồ sơ nhân viên (tự động tạo khi `HIRED`), hợp đồng, CCCD, ngân hàng, phòng ban & chức danh.<br>• **Hồ sơ cá nhân (`/admin/profile`)**: Xem/cập nhật tài khoản, thông tin nhân viên liên kết, danh sách phân hệ được cấp quyền và đổi mật khẩu. |

> **Lưu ý về route `/admin/users`**: Trên Frontend hiện đang điều hướng về `/admin/profile`; các API quản trị tài khoản (`/api/v1/admin/users/**`) đã được triển khai sẵn ở Backend cho `ROLE_ADMIN` / `ROLE_HR`.

---

## 🛠️ 2. Công nghệ & Hạ tầng Kỹ thuật

| Tầng | Công nghệ | Chi tiết triển khai thực tế |
| :--- | :--- | :--- |
| **Backend** | Java 21, Spring Boot 3.3.5 | Modular Monolith, Spring Web, Spring Data JPA / Hibernate (`ddl-auto: validate`), AOP, Validation |
| **Security** | Spring Security 6, JJWT 0.12.5 | RBAC theo vai trò, Stateless Session, Access Token (24h) + Refresh Token Rotation (7 ngày, `HttpOnly` Cookie) |
| **Database & Migration** | PostgreSQL 16, Liquibase | 17 bảng dữ liệu chính, quản lý schema & seed data qua 21 changesets (`db.changelog-master.yaml`), hỗ trợ H2 cho test |
| **Cache / Blacklist** | Redis 7 (`spring-data-redis`) | Lưu Blacklist `jti` của Access Token khi logout theo TTL (có fallback in-memory `ConcurrentHashMap` khi local dev không bật Redis) |
| **File Storage** | Local Disk (`FileStorageService`) | Upload/Download CV (`.pdf`, `.doc`, `.docx`, tối đa **10MB**) tại `uploads/resumes` qua `/api/v1/files/**`. *(Docker Compose & `pom.xml` có cấu hình sẵn MinIO S3 ở cổng `9000`/`9001` cho nhu cầu object storage mở rộng)* |
| **Email Dev** | Spring Mail + MailHog | Gửi email đặt lại mật khẩu qua SMTP (`localhost:1025`, Web UI `http://localhost:8025`) và log link ra console |
| **Frontend** | React 18.3, TypeScript 5.6, Vite 6.0 | React Router v7, Tailwind CSS 3.4, Axios, Lucide React, Vite proxy `/api` ➔ `http://localhost:8080` |
| **API Docs** | SpringDoc OpenAPI 3 (`2.6.0`) | Swagger UI tại `/api/v1/swagger-ui.html`, OpenAPI JSON tại `/api/v1/api-docs` |
| **Hạ tầng** | Docker Compose | Đóng gói sẵn PostgreSQL 16, Redis 7, MinIO, MailHog |

---

## 👥 3. Hệ thống Phân quyền (RBAC 4 Roles) & Tài khoản Kiểm thử

Từ migration [`20-migrate-to-4-roles.yaml`](file:///c:/Recruitment%20manage/backend/src/main/resources/db.changelog/changeset/20-migrate-to-4-roles.yaml), hệ thống được chuẩn hóa về **4 vai trò chính**:

| Role | Tên hiển thị | Phạm vi quyền hạn & Phân hệ được phép |
| :--- | :--- | :--- |
| **`ROLE_ADMIN`** | Quản trị viên (Admin) | Toàn quyền trên cả ATS & Core HRM: Dashboard KPI, Kanban Pipeline, Tin tuyển dụng, Kho ứng viên, Lịch & Đánh giá phỏng vấn, Quản lý nhân sự (CRUD), Phòng ban/Chức danh, và quản trị phân quyền tài khoản (`/admin/users/**`). |
| **`ROLE_HR`** | Nhân sự & Tuyển dụng (HR) | • **Tuyển dụng (ATS)**: Tạo/xuất bản/đóng tin tuyển dụng, xem kho ứng viên & Kanban, chỉ định Leader thẩm định CV, lên lịch phỏng vấn, chấm điểm phỏng vấn, chuyển trạng thái hồ sơ (bao gồm xác nhận `HIRED` / `REJECTED`).<br>• **Nhân sự (HRM)**: Xem/tạo/sửa/xóa mềm hồ sơ nhân viên, tạo phòng ban/chức danh, xem danh sách tài khoản và khóa/mở khóa tài khoản. |
| **`ROLE_LEADER`** | Trưởng bộ phận (Leader) | • Xem Dashboard KPI, Tin tuyển dụng, Phòng ban, Hồ sơ nhân viên (chỉ xem).<br>• Xem Kho ứng viên & Kanban Pipeline (có bộ lọc **"Chỉ hồ sơ tôi thẩm định"**).<br>• Thực hiện **Leader duyệt CV** (`SENT_TO_LEADER` ➔ `PENDING_SCHEDULE` hoặc `REJECTED`).<br>• Xem lịch phỏng vấn và **chấm điểm phiếu phỏng vấn**. |
| **`ROLE_CANDIDATE`** | Ứng viên (Candidate) | • Xem và tìm kiếm tin tuyển dụng công khai, lưu/bỏ lưu việc làm quan tâm.<br>• Nộp hồ sơ ứng tuyển & tải lên CV (`.pdf`, `.doc`, `.docx` ≤ 10MB).<br>• Quản lý hồ sơ cá nhân, theo dõi Tracking Timeline và xem lịch phỏng vấn của chính mình. |

> **Tương thích ngược**: `SecurityConfig`, các Controller và `rbacConfig.ts` vẫn nhận diện các mã role cũ (`ROLE_SUPER_ADMIN`, `ROLE_HR_MANAGER`, `ROLE_RECRUITER`, `ROLE_INTERVIEWER`, `ROLE_DEPARTMENT_HEAD`, `ROLE_TALENT_SOURCER`, ...) nhưng dữ liệu người dùng và bảng `roles` trong DB hiện chỉ còn 4 role chuẩn ở trên.

### Tài khoản kiểm thử mặc định

Mật khẩu mặc định cho các tài khoản kiểm thử nhanh là **`password123`**:

| Vai trò | Email đăng nhập chính | Tài khoản tương đương đã gộp về role này | Mật khẩu |
| :--- | :--- | :--- | :--- |
| **`ROLE_ADMIN`** | `admin@recruitment.com` | — | `password123` |
| **`ROLE_HR`** | `hr@recruitment.com` | `hr.manager@recruitment.com`, `recruiter@recruitment.com`, `sourcer@recruitment.com` | `password123` |
| **`ROLE_LEADER`** | `leader@recruitment.com` | `techlead@recruitment.com`, `head.it@recruitment.com` | `password123` |
| **`ROLE_CANDIDATE`** | `candidate@example.com` | `candidate2@example.com`, `candidate3@example.com`, `candidate4@example.com` | `password123` |

*(Ngoài ra, màn hình `/auth` hỗ trợ nút chọn nhanh 4 tài khoản mẫu `admin@recruitment.com`, `hr@recruitment.com`, `leader@recruitment.com`, `candidate@example.com`.)*

---

## 🔄 4. Các Luồng Nghiệp vụ Cốt lõi (Business Flows)

### 4.1. Luồng Tuyển dụng & Tự động Onboarding Nhân sự (7 Trạng thái Pipeline)

Quy trình xử lý hồ sơ được chuẩn hóa qua [`21-update-recruitment-pipeline.yaml`](file:///c:/Recruitment%20manage/backend/src/main/resources/db.changelog/changeset/21-update-recruitment-pipeline.yaml), [`ApplicationService.java`](file:///c:/Recruitment%20manage/backend/src/main/java/com/recruitment/service/ApplicationService.java) và [`AdminKanbanPage.tsx`](file:///c:/Recruitment%20manage/frontend/src/features/applications/components/AdminKanbanPage.tsx):

```mermaid
flowchart LR
    A["1. APPLIED<br/>(Ứng viên nộp hồ sơ)"] -->|"HR chỉ định Leader<br/>(assign-leader)"| B["2. SENT_TO_LEADER<br/>(Leader thẩm định CV)"]
    B -->|"Leader duyệt ĐẠT<br/>(leader-review: true)"| C["3. PENDING_SCHEDULE<br/>(Chờ HR lập lịch PV)"]
    C -->|"HR xếp lịch PV<br/>(POST /admin/interviews)"| D["4. INTERVIEW_SCHEDULED<br/>(Chờ phỏng vấn)"]
    D -->|"Đánh giá ĐẠT (PASS)"| E["5. INTERVIEW_PASSED<br/>(Đạt PV / Chờ nhận việc)"]
    E -->|"Xác nhận nhận việc"| F["6. HIRED<br/>(Tuyển dụng thành công)"]
    F -.->|"Tự động kích hoạt"| G["Core HRM: Tạo Employee<br/>EMP-xxx & HĐ Thử việc 2 tháng"]

    A -->|"Từ chối (Bắt buộc lý do)"| R["7. REJECTED<br/>(Trạng thái kết thúc)"]
    B -->|"Leader đánh giá KHÔNG ĐẠT"| R
    C -->|"Từ chối (Bắt buộc lý do)"| R
    D -->|"Đánh giá KHÔNG ĐẠT (FAIL)"| R
    E -->|"Từ chối (Bắt buộc lý do)"| R
```

#### Quy tắc nghiệp vụ bắt buộc (Business Rules)
1. **Chống nộp trùng hồ sơ**: Ứng viên chỉ được nộp vào tin đang `PUBLISHED`, còn hạn `deadline`, và mỗi cặp `(candidate_id, job_id)` là duy nhất trong DB.
2. **Bắt buộc lý do khi từ chối**: Mọi thao tác chuyển sang `REJECTED` đều phải điền `rejectionReason`.
3. **Trạng thái kết thúc bất biến**: Hồ sơ đã ở trạng thái `REJECTED` hoặc `WITHDRAWN` không thể chuyển tiếp sang trạng thái khác.
4. **Kiểm soát điều kiện `HIRED`**: Không thể nhảy cóc sang `HIRED` — hồ sơ bắt buộc phải đang ở `INTERVIEW_PASSED` (hoặc `OFFER` đối với dữ liệu cũ).
5. **Tự động tạo Hồ sơ Nhân sự khi `HIRED`**: Khi hồ sơ chuyển sang `HIRED`, `EmployeeService.createEmployeeFromApplication()` tự động:
   - Sinh mã nhân viên duy nhất dạng `EMP-xxx` (kiểm tra trùng lặp trong DB).
   - Gắn phòng ban (`department`) từ tin tuyển dụng và vị trí đầu tiên thuộc phòng ban đó (nếu có).
   - Khởi tạo hợp đồng **`PROBATION`** thời hạn **2 tháng** tính từ ngày nhận việc (`availableDate` hoặc ngày hiện tại).
6. **Ghi nhận Audit History**: Mọi chuyển đổi trạng thái đều lưu vết vào `application_history` (`from_status`, `to_status`, `note`, `rejection_reason`, `changed_by`, `created_at`).

---

### 4.2. Vòng đời Tin tuyển dụng (`JobStatus`)

```mermaid
flowchart LR
    DRAFT["DRAFT<br/>(Bản nháp)"] --> PENDING["PENDING_APPROVAL<br/>(Chờ duyệt)"]
    PENDING --> PUBLISHED["PUBLISHED<br/>(Đang đăng công khai)"]
    DRAFT --> PUBLISHED
    PUBLISHED --> CLOSED["CLOSED<br/>(Đã đóng tin)"]
```

- Chỉ các tin ở trạng thái **`PUBLISHED`** mới xuất hiện trên trang Public (`GET /api/v1/jobs`) và cho phép ứng viên nộp hồ sơ.

---

### 4.3. Luồng Phỏng vấn & Phiếu Đánh giá Chuyên môn

1. **Lên lịch phỏng vấn** (`POST /api/v1/admin/interviews`): `ROLE_ADMIN` / `ROLE_HR` chọn đơn ứng tuyển, người phỏng vấn (`interviewerId`), thời gian, thời lượng (mặc định **60 phút**), hình thức (`ONLINE` qua Google Meet hoặc `OFFLINE` tại văn phòng). Trạng thái lịch mặc định là `SCHEDULED`.
2. **Chấm điểm phỏng vấn** (`POST /api/v1/admin/interviews/{id}/evaluate`): `ROLE_LEADER` / `ROLE_HR` / `ROLE_ADMIN` chấm 4 tiêu chí thang điểm **1–10**:
   - Kiến thức chuyên môn (`technicalScore`)
   - Kỹ năng giao tiếp (`communicationScore`)
   - Khả năng giải quyết vấn đề (`problemSolvingScore`)
   - Khả năng làm việc nhóm (`teamworkScore`)
   - Nhận xét tổng quan (`generalNotes`) & Kết luận (`PASS` | `FAIL` | `PENDING`).
3. Khi kết luận là `PASS` hoặc `FAIL`, trạng thái buổi phỏng vấn tự động chuyển sang **`COMPLETED`**.

---

### 4.4. Luồng Xác thực & Bảo mật Phiên (Auth Flow)

- **Đăng nhập (`POST /api/v1/auth/login`)**: Kiểm tra BCrypt password & `isActive` ➔ phát hành Access Token JWT (24h, kèm `jti` và `tokenVersion`) + Refresh Token JWT (7 ngày). Refresh Token được băm **SHA-256** lưu vào bảng `users` và trả về client qua **`HttpOnly` Cookie** (thu hồi refresh token cũ của tài khoản).
- **Làm mới phiên (`POST /api/v1/auth/refresh`)**: Áp dụng *Refresh Token Rotation* — kiểm tra chữ ký, đối chiếu `tokenVersion` và SHA-256 hash trong DB, cấp cặp token mới và cập nhật Cookie mới.
- **Đăng xuất (`POST /api/v1/auth/logout`)**: Đưa `jti` của Access Token vào **Redis Blacklist** (theo TTL còn lại), xóa `refresh_token_hash` trong DB và xóa Cookie.
- **Quên mật khẩu / Đổi mật khẩu**: Sinh reset token hiệu lực **15 phút** gửi qua MailHog/SMTP; khi đặt lại mật khẩu hoặc đổi mật khẩu thành công, hệ thống **tăng `tokenVersion`** để vô hiệu hóa toàn bộ phiên đăng nhập cũ trên mọi thiết bị.

---

## 🗄️ 5. Cơ sở dữ liệu & Cấu trúc Thư mục

### 5.1. Các bảng dữ liệu chính (PostgreSQL 16 + Liquibase)

- **Nhân sự & Phân quyền**: `roles`, `users`, `departments`, `positions`, `employees`
- **Tuyển dụng (ATS)**: `jobs`, `candidates`, `candidate_skills`, `candidate_experiences`, `candidate_educations`, `applications`, `application_history`, `interviews`, `interview_evaluations`
- **Tiện ích & Hệ thống**: `saved_jobs`, `notifications`, `audit_logs`

### 5.2. Cấu trúc thư mục chính

```text
c:\Recruitment manage
├── docker-compose.yml              # PostgreSQL 16, Redis 7, MinIO, MailHog
├── uploads/resumes/                # Thư mục lưu file CV tải lên
├── backend/
│   ├── pom.xml                     # Spring Boot 3.3.5, Java 21
│   ├── .env.example                # Mẫu biến môi trường Backend
│   └── src/main/
│       ├── java/com/recruitment/
│       │   ├── config/             # OpenAPI, Redis, Sequence Sync
│       │   ├── controller/         # 13 REST Controllers
│       │   ├── dto/                # Request & Response DTOs
│       │   ├── entity/             # JPA Entities & Enums
│       │   ├── exception/          # AppException & Global handler
│       │   ├── mapper/             # Entity <-> DTO mappers
│       │   ├── repository/         # Spring Data JPA repositories
│       │   ├── security/           # SecurityConfig, JWT, Cookie, Redis Blacklist
│       │   └── service/            # Business logic services
│       └── resources/
│           ├── application.yml     # Cấu hình server, DB, Redis, Mail, JWT, CORS
│           └── db.changelog/       # Liquibase master & 21 changesets
└── frontend/
    ├── package.json                # React 18, TS, Vite 6, Tailwind, React Router 7
    ├── vite.config.ts              # Alias '@' & proxy '/api' -> localhost:8080
    ├── .env.example                # Mẫu biến môi trường Frontend
    └── src/
        ├── api/                    # Axios client, interceptors & module APIs
        ├── components/             # Common UI, Layout, Feedback, ApplyModal
        ├── config/                 # app.config, brand, businessRules, modules, rbacConfig
        ├── constants/              # Routes & app constants
        ├── context/                # AuthContext, MasterDataContext, ThemeContext
        ├── features/               # auth, public-portal, candidate-portal, dashboard,
        │                           # applications, candidates, jobs, interviews,
        │                           # employees, departments, users, profile
        ├── layouts/                # PublicLayout, CandidateLayout, AdminLayout, AuthLayout
        ├── router/                 # public.routes, candidate.routes, admin.routes & Guards
        ├── store/                  # State slices (auth, theme)
        ├── types/                  # TypeScript interfaces
        └── utils/                  # Formatters & validators
```

---

## 🔌 6. Danh sách API Endpoints chính

Base URL mặc định: `http://localhost:8080/api/v1`

| Nhóm API | Method & Path | Mô tả | Quyền truy cập |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /auth/login`, `POST /auth/register`, `POST /auth/refresh`, `POST /auth/logout` | Đăng nhập, đăng ký ứng viên, rotation token, đăng xuất | Public |
| | `POST /auth/forgot-password`, `POST /auth/reset-password` | Quên mật khẩu & đặt lại mật khẩu | Public |
| | `GET /auth/me`, `PUT /auth/me`, `POST /auth/change-password` | Lấy/cập nhật thông tin tài khoản (+ `employeeInfo`), đổi mật khẩu | Authenticated |
| **Public Jobs & Org** | `GET /jobs`, `GET /jobs/{slug}` | Tìm kiếm việc làm `PUBLISHED` & xem chi tiết theo slug/ID | Public |
| | `GET /departments`, `GET /positions`, `GET /positions/department/{id}` | Lấy danh sách phòng ban & chức danh | Public |
| **Files (CV)** | `POST /files/upload-cv`, `GET /files/download/{fileName}` | Upload CV (≤ 10MB: `.pdf`, `.doc`, `.docx`) & tải/xem file | Public |
| **Candidate** | `GET/PUT /candidate/profile`, `POST /candidate/cv-url` | Quản lý hồ sơ ứng viên & link CV mặc định | `ROLE_CANDIDATE` |
| | `POST /candidate/applications/apply`, `GET /candidate/applications/my-applications` | Nộp hồ sơ & xem danh sách đơn đã nộp | `ROLE_CANDIDATE` |
| | `GET /candidate/applications/{id}/tracking` | Xem dòng thời gian xử lý hồ sơ (`ApplicationHistory`) | Candidate / ATS Roles |
| | `GET /candidate/interviews`, `GET /candidate/saved-jobs`, `POST /candidate/saved-jobs/{jobId}/toggle` | Xem lịch phỏng vấn & lưu/bỏ lưu việc làm | Candidate / Admin / HR |
| **Admin ATS** | `GET /admin/reports/dashboard` | Thống kê KPI & breakdown trạng thái | Admin / HR / Leader |
| | `GET /jobs/admin/list`, `POST /jobs/admin`, `PATCH /jobs/admin/{id}/status` | Quản lý & phê duyệt/xuất bản/đóng tin tuyển dụng | Xem: ATS; Tạo/Duyệt: Admin, HR |
| | `GET /admin/applications`, `GET /admin/applications/reviewers` | Tìm kiếm hồ sơ Pipeline & lấy danh sách Leader thẩm định | Admin / HR / Leader |
| | `PATCH /admin/applications/{id}/assign-leader` | HR chỉ định Leader thẩm định CV (`SENT_TO_LEADER`) | Admin / HR |
| | `PATCH /admin/applications/{id}/leader-review` | Leader duyệt CV Đạt (`PENDING_SCHEDULE`) / Không đạt (`REJECTED`) | Admin / HR / Leader |
| | `PATCH /admin/applications/{id}/status` | Chuyển trạng thái Pipeline (tự tạo Employee khi `HIRED`) | Admin / HR / Leader |
| | `GET /admin/candidates`, `GET /admin/candidates/{id}` | Xem danh sách & chi tiết ứng viên | Admin / HR / Leader |
| | `GET/POST /admin/interviews`, `POST /admin/interviews/{id}/evaluate` | Xem/lên lịch phỏng vấn & chấm điểm đánh giá 4 tiêu chí | Xem/Chấm: ATS; Tạo lịch: Admin, HR |
| **Core HRM & Users** | `GET/POST/PUT/DELETE /admin/employees/**` | Quản lý hồ sơ nhân sự (tìm kiếm, tạo, sửa, xóa mềm) | Xem: Admin, HR, Leader; Ghi: Admin, HR |
| | `POST /departments`, `POST /positions` | Tạo mới phòng ban và chức danh | Admin / HR |
| | `GET /admin/users`, `PATCH /admin/users/{id}/role`, `PATCH /admin/users/{id}/toggle-active` | Quản trị danh sách user, đổi role, khóa/mở khóa tài khoản | Xem/Khóa: Admin, HR; Đổi role: Admin |
| **Notifications** | `GET /notifications/my`, `PATCH /notifications/{id}/read` | Lấy danh sách & đánh dấu đã đọc thông báo | Authenticated |

> Xem đầy đủ schema request/response trực tiếp tại Swagger UI: **`http://localhost:8080/api/v1/swagger-ui.html`**

---

## 🚀 7. Hướng dẫn Cài đặt & Khởi chạy Hệ thống

### Yêu cầu môi trường
- **Docker & Docker Compose** (khởi chạy PostgreSQL, Redis, MinIO, MailHog)
- **JDK 21** & **Maven 3.8+**
- **Node.js 18+** & **npm**

### Bước 1: Khởi động Hạ tầng Docker
Tại thư mục gốc dự án (`c:\Recruitment manage`):
```bash
docker-compose up -d
```
Thông tin các dịch vụ mặc định:
- **PostgreSQL 16**: `localhost:5432` — DB: `recruitment_db`, User: `postgres`, Pass: `postgrespassword`
- **Redis 7**: `localhost:6379`
- **MailHog Web UI**: `http://localhost:8025` (SMTP port `1025`)
- **MinIO Console**: `http://localhost:9001` (API port `9000`, User: `minioadmin`, Pass: `minioadminpassword`)

### Bước 2: Cấu hình & Chạy Backend (Spring Boot)
*(Tùy chọn)* Sao chép [`backend/.env.example`](file:///c:/Recruitment%20manage/backend/.env.example) thành `backend/.env` nếu muốn tùy chỉnh thông số môi trường. Sau đó chạy:
```bash
cd backend
mvn spring-boot:run
```
Khi khởi động, **Liquibase** sẽ tự động tạo bảng, chạy toàn bộ 21 changesets và nạp sẵn dữ liệu mẫu.
- **API Base URL**: `http://localhost:8080/api/v1`
- **Swagger UI**: `http://localhost:8080/api/v1/swagger-ui.html`

### Bước 3: Cấu hình & Chạy Frontend (React + Vite)
*(Tùy chọn)* Sao chép [`frontend/.env.example`](file:///c:/Recruitment%20manage/frontend/.env.example) thành `frontend/.env`. Sau đó chạy:
```bash
cd frontend
npm install
npm run dev
```
- Truy cập ứng dụng tại: **`http://localhost:5173`**
- Đăng nhập tại **`http://localhost:5173/auth`** hoặc chọn nhanh 1 trong 4 tài khoản kiểm thử (`Admin`, `HR`, `Leader`, `Candidate`) để trải nghiệm đầy đủ các phân hệ.
