package com.recruitment.repository;

import com.recruitment.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    Optional<User> findByResetPasswordToken(String resetPasswordToken);
    boolean existsByEmail(String email);
    long countByRoleName(String roleName);
    long countByRoleId(Integer roleId);
    List<User> findByRoleName(String roleName);
    List<User> findByRoleNameIn(List<String> roleNames);

    @Query("SELECT u FROM User u JOIN FETCH u.role r LEFT JOIN FETCH r.permissions WHERE u.email = :email")
    Optional<User> findWithRoleAndPermissionsByEmail(@Param("email") String email);

    @Query("SELECT u FROM User u JOIN FETCH u.role r LEFT JOIN FETCH r.permissions WHERE u.id = :id")
    Optional<User> findWithRoleAndPermissionsById(@Param("id") Long id);

    @Query("SELECT DISTINCT u FROM User u JOIN u.role r JOIN r.permissions p WHERE p.code IN :codes AND u.isActive = true")
    List<User> findActiveUsersByPermissionCodes(@Param("codes") Collection<String> codes);

    @Query("SELECT r.id, COUNT(u.id) FROM User u JOIN u.role r GROUP BY r.id")
    List<Object[]> countUsersGroupedByRoleId();
}
