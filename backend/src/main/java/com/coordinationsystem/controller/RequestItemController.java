package com.coordinationsystem.controller;

import com.coordinationsystem.dtoresponse.ApiResponse;
import com.coordinationsystem.model.RequestItem;
import com.coordinationsystem.dtorequest.CreateRequestItemRequest;
import com.coordinationsystem.service.RequestItemService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.Authentication;
import jakarta.validation.Valid;

import java.util.List;

@RestController
@RequestMapping("/api/request-items")
public class RequestItemController {
    private final RequestItemService service;

    public RequestItemController(RequestItemService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<RequestItem>> getAll() {
        return ApiResponse.success("Lấy danh sách thành công", service.getAll());
    }

    @GetMapping("/request/{requestId}")
    public ApiResponse<List<RequestItem>> getByRequest(@PathVariable Long requestId, Authentication authentication) {
        boolean isStaff = authentication.getAuthorities().stream().anyMatch(a ->
                a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_COORDINATOR"));
        return ApiResponse.success("Lấy danh sách vật tư yêu cầu thành công",
                service.getByRequestForUser(requestId, authentication.getName(), isStaff));
    }

    @GetMapping("/{id}")
    public ApiResponse<RequestItem> getById(@PathVariable Long id) {
        return ApiResponse.success("Lấy dữ liệu thành công", service.getById(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<RequestItem>> create(@Valid @RequestBody CreateRequestItemRequest command, Authentication authentication) {
        RequestItem created = service.createForRecipient(command, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Tạo dữ liệu thành công", created));
    }

    @PutMapping("/{id}")
    public ApiResponse<RequestItem> update(@PathVariable Long id, @RequestBody RequestItem entity) {
        return ApiResponse.success("Cập nhật dữ liệu thành công", service.update(id, entity));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ApiResponse.success("Xóa dữ liệu thành công");
    }
}
