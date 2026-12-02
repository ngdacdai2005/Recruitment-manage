package com.recruitment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PermissionResponse {
    private Long id;
    private Long moduleId;
    private String moduleCode;
    private String moduleNameVi;
    private String moduleNameEn;
    private String code;
    private String nameVi;
    private String nameEn;
    private String description;
    private Boolean isSystem;
}
