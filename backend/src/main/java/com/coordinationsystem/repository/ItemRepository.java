package com.coordinationsystem.repository;

import com.coordinationsystem.model.Item;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ItemRepository extends JpaRepository<Item, Long> {
    @Override
    @EntityGraph(attributePaths = {"category", "unit"})
    List<Item> findAll();

    Optional<Item> findFirstByNameIgnoreCase(String name);
}
