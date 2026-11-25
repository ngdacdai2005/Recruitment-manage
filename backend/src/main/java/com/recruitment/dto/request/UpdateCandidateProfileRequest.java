package com.recruitment.dto.request;

import lombok.Data;

import java.time.LocalDate;
import java.util.List;

@Data
public class UpdateCandidateProfileRequest {
    private String fullName;
    private String phone;
    private String address;
    private LocalDate dateOfBirth;
    private String headline;
    private String summary;
    private List<String> skills;
}
