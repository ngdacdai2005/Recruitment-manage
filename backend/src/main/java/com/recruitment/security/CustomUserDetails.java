package com.recruitment.security;

import com.recruitment.entity.Permission;
import com.recruitment.entity.Role;
import com.recruitment.entity.User;
import lombok.Getter;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Getter
public class CustomUserDetails implements UserDetails {

    private final Long id;
    private final String email;
    private final String password;
    private final String fullName;
    private final String roleName;
    private final String roleCode;
    private final String roleDisplayName;
    private final String portalType;
    private final Set<String> permissionCodes;
    private final Collection<? extends GrantedAuthority> authorities;
    private final boolean active;
    private final Integer tokenVersion;

    public CustomUserDetails(User user) {
        this.id = user.getId();
        this.email = user.getEmail();
        this.password = user.getPasswordHash();
        this.fullName = user.getFullName();

        Role role = user.getRole();
        this.roleName = role != null ? role.getName() : "ROLE_CANDIDATE";
        this.roleCode = role != null ? role.getCode() : null;
        this.roleDisplayName = role != null ? role.getDisplayName() : null;
        this.portalType = role != null && role.getPortalType() != null ? role.getPortalType() : "ADMIN";

        Set<String> perms = role != null && role.getPermissions() != null
                ? role.getPermissions().stream().map(Permission::getCode).collect(Collectors.toUnmodifiableSet())
                : Set.of();
        this.permissionCodes = perms;

        List<GrantedAuthority> authList = new ArrayList<>(perms.size() + 1);
        authList.add(new SimpleGrantedAuthority(this.roleName));
        for (String code : perms) {
            authList.add(new SimpleGrantedAuthority(code));
        }
        this.authorities = List.copyOf(authList);

        this.active = Boolean.TRUE.equals(user.getIsActive());
        this.tokenVersion = user.getTokenVersion() != null ? user.getTokenVersion() : 0;
    }

    public boolean hasPermission(String code) {
        return permissionCodes.contains(code);
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getPassword() {
        return password;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return active;
    }
}
