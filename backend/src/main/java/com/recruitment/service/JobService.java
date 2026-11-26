package com.recruitment.service;

import com.recruitment.dto.response.PageResponse;
import com.recruitment.entity.Department;
import com.recruitment.entity.Job;
import com.recruitment.entity.Position;
import com.recruitment.entity.User;
import com.recruitment.entity.enums.ApplicationStatus;
import com.recruitment.entity.enums.JobStatus;
import com.recruitment.exception.AppException;
import com.recruitment.realtime.RealtimePublisher;
import com.recruitment.repository.ApplicationRepository;
import com.recruitment.repository.DepartmentRepository;
import com.recruitment.repository.JobRepository;
import com.recruitment.repository.PositionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.text.Normalizer;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class JobService {

    private final JobRepository jobRepository;
    private final DepartmentRepository departmentRepository;
    private final PositionRepository positionRepository;
    private final ApplicationRepository applicationRepository;
    private final RealtimePublisher realtimePublisher;

    private static final Pattern NONLATIN = Pattern.compile("[^\\w-]");
    private static final Pattern WHITESPACE = Pattern.compile("[\\s]");

    public static String toSlug(String input) {
        String nowhitespace = WHITESPACE.matcher(input).replaceAll("-");
        String normalized = Normalizer.normalize(nowhitespace, Normalizer.Form.NFD);
        String slug = NONLATIN.matcher(normalized).replaceAll("");
        return slug.toLowerCase(Locale.ENGLISH).replaceAll("-+", "-");
    }

    public PageResponse<Job> getPublicJobs(String keyword, Integer departmentId, String location, String jobLevel, String employmentType, Pageable pageable) {
        Page<Job> page = jobRepository.searchPublicJobs(keyword, departmentId, location, jobLevel, employmentType, pageable);
        enrichHiredCounts(page.getContent());
        return PageResponse.from(page);
    }

    public Job getPublicJobBySlug(String slug) {
        Job job = getJobBySlug(slug);
        if (job.getStatus() != JobStatus.PUBLISHED) {
            throw new AppException("Tin tuyển dụng không tồn tại hoặc đã ngừng nhận hồ sơ", HttpStatus.NOT_FOUND);
        }
        if (job.getQuantity() != null && job.getQuantity() > 0 && job.getHiredCount() != null && job.getHiredCount() >= job.getQuantity()) {
            throw new AppException("Tin tuyển dụng đã tuyển đủ số lượng nhân sự", HttpStatus.NOT_FOUND);
        }
        return job;
    }

    public Job getJobBySlug(String slug) {
        if (slug != null && slug.matches("^\\d+$")) {
            try {
                return getJobById(Long.parseLong(slug));
            } catch (AppException ignored) {
            }
        }
        Job job = jobRepository.findBySlug(slug)
                .orElseThrow(() -> new AppException("Không tìm thấy tin tuyển dụng", HttpStatus.NOT_FOUND));
        enrichHiredCount(job);
        return job;
    }

    public Job getJobById(Long id) {
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new AppException("Không tìm thấy tin tuyển dụng với ID: " + id, HttpStatus.NOT_FOUND));
        enrichHiredCount(job);
        return job;
    }

    public PageResponse<Job> getAdminJobs(String keyword, JobStatus status, Integer departmentId, Long createdById, Pageable pageable) {
        Page<Job> page = jobRepository.searchAdminJobs(keyword, status, departmentId, createdById, pageable);
        enrichHiredCounts(page.getContent());
        return PageResponse.from(page);
    }

    @Transactional
    public Job createJob(Job job, Integer departmentId, Long positionId, User currentUser) {
        validateJobPayload(job);
        Department department = departmentRepository.findById(departmentId)
                .orElseThrow(() -> new AppException("Phòng ban không tồn tại", HttpStatus.BAD_REQUEST));

        job.setDepartment(department);
        Long targetPosId = positionId != null ? positionId : (job.getPosition() != null ? job.getPosition().getId() : null);
        if (targetPosId != null) {
            Position pos = positionRepository.findById(targetPosId)
                    .orElseThrow(() -> new AppException("Chức vụ không tồn tại", HttpStatus.BAD_REQUEST));
            job.setPosition(pos);
        } else {
            job.setPosition(null);
        }
        job.setCreatedBy(currentUser);

        String baseSlug = toSlug(job.getTitle());
        String finalSlug = baseSlug;
        int count = 1;
        while (jobRepository.findBySlug(finalSlug).isPresent()) {
            finalSlug = baseSlug + "-" + count++;
        }
        job.setSlug(finalSlug);

        if (job.getStatus() == null) {
            job.setStatus(JobStatus.DRAFT);
        }

        Job saved = jobRepository.save(job);
        if (!StringUtils.hasText(saved.getRequestCode())) {
            String datePart = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
            saved.setRequestCode(String.format("RR-%s-%04d", datePart, saved.getId()));
            saved = jobRepository.save(saved);
        }
        saved.setHiredCount(0L);
        realtimePublisher.publishToAll("JOB_UPDATED", saved.getId(), saved.getStatus().name(), "Yêu cầu tuyển dụng mới: " + saved.getTitle(), currentUser != null ? currentUser.getId() : null);
        return saved;
    }

    @Transactional
    public Job updateJob(Long id, Job updatedJob, Integer departmentId, Long positionId) {
        validateJobPayload(updatedJob);
        Job job = jobRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new AppException("Không tìm thấy tin tuyển dụng với ID: " + id, HttpStatus.NOT_FOUND));

        long hiredCount = applicationRepository.countByJobIdAndCurrentStatus(job.getId(), ApplicationStatus.HIRED);
        if (updatedJob.getQuantity() < hiredCount) {
            throw new AppException("Số lượng cần tuyển (" + updatedJob.getQuantity() + ") không thể nhỏ hơn số nhân sự đã trúng tuyển (" + hiredCount + ")", HttpStatus.BAD_REQUEST);
        }

        if (departmentId != null) {
            Department department = departmentRepository.findById(departmentId)
                    .orElseThrow(() -> new AppException("Phòng ban không tồn tại", HttpStatus.BAD_REQUEST));
            job.setDepartment(department);
        }

        Long targetPosId = positionId != null ? positionId : (updatedJob.getPosition() != null ? updatedJob.getPosition().getId() : null);
        if (targetPosId != null) {
            Position pos = positionRepository.findById(targetPosId)
                    .orElseThrow(() -> new AppException("Chức vụ không tồn tại", HttpStatus.BAD_REQUEST));
            job.setPosition(pos);
        } else {
            job.setPosition(null);
        }

        job.setTitle(updatedJob.getTitle());
        job.setJobLevel(updatedJob.getJobLevel());
        job.setEmploymentType(updatedJob.getEmploymentType());
        job.setLocation(updatedJob.getLocation());
        job.setSalaryMin(updatedJob.getSalaryMin());
        job.setSalaryMax(updatedJob.getSalaryMax());
        job.setIsSalaryNegotiable(updatedJob.getIsSalaryNegotiable());
        job.setExperienceYears(updatedJob.getExperienceYears());
        job.setQuantity(updatedJob.getQuantity());
        job.setDescription(updatedJob.getDescription());
        job.setRequirements(updatedJob.getRequirements());
        job.setBenefits(updatedJob.getBenefits());
        job.setDeadline(updatedJob.getDeadline());

        boolean autoClosedByQuantity = false;
        if (job.getStatus() == JobStatus.PUBLISHED && updatedJob.getQuantity() <= hiredCount) {
            job.setStatus(JobStatus.CLOSED);
            autoClosedByQuantity = true;
        }

        Job saved = jobRepository.save(job);
        saved.setHiredCount(hiredCount);
        String msg = autoClosedByQuantity
                ? "Yêu cầu \"" + saved.getTitle() + "\" đã đủ chỉ tiêu (" + hiredCount + "/" + saved.getQuantity() + ") và tự động đóng"
                : "Cập nhật tin tuyển dụng: " + saved.getTitle();
        realtimePublisher.publishToAll("JOB_UPDATED", saved.getId(), saved.getStatus().name(), msg, null);
        return saved;
    }

    @Transactional
    public Job updateJobStatus(Long id, JobStatus newStatus) {
        Job job = jobRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new AppException("Không tìm thấy tin tuyển dụng với ID: " + id, HttpStatus.NOT_FOUND));
        long hiredCount = applicationRepository.countByJobIdAndCurrentStatus(job.getId(), ApplicationStatus.HIRED);
        int qty = job.getQuantity() != null ? job.getQuantity() : 1;

        if (newStatus == JobStatus.PUBLISHED && qty > 0 && hiredCount >= qty) {
            throw new AppException("Yêu cầu đã tuyển đủ " + hiredCount + "/" + qty + " nhân sự. Vui lòng tăng chỉ tiêu trước khi mở lại tuyển dụng.", HttpStatus.BAD_REQUEST);
        }

        job.setStatus(newStatus);
        Job saved = jobRepository.save(job);
        saved.setHiredCount(hiredCount);
        realtimePublisher.publishToAll("JOB_UPDATED", saved.getId(), saved.getStatus().name(), "Cập nhật trạng thái tin: " + saved.getTitle(), null);
        return saved;
    }

    private void enrichHiredCount(Job job) {
        if (job == null || job.getId() == null) return;
        job.setHiredCount(applicationRepository.countByJobIdAndCurrentStatus(job.getId(), ApplicationStatus.HIRED));
    }

    private void enrichHiredCounts(List<Job> jobs) {
        if (jobs == null || jobs.isEmpty()) return;
        List<Long> jobIds = jobs.stream().map(Job::getId).toList();
        Map<Long, Long> counts = new HashMap<>();
        for (Object[] row : applicationRepository.countByJobIdInAndCurrentStatus(jobIds, ApplicationStatus.HIRED)) {
            if (row != null && row.length >= 2 && row[0] instanceof Long jId && row[1] instanceof Number cnt) {
                counts.put(jId, cnt.longValue());
            }
        }
        for (Job job : jobs) {
            job.setHiredCount(counts.getOrDefault(job.getId(), 0L));
        }
    }

    @Transactional
    public void deleteJob(Long id) {
        Job job = getJobById(id);
        long appCount = applicationRepository.countByJobId(id);
        if (appCount > 0) {
            throw new AppException("Không thể xóa yêu cầu đã có " + appCount + " hồ sơ ứng viên. Hãy chuyển sang Đóng yêu cầu.", HttpStatus.BAD_REQUEST);
        }
        jobRepository.delete(job);
        realtimePublisher.publishToAll("JOB_UPDATED", id, "DELETED", "Đã xóa tin tuyển dụng", null);
    }

    private void validateJobPayload(Job job) {
        if (!StringUtils.hasText(job.getTitle())) {
            throw new AppException("Tên vị trí tuyển dụng không được để trống", HttpStatus.BAD_REQUEST);
        }
        if (job.getQuantity() == null || job.getQuantity() < 1) {
            throw new AppException("Số lượng cần tuyển phải lớn hơn hoặc bằng 1", HttpStatus.BAD_REQUEST);
        }
        if (job.getSalaryMin() != null && job.getSalaryMax() != null
                && job.getSalaryMin().compareTo(job.getSalaryMax()) > 0) {
            throw new AppException("Mức lương tối thiểu không được lớn hơn mức lương tối đa", HttpStatus.BAD_REQUEST);
        }
        if (job.getDeadline() != null && job.getDeadline().isBefore(LocalDate.now())) {
            throw new AppException("Hạn nộp hồ sơ không được ở trong quá khứ", HttpStatus.BAD_REQUEST);
        }
    }
}

