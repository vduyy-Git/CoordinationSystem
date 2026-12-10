package com.coordinationsystem.controller;

import com.coordinationsystem.dtoresponse.ApiResponse;
import com.coordinationsystem.dtoresponse.NotificationResponse;
import com.coordinationsystem.repository.AllocationRepository;
import com.coordinationsystem.repository.AssistanceRequestRepository;
import com.coordinationsystem.repository.DonationRepository;
import com.coordinationsystem.repository.ServiceRegistrationRepository;
import com.coordinationsystem.service.AssistanceRequestService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@RestController
public class NotificationController {
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");
    private static final Pattern REJECT_REASON_PATTERN = Pattern.compile("\\[Lý do từ chối:\\s*(.+?)\\]");

    private final AssistanceRequestRepository requests;
    private final DonationRepository donations;
    private final AllocationRepository allocations;
    private final ServiceRegistrationRepository serviceRegistrations;
    private final AssistanceRequestService requestService;

    public NotificationController(AssistanceRequestRepository requests,
                                  DonationRepository donations,
                                  AllocationRepository allocations,
                                  ServiceRegistrationRepository serviceRegistrations,
                                  AssistanceRequestService requestService) {
        this.requests = requests;
        this.donations = donations;
        this.allocations = allocations;
        this.serviceRegistrations = serviceRegistrations;
        this.requestService = requestService;
    }

    private String extractRejectReason(String text) {
        if (text == null || text.isBlank()) return null;
        Matcher m = REJECT_REASON_PATTERN.matcher(text);
        return m.find() ? m.group(1).trim() : null;
    }

    @GetMapping("/api/notifications/mine")
    public ApiResponse<List<NotificationResponse>> mine(Authentication auth) {
        requestService.expireOverduePickups();
        List<NotificationResponse> result = new ArrayList<>();
        String email = auth.getName();

        requests.findByRecipient_EmailIgnoreCaseOrderByCreatedAtDesc(email).stream()
                .filter(r -> !"PENDING".equalsIgnoreCase(r.getStatus()))
                .forEach(r -> {
                    String pickupCode = allocations.findByRequest_Id(r.getId()).stream()
                            .filter(a -> "IN_PROGRESS".equals(a.getStatus()))
                            .map(a -> a.getAllocationCode())
                            .findFirst()
                            .orElse(null);
                    String status = String.valueOf(r.getStatus()).toUpperCase();
                    String msg;
                    if ("FULFILLING".equals(status) && r.getApprovedAt() != null) {
                        msg = "Yêu cầu \"" + r.getTitle() + "\" đã được duyệt! Mã đơn nhận hàng: "
                                + (pickupCode != null ? pickupCode : r.getRequestCode())
                                + ". Vui lòng đến điểm tập kết nhận trước "
                                + FMT.format(r.getApprovedAt().plusHours(24)) + " (hạn 24 giờ).";
                    } else if ("APPROVED".equals(status) || "PARTIALLY_APPROVED".equals(status)) {
                        msg = "Yêu cầu \"" + r.getTitle() + "\" đã được điều phối viên phê duyệt.";
                    } else if ("REJECTED".equals(status)) {
                        String reason = extractRejectReason(r.getDescription());
                        msg = "Yêu cầu \"" + r.getTitle() + "\" đã bị từ chối."
                                + (reason != null ? " Lý do: " + reason : "");
                    } else if ("CANCELLED".equals(status)) {
                        msg = "Yêu cầu đã hủy (hoặc quá hạn 24 giờ) và vật tư đã được hoàn trả về kho.";
                    } else if ("COMPLETED".equals(status)) {
                        msg = "Bạn đã nhận đủ vật tư hỗ trợ cho yêu cầu \"" + r.getTitle() + "\".";
                    } else {
                        msg = "Trạng thái hiện tại: " + status;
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

        serviceRegistrations.findByUser_EmailIgnoreCaseOrderByCreatedAtDesc(email).stream()
                .filter(sr -> !"PENDING".equalsIgnoreCase(sr.getStatus()))
                .forEach(sr -> {
                    String svcName = sr.getService() != null ? sr.getService().getName() : "Dịch vụ / Thiết bị";
                    String status = String.valueOf(sr.getStatus()).toUpperCase();
                    String msg;
                    if ("APPROVED".equals(status)) {
                        msg = "Yêu cầu sử dụng \"" + svcName + "\" đã được điều phối viên phê duyệt.";
                    } else if ("COMPLETED".equals(status)) {
                        msg = "Yêu cầu sử dụng \"" + svcName + "\" đã hoàn tất bàn giao / thực hiện.";
                    } else if ("REJECTED".equals(status)) {
                        String reason = extractRejectReason(sr.getRequestDetails());
                        msg = "Yêu cầu sử dụng \"" + svcName + "\" đã bị từ chối."
                                + (reason != null ? " Lý do: " + reason : "");
                    } else {
                        msg = "Trạng thái hiện tại: " + status;
                    }
                    result.add(new NotificationResponse(
                            "service-reg-" + sr.getId(),
                            "SERVICE",
                            "Cập nhật dịch vụ / thiết bị",
                            msg,
                            sr.getCreatedAt(),
                            false
                    ));
                });

        donations.findByDonor_EmailIgnoreCaseOrderByCreatedAtDesc(email).stream()
                .filter(d -> !"PENDING".equalsIgnoreCase(d.getStatus()))
                .forEach(d -> {
                    String status = String.valueOf(d.getStatus()).toUpperCase();
                    String msg;
                    if ("APPROVED".equals(status)) {
                        msg = "Phiếu trao tặng " + d.getDonationCode() + " đã được chấp nhận và nhập vào kho thành công.";
                    } else if ("REJECTED".equals(status)) {
                        String reason = extractRejectReason(d.getNote());
                        msg = "Phiếu trao tặng " + d.getDonationCode() + " đã bị từ chối."
                                + (reason != null ? " Lý do: " + reason : "");
                    } else if ("CANCELLED".equals(status)) {
                        msg = "Bạn đã hủy phiếu trao tặng " + d.getDonationCode() + ".";
                    } else {
                        msg = "Trạng thái hiện tại: " + status;
                    }
                    result.add(new NotificationResponse(
                            "donation-" + d.getId(),
                            "DONATION",
                            "Cập nhật quyên góp " + d.getDonationCode(),
                            msg,
                            d.getApprovedAt() != null ? d.getApprovedAt() : d.getCreatedAt(),
                            false
                    ));
                });

        result.sort(Comparator.comparing(NotificationResponse::createdAt, Comparator.nullsLast(Comparator.reverseOrder())));
        return ApiResponse.success("Thông báo của tôi", result);
    }
}
