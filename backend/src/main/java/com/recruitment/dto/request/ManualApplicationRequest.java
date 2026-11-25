package com.recruitment.dto.request;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ManualApplicationRequest {
    @NotBlank(message = "Họ tên ứng viên không được để trống")
    private String fullName;

    @NotBlank(message = "Email không được để trống")
    @Email(message = "Email không hợp lệ")
    private String email;

    private String phone;

    @NotNull(message = "Vị trí tuyển dụng không được để trống")
    private Long jobId;

    @Builder.Default
    private String source = "Website công ty";

    private String experienceYears;
    private BigDecimal expectedSalary;
    private LocalDate availableDate;

    @NotBlank(message = "File CV không được để trống")
    private String resumeUrl;

    private String resumeFilename;
    private String coverLetter;
}
