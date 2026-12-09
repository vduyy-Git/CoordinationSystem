package com.coordinationsystem.repository;

import com.coordinationsystem.model.Item;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface ItemRepository extends JpaRepository<Item, Long> {
    Optional<Item> findFirstByNameIgnoreCase(String name);
}
