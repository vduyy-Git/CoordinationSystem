package com.coordinationsystem.controller;

import com.coordinationsystem.dtoresponse.ApiResponse;
import com.coordinationsystem.dtoresponse.NotificationResponse;
import com.coordinationsystem.repository.AllocationRepository;
import com.coordinationsystem.repository.AssistanceRequestRepository;
import com.coordinationsystem.repository.DonationRepository;
import com.coordinationsystem.service.AssistanceRequestService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@RestController
public class NotificationController {
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");

    private final AssistanceRequestRepository requests;
    private final DonationRepository donations;
    private final AllocationRepository allocations;
    private final AssistanceRequestService requestService;

    public NotificationController(AssistanceRequestRepository requests,
                                  DonationRepository donations,
                                  AllocationRepository allocations,
                                  AssistanceRequestService requestService) {
        this.requests = requests;
        this.donations = donations;
        this.allocations = allocations;
        this.requestService = requestService;
    }

    @GetMapping("/api/notifications/mine")
    public ApiResponse<List<NotificationResponse>> mine(Authentication auth) {
        requestService.expireOverduePickups();
        List<NotificationResponse> result = new ArrayList<>();

        boolean isStaff = auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()) || "ROLE_COORDINATOR".equals(a.getAuthority()));

        if (isStaff) {
            donations.findByStatusIgnoreCaseOrderByCreatedAtDesc("PENDING").forEach(d ->
                    result.add(new NotificationResponse(
                            "staff-donation-" + d.getId(),
                            "STAFF_DONATION",
                            "Yêu cầu trao tặng mới: " + d.getDonationCode(),
                            (d.getDonor() != null ? d.getDonor().getFullName() : "Người dân")
                                    + " vừa đăng ký trao tặng vật tư. Vui lòng xem xét duyệt hoặc từ chối.",
                            d.getCreatedAt(),
                            false
                    ))
            );
            requests.findByStatusIgnoreCaseOrderByCreatedAtDesc("PENDING").forEach(r ->
                    result.add(new NotificationResponse(
                            "staff-request-" + r.getId(),
                            "STAFF_REQUEST",
                            "Yêu cầu hỗ trợ mới: " + r.getRequestCode(),
                            (r.getRecipient() != null ? r.getRecipient().getFullName() : "Người dân")
                                    + " gửi yêu cầu \"" + r.getTitle() + "\". Vui lòng kiểm tra và duyệt.",
                            r.getCreatedAt(),
                            false
                    ))
            );
        }

        requests.findByRecipient_EmailIgnoreCaseOrderByCreatedAtDesc(auth.getName()).stream()
                .filter(r -> !"PENDING".equals(r.getStatus()))
                .forEach(r -> {
                    String pickupCode = allocations.findByRequest_Id(r.getId()).stream()
                            .filter(a -> "IN_PROGRESS".equals(a.getStatus()))
                            .map(a -> a.getAllocationCode())
                            .findFirst()
                            .orElse(null);
                    String msg;
                    if ("FULFILLING".equals(r.getStatus()) && r.getApprovedAt() != null) {
                        msg = "Yêu cầu đã được duyệt! Mã đơn nhận hàng: "
                                + (pickupCode != null ? pickupCode : r.getRequestCode())
                                + ". Vui lòng đến điểm tập kết nhận trước "
                                + FMT.format(r.getApprovedAt().plusHours(24)) + " (hạn 24 giờ).";
                    } else if ("CANCELLED".equals(r.getStatus())) {
                        msg = "Đơn nhận hàng đã hủy (hoặc quá hạn 24 giờ) và vật tư đã được hoàn trả về kho.";
                    } else if ("COMPLETED".equals(r.getStatus())) {
                        msg = "Bạn đã nhận đủ vật tư hỗ trợ tại điểm tập kết.";
                    } else {
                        msg = "Trạng thái hiện tại: " + r.getStatus();
                    }
                    result.add(new NotificationResponse(
                            "request-" + r.getId(),
                            "REQUEST",
                            "Cập nhật yêu cầu " + r.getRequestCode(),
                            msg,
                            r.getApprovedAt() != null ? r.getApprovedAt() : r.getCreatedAt(),
                            false
                    ));
                });

        donations.findByDonor_EmailIgnoreCaseOrderByCreatedAtDesc(auth.getName()).stream()
                .filter(d -> !"PENDING".equals(d.getStatus()))
                .forEach(d -> result.add(new NotificationResponse(
                        "donation-" + d.getId(),
                        "DONATION",
                        "Cập nhật quyên góp " + d.getDonationCode(),
                        "APPROVED".equals(d.getStatus())
                                ? "Phiếu trao tặng đã được duyệt và nhập vào kho thành công."
                                : "Trạng thái hiện tại: " + d.getStatus(),
                        d.getApprovedAt() != null ? d.getApprovedAt() : d.getCreatedAt(),
                        false
                )));

        result.sort(Comparator.comparing(NotificationResponse::createdAt, Comparator.nullsLast(Comparator.reverseOrder())));
        return ApiResponse.success("Thông báo của tôi", result);
    }
}
