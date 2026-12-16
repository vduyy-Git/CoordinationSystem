package com.coordinationsystem.repository;

import com.coordinationsystem.model.Attachment;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AttachmentRepository extends JpaRepository<Attachment, Long> {
    @Override
    @EntityGraph(attributePaths = {"uploadedBy"})
    List<Attachment> findAll();

    @EntityGraph(attributePaths = {"uploadedBy"})
    List<Attachment> findByOwnerTypeIgnoreCaseAndOwnerIdOrderByCreatedAtDesc(String ownerType, Long ownerId);
}
