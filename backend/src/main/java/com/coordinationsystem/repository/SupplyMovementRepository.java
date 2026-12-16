package com.coordinationsystem.repository;

import com.coordinationsystem.model.SupplyMovement;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface SupplyMovementRepository extends JpaRepository<SupplyMovement, Long> {
    @Override
    @EntityGraph(attributePaths = {"donationItem", "donationItem.item", "createdBy"})
    List<SupplyMovement> findAll();
}
