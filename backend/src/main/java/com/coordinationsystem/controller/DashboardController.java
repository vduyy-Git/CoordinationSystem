package com.coordinationsystem.controller;

import com.coordinationsystem.dtoresponse.ApiResponse;
import com.coordinationsystem.repository.*;
import com.coordinationsystem.service.InventoryService;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class DashboardController {
    private final AssistanceRequestRepository requests;
    private final DonationRepository donations;
    private final AllocationRepository allocations;
    private final ShipmentRepository shipments;
    private final DeliveryConfirmationRepository confirmations;
    private final UserRepository users;
    private final UserRoleRepository userRoles;
    private final StaffRegistrationRepository staffRegistrations;
    private final ItemRepository items;
    private final CategoryRepository categories;
    private final CollectionPointRepository collectionPoints;
    private final ShippingPartnerRepository shippingPartners;
    private final SocialServiceRepository socialServices;
    private final ServiceRegistrationRepository serviceRegistrations;
    private final RequestItemRepository requestItems;
    private final DonationItemRepository donationItems;
    private final SupplyMovementRepository supplyMovements;
    private final InventoryService inventoryService;

    public DashboardController(AssistanceRequestRepository requests, DonationRepository donations,
                               AllocationRepository allocations, ShipmentRepository shipments,
                               DeliveryConfirmationRepository confirmations, UserRepository users,
                               UserRoleRepository userRoles, StaffRegistrationRepository staffRegistrations,
                               ItemRepository items, CategoryRepository categories,
                               CollectionPointRepository collectionPoints, ShippingPartnerRepository shippingPartners,
                               SocialServiceRepository socialServices, ServiceRegistrationRepository serviceRegistrations,
                               RequestItemRepository requestItems, DonationItemRepository donationItems,
                               SupplyMovementRepository supplyMovements, InventoryService inventoryService) {
        this.requests = requests; this.donations = donations; this.allocations = allocations;
        this.shipments = shipments; this.confirmations = confirmations; this.users = users;
        this.userRoles = userRoles; this.staffRegistrations = staffRegistrations;
        this.items = items; this.categories = categories;
        this.collectionPoints = collectionPoints; this.shippingPartners = shippingPartners;
        this.socialServices = socialServices; this.serviceRegistrations = serviceRegistrations;
        this.requestItems = requestItems; this.donationItems = donationItems;
        this.supplyMovements = supplyMovements; this.inventoryService = inventoryService;
    }

    @GetMapping("/api/dashboard/summary")
    public ApiResponse<Map<String, Object>> summary(Authentication auth) {
        boolean coordinator = auth.getAuthorities().stream().anyMatch(a ->
                a.getAuthority().equals("ROLE_ADMIN") || a.getAuthority().equals("ROLE_COORDINATOR"));
        var requestRows = coordinator ? requests.findAll() : requests.findByRecipient_EmailIgnoreCaseOrderByCreatedAtDesc(auth.getName());
        var donationRows = coordinator ? donations.findAll() : donations.findByDonor_EmailIgnoreCaseOrderByCreatedAtDesc(auth.getName());
        var shipmentRows = coordinator ? shipments.findAll() : shipments.findForRecipient(auth.getName());
        var data = Map.<String, Object>of(
                "scope", coordinator ? "COORDINATION" : "PERSONAL",
                "requests", requestRows.size(), "requestsByStatus", requestRows.stream().collect(Collectors.groupingBy(r -> r.getStatus(), Collectors.counting())),
                "donations", donationRows.size(), "donationsByStatus", donationRows.stream().collect(Collectors.groupingBy(d -> d.getStatus(), Collectors.counting())),
                "allocations", coordinator ? allocations.count() : 0L,
                "shipments", shipmentRows.size(), "shipmentsByStatus", shipmentRows.stream().collect(Collectors.groupingBy(s -> s.getStatus(), Collectors.counting())),
                "deliveryConfirmations", coordinator ? confirmations.count() : confirmations.findByRecipient_EmailIgnoreCaseOrderByConfirmedAtDesc(auth.getName()).size(),
                "beneficiaries", coordinator ? users.findAll().stream().filter(u -> u.getCitizenId() != null || u.getBeneficiaryGroup() != null).count() : 0L);
        return ApiResponse.success("Tổng quan hệ thống", data);
    }

    @GetMapping("/api/reports/summary")
    @PreAuthorize("hasAnyRole('ADMIN','COORDINATOR')")
    public ApiResponse<Map<String, Object>> report() {
        var requestRows = requests.findAll();
        var donationRows = donations.findAll();
        var shipmentRows = shipments.findAll();
        var data = Map.<String, Object>of(
                "requests", requestRows.size(), "requestsByStatus", requestRows.stream().collect(Collectors.groupingBy(r -> r.getStatus(), Collectors.counting())),
                "donations", donationRows.size(), "donationsByStatus", donationRows.stream().collect(Collectors.groupingBy(d -> d.getStatus(), Collectors.counting())),
                "allocations", allocations.count(), "shipments", shipmentRows.size(),
                "shipmentsByStatus", shipmentRows.stream().collect(Collectors.groupingBy(s -> s.getStatus(), Collectors.counting())),
                "deliveryConfirmations", confirmations.count(),
                "beneficiaries", users.findAll().stream().filter(u -> u.getCitizenId() != null || u.getBeneficiaryGroup() != null).count());
        return ApiResponse.success("Báo cáo tổng hợp", data);
    }

    @GetMapping("/api/admin/statistics")
    @PreAuthorize("hasRole('ADMIN')")
    public ApiResponse<Map<String, Object>> adminStatistics() {
        var userRows = users.findAll();
        var userRoleRows = userRoles.findAll();
        var staffRows = staffRegistrations.findAll();
        var requestRows = requests.findAll();
        var requestItemRows = requestItems.findAll();
        var donationRows = donations.findAll();
        var donationItemRows = donationItems.findAll();
        var allocationRows = allocations.findAll();
        var shipmentRows = shipments.findAll();
        var inventoryRows = inventoryService.summary();
        var movementRows = supplyMovements.findAll();
        var serviceRows = socialServices.findAll();
        var registrationRows = serviceRegistrations.findAll();

        BigDecimal totalRequestedQty = requestItemRows.stream()
                .map(ri -> ri.getRequestedQuantity() == null ? BigDecimal.ZERO : ri.getRequestedQuantity())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalApprovedQty = requestItemRows.stream()
                .map(ri -> ri.getApprovedQuantity() == null ? BigDecimal.ZERO : ri.getApprovedQuantity())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalOfferedQty = donationItemRows.stream()
                .map(di -> di.getOfferedQuantity() == null ? BigDecimal.ZERO : di.getOfferedQuantity())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalReceivedQty = donationItemRows.stream()
                .map(di -> di.getAcceptedQuantity() == null ? BigDecimal.ZERO : di.getAcceptedQuantity())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalStockAvailable = inventoryRows.stream()
                .map(inv -> inv.available() == null ? BigDecimal.ZERO : inv.available())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("users", Map.of(
                "total", userRows.size(),
                "active", userRows.stream().filter(u -> "ACTIVE".equalsIgnoreCase(u.getStatus())).count(),
                "locked", userRows.stream().filter(u -> !"ACTIVE".equalsIgnoreCase(u.getStatus())).count(),
                "beneficiaries", userRows.stream().filter(u -> u.getCitizenId() != null || u.getBeneficiaryGroup() != null).count(),
                "byRole", userRoleRows.stream().collect(Collectors.groupingBy(ur -> ur.getRole().getRoleName(), Collectors.counting())),
                "staffRegistrationsTotal", staffRows.size(),
                "staffRegistrationsByStatus", staffRows.stream().collect(Collectors.groupingBy(sr -> sr.getStatus(), Collectors.counting()))
        ));
        result.put("assistanceRequests", Map.of(
                "total", requestRows.size(),
                "byStatus", requestRows.stream().collect(Collectors.groupingBy(r -> r.getStatus(), Collectors.counting())),
                "byPriority", requestRows.stream().collect(Collectors.groupingBy(r -> r.getPriority(), Collectors.counting())),
                "totalRequestedQuantity", totalRequestedQty,
                "totalApprovedQuantity", totalApprovedQty
        ));
        result.put("donations", Map.of(
                "total", donationRows.size(),
                "byStatus", donationRows.stream().collect(Collectors.groupingBy(d -> d.getStatus(), Collectors.counting())),
                "byType", donationRows.stream().collect(Collectors.groupingBy(d -> d.getDonationType(), Collectors.counting())),
                "totalOfferedQuantity", totalOfferedQty,
                "totalReceivedQuantity", totalReceivedQty
        ));
        result.put("fulfillment", Map.of(
                "allocationsTotal", allocationRows.size(),
                "allocationsByStatus", allocationRows.stream().collect(Collectors.groupingBy(a -> a.getStatus(), Collectors.counting())),
                "shipmentsTotal", shipmentRows.size(),
                "shipmentsByStatus", shipmentRows.stream().collect(Collectors.groupingBy(s -> s.getStatus(), Collectors.counting())),
                "deliveryConfirmationsTotal", confirmations.count()
        ));
        result.put("inventory", Map.of(
                "totalItems", items.count(),
                "totalCategories", categories.count(),
                "totalCollectionPoints", collectionPoints.count(),
                "totalShippingPartners", shippingPartners.count(),
                "totalStockAvailable", totalStockAvailable,
                "lowStockItemsCount", inventoryRows.stream().filter(inv -> inv.available() != null && inv.available().compareTo(BigDecimal.valueOf(10)) < 0).count(),
                "movementsTotal", movementRows.size(),
                "movementsByType", movementRows.stream().collect(Collectors.groupingBy(m -> m.getMovementType(), Collectors.counting())),
                "stockItems", inventoryRows
        ));
        result.put("services", Map.of(
                "total", serviceRows.size(),
                "active", serviceRows.stream().filter(s -> "ACTIVE".equalsIgnoreCase(s.getStatus())).count(),
                "byType", serviceRows.stream().collect(Collectors.groupingBy(s -> s.getServiceType(), Collectors.counting())),
                "registrationsTotal", registrationRows.size(),
                "registrationsByStatus", registrationRows.stream().collect(Collectors.groupingBy(sr -> sr.getStatus(), Collectors.counting())),
                "catalog", serviceRows
        ));

        List<Map<String, Object>> activityHistory = new ArrayList<>();
        requestRows.forEach(r -> {
            Map<String, Object> userAct = new LinkedHashMap<>();
            userAct.put("id", "req-create-" + r.getId());
            userAct.put("actorName", r.getRecipient() != null ? r.getRecipient().getFullName() : "Người dùng");
            userAct.put("actorEmail", r.getRecipient() != null ? r.getRecipient().getEmail() : "—");
            userAct.put("actorRole", "USER");
            userAct.put("actionLabel", "Gửi yêu cầu hỗ trợ");
            userAct.put("targetCode", r.getRequestCode());
            userAct.put("title", r.getTitle());
            userAct.put("status", r.getStatus());
            userAct.put("details", r.getDeliveryAddress() + (r.getDescription() != null ? " · " + r.getDescription() : ""));
            userAct.put("timestamp", r.getCreatedAt());
            activityHistory.add(userAct);

            if (r.getApprovedBy() != null && r.getApprovedAt() != null) {
                Map<String, Object> coordAct = new LinkedHashMap<>();
                coordAct.put("id", "req-decide-" + r.getId());
                coordAct.put("actorName", r.getApprovedBy().getFullName());
                coordAct.put("actorEmail", r.getApprovedBy().getEmail());
                coordAct.put("actorRole", "COORDINATOR");
                coordAct.put("actionLabel", "REJECTED".equalsIgnoreCase(r.getStatus()) ? "Từ chối yêu cầu hỗ trợ" : "Duyệt yêu cầu hỗ trợ");
                coordAct.put("targetCode", r.getRequestCode());
                coordAct.put("title", r.getTitle());
                coordAct.put("status", r.getStatus());
                coordAct.put("details", "Người nhận: " + (r.getRecipient() != null ? r.getRecipient().getFullName() : "—")
                        + (r.getDescription() != null ? " · " + r.getDescription() : ""));
                coordAct.put("timestamp", r.getApprovedAt());
                activityHistory.add(coordAct);
            }
        });

        donationRows.forEach(d -> {
            Map<String, Object> donorAct = new LinkedHashMap<>();
            donorAct.put("id", "don-create-" + d.getId());
            donorAct.put("actorName", d.getDonor() != null ? d.getDonor().getFullName() : "Người dùng");
            donorAct.put("actorEmail", d.getDonor() != null ? d.getDonor().getEmail() : "—");
            donorAct.put("actorRole", "USER");
            donorAct.put("actionLabel", "Gửi phiếu trao tặng vật tư");
            donorAct.put("targetCode", d.getDonationCode());
            donorAct.put("title", d.getDonationType());
            donorAct.put("status", d.getStatus());
            donorAct.put("details", d.getPickupAddress() + (d.getNote() != null ? " · " + d.getNote() : ""));
            donorAct.put("timestamp", d.getCreatedAt());
            activityHistory.add(donorAct);

            if (d.getApprovedBy() != null && d.getApprovedAt() != null) {
                Map<String, Object> coordAct = new LinkedHashMap<>();
                coordAct.put("id", "don-decide-" + d.getId());
                coordAct.put("actorName", d.getApprovedBy().getFullName());
                coordAct.put("actorEmail", d.getApprovedBy().getEmail());
                coordAct.put("actorRole", "COORDINATOR");
                coordAct.put("actionLabel", "REJECTED".equalsIgnoreCase(d.getStatus()) ? "Từ chối phiếu trao tặng" : "Chấp nhận quyên góp nhập kho");
                coordAct.put("targetCode", d.getDonationCode());
                coordAct.put("title", d.getDonationType());
                coordAct.put("status", d.getStatus());
                coordAct.put("details", "Người trao tặng: " + (d.getDonor() != null ? d.getDonor().getFullName() : "—")
                        + (d.getNote() != null ? " · " + d.getNote() : ""));
                coordAct.put("timestamp", d.getApprovedAt());
                activityHistory.add(coordAct);
            }
        });

        registrationRows.forEach(sr -> {
            Map<String, Object> regAct = new LinkedHashMap<>();
            regAct.put("id", "svc-reg-" + sr.getId());
            regAct.put("actorName", sr.getUser() != null ? sr.getUser().getFullName() : "Người dùng");
            regAct.put("actorEmail", sr.getUser() != null ? sr.getUser().getEmail() : "—");
            regAct.put("actorRole", "USER");
            regAct.put("actionLabel", "Đăng ký dịch vụ / thiết bị");
            regAct.put("targetCode", "SVC-" + sr.getId());
            regAct.put("title", sr.getService() != null ? sr.getService().getName() : "Dịch vụ / Thiết bị");
            regAct.put("status", sr.getStatus());
            regAct.put("details", sr.getRequestDetails() != null ? sr.getRequestDetails() : "—");
            regAct.put("timestamp", sr.getCreatedAt());
            activityHistory.add(regAct);
        });

        movementRows.forEach(m -> {
            Map<String, Object> movAct = new LinkedHashMap<>();
            movAct.put("id", "mov-" + m.getId());
            movAct.put("actorName", m.getCreatedBy() != null ? m.getCreatedBy().getFullName() : "Điều phối viên");
            movAct.put("actorEmail", m.getCreatedBy() != null ? m.getCreatedBy().getEmail() : "—");
            movAct.put("actorRole", "COORDINATOR");
            movAct.put("actionLabel", "Biến động kho (" + m.getMovementType() + ")");
            movAct.put("targetCode", m.getReferenceType() + "-" + m.getReferenceId());
            movAct.put("title", m.getDonationItem() != null && m.getDonationItem().getItem() != null
                    ? m.getDonationItem().getItem().getName() : "Vật tư kho");
            movAct.put("status", m.getMovementType());
            movAct.put("details", "Số lượng: " + m.getQuantity()
                    + (m.getToLocationType() != null ? " · Đích: " + m.getToLocationType() : ""));
            movAct.put("timestamp", m.getCreatedAt());
            activityHistory.add(movAct);
        });

        activityHistory.sort((a, b) -> {
            LocalDateTime ta = (LocalDateTime) a.get("timestamp");
            LocalDateTime tb = (LocalDateTime) b.get("timestamp");
            if (ta == null && tb == null) return 0;
            if (ta == null) return 1;
            if (tb == null) return -1;
            return tb.compareTo(ta);
        });
        result.put("activityHistory", activityHistory);

        return ApiResponse.success("Thống kê toàn bộ hệ thống", result);
    }
}
