package com.recruitment.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class PermissionRequest {
    @NotNull(message = "Vui lòng chọn nhóm quyền (module)")
    private Long moduleId;

    @NotBlank(message = "Mã quyền không được để trống")
    private String code;

    @NotBlank(message = "Tên tiếng Việt không được để trống")
    private String nameVi;

    @NotBlank(message = "Tên tiếng Anh không được để trống")
    private String nameEn;

    private String description;
}
