package com.coordinationsystem.service;

import com.coordinationsystem.exception.BadRequestException;
import com.coordinationsystem.exception.ConflictException;
import com.coordinationsystem.exception.NotFoundException;
import com.coordinationsystem.model.UserRole;
import com.coordinationsystem.repository.RoleRepository;
import com.coordinationsystem.repository.UserRepository;
import com.coordinationsystem.repository.UserRoleRepository;
import org.springframework.beans.BeanWrapperImpl;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class UserRoleService {
    private final UserRoleRepository repository;
    private final UserRepository users;
    private final RoleRepository roles;

    public UserRoleService(UserRoleRepository repository, UserRepository users, RoleRepository roles) {
        this.repository = repository;
        this.users = users;
        this.roles = roles;
    }

    public List<UserRole> getAll() {
        return repository.findAll();
    }

    public UserRole getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dữ liệu với id: " + id));
    }

    public UserRole create(UserRole entity) {
        if (entity.getUser() == null || entity.getUser().getId() == null
                || entity.getRole() == null || entity.getRole().getId() == null) {
            throw new BadRequestException("Cần chọn tài khoản và vai trò");
        }
        Long userId = entity.getUser().getId();
        Long roleId = entity.getRole().getId();
        boolean exists = repository.findByUser_Id(userId).stream()
                .anyMatch(ur -> ur.getRole().getId().equals(roleId));
        if (exists) {
            throw new ConflictException("Tài khoản đã được gán vai trò này");
        }
        entity.setUser(users.findById(userId).orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản")));
        entity.setRole(roles.findById(roleId).orElseThrow(() -> new NotFoundException("Không tìm thấy vai trò")));
        setEntityId(entity, null);
        return repository.save(entity);
    }

    public UserRole update(Long id, UserRole entity) {
        getById(id);
        setEntityId(entity, id);
        return repository.save(entity);
    }

    public void delete(Long id) {
        repository.delete(getById(id));
    }

    private void setEntityId(UserRole entity, Long id) {
        new BeanWrapperImpl(entity).setPropertyValue("id", id);
    }
}
