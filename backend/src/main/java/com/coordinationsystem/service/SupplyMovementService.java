package com.coordinationsystem.service;

import com.coordinationsystem.exception.NotFoundException;
import com.coordinationsystem.model.SupplyMovement;
import com.coordinationsystem.repository.SupplyMovementRepository;
import org.springframework.beans.BeanWrapperImpl;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class SupplyMovementService {
    private final SupplyMovementRepository repository;

    public SupplyMovementService(SupplyMovementRepository repository) {
        this.repository = repository;
    }

    public List<SupplyMovement> getAll() {
        return repository.findAll(Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
    }

    public SupplyMovement getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dữ liệu với id: " + id));
    }

    public SupplyMovement create(SupplyMovement entity) {
        throw new com.coordinationsystem.exception.BadRequestException("Lịch sử vật tư chỉ được ghi bởi quy trình nghiệp vụ");
    }

    public SupplyMovement update(Long id, SupplyMovement entity) {
        throw new com.coordinationsystem.exception.BadRequestException("Lịch sử vật tư không thể sửa trực tiếp");
    }

    public void delete(Long id) {
        throw new com.coordinationsystem.exception.BadRequestException("Lịch sử vật tư không thể xóa trực tiếp");
    }

    private void setEntityId(SupplyMovement entity, Long id) {
        new BeanWrapperImpl(entity).setPropertyValue("id", id);
    }
}
