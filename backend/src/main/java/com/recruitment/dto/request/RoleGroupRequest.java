package com.recruitment.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class RoleGroupRequest {
    @NotBlank(message = "Mã nhóm quyền không được để trống")
    private String code;

    @NotBlank(message = "Tên nhóm quyền không được để trống")
    private String displayName;

    private String portalType; // ADMIN | CANDIDATE
    private String description;
}
