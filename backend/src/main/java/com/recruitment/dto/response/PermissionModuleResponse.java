package com.recruitment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PermissionModuleResponse {
    private Long id;
    private String code;
    private String nameVi;
    private String nameEn;
    private String color;
    private Integer sortOrder;
    private Boolean isSystem;
    private long permissionCount;
}
