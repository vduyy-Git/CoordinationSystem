package com.coordinationsystem.controller;

import com.coordinationsystem.dtoresponse.ApiResponse;
import com.coordinationsystem.model.DonationImage;
import com.coordinationsystem.service.DonationImageService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/donation-images")
public class DonationImageController {
    private final DonationImageService service;

    public DonationImageController(DonationImageService service) {
        this.service = service;
    }

    @GetMapping
    public ApiResponse<List<DonationImage>> getAll() {
        return ApiResponse.success("Lấy danh sách thành công", service.getAll());
    }

    @GetMapping("/donation/{donationId}")
    public ApiResponse<List<DonationImage>> getByDonation(@PathVariable Long donationId, Authentication authentication) {
        boolean isStaff = authentication.getAuthorities().stream().anyMatch(a ->
                a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_COORDINATOR"));
        return ApiResponse.success("Lấy hình ảnh quyên góp thành công",
                service.getByDonation(donationId, authentication.getName(), isStaff));
    }

    @GetMapping("/{id}")
    public ApiResponse<DonationImage> getById(@PathVariable Long id) {
        return ApiResponse.success("Lấy dữ liệu thành công", service.getById(id));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<DonationImage>> create(@RequestBody DonationImage entity, Authentication authentication) {
        boolean isStaff = authentication != null && authentication.getAuthorities().stream().anyMatch(a ->
                a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_COORDINATOR"));
        DonationImage created = (authentication != null && entity.getDonation() != null)
                ? service.createForActor(entity.getDonation().getId(), entity.getImageUrl(), entity.getFileName(),
                        authentication.getName(), isStaff)
                : service.create(entity);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success("Tạo dữ liệu thành công", created));
    }

    @PutMapping("/{id}")
    public ApiResponse<DonationImage> update(@PathVariable Long id, @RequestBody DonationImage entity) {
        return ApiResponse.success("Cập nhật dữ liệu thành công", service.update(id, entity));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ApiResponse.success("Xóa dữ liệu thành công");
    }
}
