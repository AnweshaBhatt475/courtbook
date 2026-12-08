package com.courtbook.courtbook.admin;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.courtbook.courtbook.user.Role;
import com.courtbook.courtbook.user.User;
import com.courtbook.courtbook.user.UserStatus;

public interface AdminOwnerRepository extends JpaRepository<User, UUID> {

    @Query("""
            SELECT u FROM User u
            WHERE u.role = :role
              AND (:pattern = '' OR LOWER(u.name) LIKE :pattern OR LOWER(u.email) LIKE :pattern)
            ORDER BY u.createdAt DESC
            """)
    Page<User> findOwners(
            @Param("role") Role role,
            @Param("pattern") String pattern,
            Pageable pageable);

    @Query("""
            SELECT u FROM User u
            WHERE u.role = :role
              AND u.status = :status
              AND (:pattern = '' OR LOWER(u.name) LIKE :pattern OR LOWER(u.email) LIKE :pattern)
            ORDER BY u.createdAt DESC
            """)
    Page<User> findOwnersByStatus(
            @Param("role") Role role,
            @Param("status") UserStatus status,
            @Param("pattern") String pattern,
            Pageable pageable);

    long countByRole(Role role);

    long countByRoleAndStatus(Role role, UserStatus status);
}
