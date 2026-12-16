package com.coordinationsystem.repository;

import com.coordinationsystem.model.ServiceRegistration;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ServiceRegistrationRepository extends JpaRepository<ServiceRegistration, Long> {
    @Override
    @EntityGraph(attributePaths = {"service", "user"})
    List<ServiceRegistration> findAll();

    @EntityGraph(attributePaths = {"service", "user"})
    List<ServiceRegistration> findByUser_EmailIgnoreCaseOrderByCreatedAtDesc(String email);
}
