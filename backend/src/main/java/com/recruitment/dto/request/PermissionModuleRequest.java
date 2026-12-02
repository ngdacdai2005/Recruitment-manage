package com.recruitment.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class PermissionModuleRequest {
    @NotBlank(message = "Mã module không được để trống")
    private String code;

    @NotBlank(message = "Tên tiếng Việt không được để trống")
    private String nameVi;

    @NotBlank(message = "Tên tiếng Anh không được để trống")
    private String nameEn;

    private String color;
    private Integer sortOrder;
}
