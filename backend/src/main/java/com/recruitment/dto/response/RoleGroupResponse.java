package com.recruitment.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RoleGroupResponse {
    private Integer id;
    private String code;
    private String name;
    private String displayName;
    private String portalType;
    private String description;
    private Boolean isSystem;
    private long userCount;
    private List<Long> permissionIds;
    private List<String> permissionCodes;
}
