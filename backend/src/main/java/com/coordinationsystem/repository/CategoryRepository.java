package com.coordinationsystem.repository;

import com.coordinationsystem.model.Category;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryRepository extends JpaRepository<Category, Long> {
    @Override
    @EntityGraph(attributePaths = {"parent"})
    List<Category> findAll();
}
