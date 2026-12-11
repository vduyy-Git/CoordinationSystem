package com.coordinationsystem.service;

import com.coordinationsystem.dtorequest.CreateAssistanceRequest;
import com.coordinationsystem.dtorequest.PartialApprovalRequest;
import com.coordinationsystem.exception.BadRequestException;
import com.coordinationsystem.exception.ConflictException;
import com.coordinationsystem.exception.ForBiddenException;
import com.coordinationsystem.exception.NotFoundException;
import com.coordinationsystem.model.Allocation;
import com.coordinationsystem.model.AllocationItem;
import com.coordinationsystem.model.AssistanceRequest;
import com.coordinationsystem.model.DonationItem;
import com.coordinationsystem.model.RequestItem;
import com.coordinationsystem.model.SupplyMovement;
import com.coordinationsystem.model.User;
import com.coordinationsystem.repository.AllocationItemRepository;
import com.coordinationsystem.repository.AllocationRepository;
import com.coordinationsystem.repository.AssistanceRequestRepository;
import com.coordinationsystem.repository.DonationItemRepository;
import com.coordinationsystem.repository.ItemRepository;
import com.coordinationsystem.repository.RequestItemRepository;
import com.coordinationsystem.repository.SupplyMovementRepository;
import com.coordinationsystem.repository.UserRepository;
import org.springframework.beans.BeanWrapperImpl;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@Transactional
public class AssistanceRequestService {
    private static final DateTimeFormatter DEADLINE_FMT = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");

    private final AssistanceRequestRepository repository;
    private final UserRepository users;
    private final RequestItemRepository requestItems;
    private final ItemRepository items;
    private final DonationItemRepository donationItems;
    private final AllocationRepository allocations;
    private final AllocationItemRepository allocationItems;
    private final SupplyMovementRepository movements;

    public AssistanceRequestService(AssistanceRequestRepository repository,
                                    UserRepository users,
                                    RequestItemRepository requestItems,
                                    ItemRepository items,
                                    DonationItemRepository donationItems,
                                    AllocationRepository allocations,
                                    AllocationItemRepository allocationItems,
                                    SupplyMovementRepository movements) {
        this.repository = repository;
        this.users = users;
        this.requestItems = requestItems;
        this.items = items;
        this.donationItems = donationItems;
        this.allocations = allocations;
        this.allocationItems = allocationItems;
        this.movements = movements;
    }

    public List<AssistanceRequest> getAll() {
        expireOverduePickups();
        return repository.findAll();
    }

    public AssistanceRequest getById(Long id) {
        expireOverduePickups();
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dữ liệu với id: " + id));
    }

    public AssistanceRequest create(AssistanceRequest entity) {
        throw new BadRequestException("Tạo yêu cầu cần xác định người dùng đang đăng nhập");
    }

    public AssistanceRequest createForRecipient(CreateAssistanceRequest command, String email) {
        expireOverduePickups();

        if (command.items() == null || command.items().isEmpty()) {
            throw new BadRequestException("Vui lòng chọn ít nhất 1 vật tư cần hỗ trợ");
        }

        // Validate available warehouse stock per item
        Map<Long, BigDecimal> requestedByItem = new HashMap<>();
        for (var input : command.items()) {
            requestedByItem.merge(input.itemId(), input.requestedQuantity(), BigDecimal::add);
        }
        for (var entry : requestedByItem.entrySet()) {
            BigDecimal available = getAvailableStock(entry.getKey());
            if (entry.getValue().compareTo(available) > 0) {
                throw new BadRequestException("Kho hiện tại không đủ số lượng bạn nhập");
            }
        }

        AssistanceRequest request = new AssistanceRequest();
        request.setRecipient(users.findByEmailIgnoreCase(email).orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản")));
        request.setRequestCode("RQ-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase());
        request.setTitle(command.title().trim());
        request.setDescription(command.description());
        request.setDeliveryAddress(command.deliveryAddress().trim());
        request.setPriority(command.priority().trim().toUpperCase());
        if (!List.of("LOW", "NORMAL", "HIGH", "URGENT").contains(request.getPriority())) {
            throw new BadRequestException("Mức độ ưu tiên không hợp lệ");
        }
        request.setStatus("PENDING");
        AssistanceRequest savedRequest = repository.save(request);

        var lines = command.items().stream().map(input -> {
            var line = new RequestItem();
            line.setRequest(savedRequest);
            line.setItem(items.findById(input.itemId()).orElseThrow(() -> new NotFoundException("Không tìm thấy vật tư: " + input.itemId())));
            line.setRequestedQuantity(input.requestedQuantity());
            line.setApprovedQuantity(BigDecimal.ZERO);
            line.setNote(input.note());
            return line;
        }).toList();
        requestItems.saveAll(lines);
        return savedRequest;
    }

    public List<AssistanceRequest> getMine(String email) {
        expireOverduePickups();
        return repository.findByRecipient_EmailIgnoreCaseOrderByCreatedAtDesc(email);
    }

    public AssistanceRequest cancelByRecipient(Long id, String recipientEmail) {
        expireOverduePickups();
        AssistanceRequest request = repository.findLockedById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dữ liệu với id: " + id));
        if (!request.getRecipient().getEmail().equalsIgnoreCase(recipientEmail)) {
            throw new ForBiddenException("Bạn không thể hủy yêu cầu của người khác");
        }
        if (!"PENDING".equals(request.getStatus())) {
            throw new ConflictException("Chỉ có thể hủy yêu cầu đang chờ xử lý");
        }
        request.setStatus("CANCELLED");
        return repository.save(request);
    }

    public AssistanceRequest update(Long id, AssistanceRequest entity) {
        AssistanceRequest current = getById(id);
        if (!"PENDING".equals(current.getStatus())) {
            throw new ConflictException("Chỉ có thể sửa yêu cầu đang chờ xử lý");
        }
        current.setTitle(entity.getTitle());
        current.setDescription(entity.getDescription());
        current.setDeliveryAddress(entity.getDeliveryAddress());
        String priority = entity.getPriority() == null ? "" : entity.getPriority().trim().toUpperCase();
        if (!List.of("LOW", "NORMAL", "HIGH", "URGENT").contains(priority)) {
            throw new BadRequestException("Mức độ ưu tiên không hợp lệ");
        }
        current.setPriority(priority);
        return repository.save(current);
    }

    public void delete(Long id) {
        throw new BadRequestException("Không hỗ trợ xóa yêu cầu; hãy dùng thao tác từ chối hoặc hủy");
    }

    public AssistanceRequest decide(Long id, String reviewerEmail, boolean approve) {
        return decide(id, reviewerEmail, approve, null);
    }

    public AssistanceRequest decide(Long id, String reviewerEmail, boolean approve, String reason) {
        expireOverduePickups();
        AssistanceRequest request = repository.findLockedById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dữ liệu với id: " + id));
        if (!"PENDING".equals(request.getStatus())) {
            throw new ConflictException("Chỉ có thể duyệt yêu cầu đang chờ xử lý");
        }
        User approver = users.findByEmailIgnoreCase(reviewerEmail)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy người duyệt"));
        request.setApprovedBy(approver);
        request.setApprovedAt(LocalDateTime.now());

        if (!approve) {
            request.setStatus("REJECTED");
            if (reason != null && !reason.isBlank()) {
                String cleanReason = reason.trim();
                String base = request.getDescription() == null ? "" : request.getDescription().trim();
                request.setDescription(base.isEmpty() ? "[Lý do từ chối: " + cleanReason + "]" : base + " | [Lý do từ chối: " + cleanReason + "]");
            }
            return repository.save(request);
        }

        var lines = requestItems.findByRequest_Id(id);
        if (lines.isEmpty()) throw new ConflictException("Yêu cầu chưa có vật tư");
        lines.forEach(line -> line.setApprovedQuantity(line.getRequestedQuantity()));
        requestItems.saveAll(lines);

        reserveStockForPickup(request, lines, approver);
        request.setStatus("FULFILLING");
        return repository.save(request);
    }

    public AssistanceRequest partiallyApprove(Long id, String reviewerEmail, PartialApprovalRequest command) {
        expireOverduePickups();
        AssistanceRequest request = repository.findLockedById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy yêu cầu hỗ trợ"));
        if (!"PENDING".equals(request.getStatus())) {
            throw new ConflictException("Chỉ có thể duyệt yêu cầu đang chờ xử lý");
        }
        var lines = requestItems.findByRequest_Id(id);
        if (lines.isEmpty()) throw new ConflictException("Yêu cầu chưa có vật tư");
        var quantities = command.items().stream().collect(java.util.stream.Collectors.toMap(
                PartialApprovalRequest.Line::requestItemId, PartialApprovalRequest.Line::approvedQuantity,
                (first, second) -> { throw new BadRequestException("Dòng vật tư bị lặp"); }));
        if (quantities.size() != lines.size() || lines.stream().anyMatch(line -> !quantities.containsKey(line.getId()))) {
            throw new BadRequestException("Cần gửi số lượng duyệt cho từng dòng vật tư của yêu cầu");
        }
        boolean anyApproved = false;
        for (var line : lines) {
            var quantity = quantities.get(line.getId());
            if (quantity.signum() < 0 || quantity.compareTo(line.getRequestedQuantity()) > 0) {
                throw new BadRequestException("Số lượng duyệt phải từ 0 đến số lượng yêu cầu");
            }
            line.setApprovedQuantity(quantity);
            anyApproved |= quantity.signum() > 0;
        }
        if (!anyApproved) throw new BadRequestException("Phải duyệt ít nhất một số lượng lớn hơn 0");
        requestItems.saveAll(lines);

        User approver = users.findByEmailIgnoreCase(reviewerEmail)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy người duyệt"));
        request.setApprovedBy(approver);
        request.setApprovedAt(LocalDateTime.now());

        reserveStockForPickup(request, lines, approver);
        request.setStatus("FULFILLING");
        return repository.save(request);
    }

    public AssistanceRequest confirmPickup(Long id, String actorEmail) {
        expireOverduePickups();
        AssistanceRequest request = repository.findLockedById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy yêu cầu hỗ trợ"));
        if (!"FULFILLING".equals(request.getStatus())) {
            throw new ConflictException("Chỉ có thể xác nhận nhận hàng cho yêu cầu đang chờ nhận tại điểm tập kết");
        }
        User actor = users.findByEmailIgnoreCase(actorEmail)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy người thao tác"));

        List<Allocation> activeAllocations = allocations.findByRequest_Id(id).stream()
                .filter(a -> "IN_PROGRESS".equals(a.getStatus()) || "APPROVED".equals(a.getStatus()))
                .toList();

        for (Allocation allocation : activeAllocations) {
            for (AllocationItem line : allocationItems.findByAllocation_Id(allocation.getId())) {
                DonationItem donationItem = donationItems.findLockedById(line.getDonationItem().getId())
                        .orElseThrow(() -> new NotFoundException("Không tìm thấy vật tư tồn kho"));
                BigDecimal qty = line.getQuantity();
                BigDecimal nextReserved = donationItem.getReservedQuantity().subtract(qty).max(BigDecimal.ZERO);
                donationItem.setReservedQuantity(nextReserved);
                donationItem.setDeliveredQuantity(donationItem.getDeliveredQuantity().add(qty));
                donationItems.save(donationItem);

                SupplyMovement movement = new SupplyMovement();
                movement.setDonationItem(donationItem);
                movement.setMovementType("DELIVERED");
                movement.setQuantity(qty);
                movement.setFromLocationType("ALLOCATION");
                movement.setFromLocationId(allocation.getId());
                movement.setToLocationType("RECIPIENT");
                movement.setToLocationId(request.getRecipient().getId());
                movement.setReferenceType("REQUEST");
                movement.setReferenceId(request.getId());
                movement.setCreatedBy(actor);
                movements.save(movement);
            }
            allocation.setStatus("COMPLETED");
            allocations.save(allocation);
        }

        request.setStatus("COMPLETED");
        return repository.save(request);
    }

    @Scheduled(fixedDelay = 60000)
    public void expireOverduePickups() {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(24);
        List<AssistanceRequest> overdue = repository.findByStatusAndApprovedAtBefore("FULFILLING", cutoff);
        if (overdue.isEmpty()) return;

        for (AssistanceRequest req : overdue) {
            List<Allocation> reqAllocations = allocations.findByRequest_Id(req.getId()).stream()
                    .filter(a -> "IN_PROGRESS".equals(a.getStatus()) || "APPROVED".equals(a.getStatus()))
                    .toList();

            for (Allocation allocation : reqAllocations) {
                for (AllocationItem line : allocationItems.findByAllocation_Id(allocation.getId())) {
                    DonationItem donationItem = donationItems.findLockedById(line.getDonationItem().getId()).orElse(null);
                    if (donationItem != null) {
                        BigDecimal qty = line.getQuantity();
                        BigDecimal nextReserved = donationItem.getReservedQuantity().subtract(qty).max(BigDecimal.ZERO);
                        donationItem.setReservedQuantity(nextReserved);
                        donationItems.save(donationItem);

                        SupplyMovement movement = new SupplyMovement();
                        movement.setDonationItem(donationItem);
                        movement.setMovementType("RELEASED");
                        movement.setQuantity(qty);
                        movement.setFromLocationType("ALLOCATION");
                        movement.setFromLocationId(allocation.getId());
                        movement.setToLocationType("AVAILABLE");
                        movement.setReferenceType("REQUEST_EXPIRED");
                        movement.setReferenceId(req.getId());
                        movement.setCreatedBy(req.getApprovedBy() != null ? req.getApprovedBy() : req.getRecipient());
                        movements.save(movement);
                    }
                }
                allocation.setStatus("CANCELLED");
                allocation.setNote("Tự động hủy do quá hạn nhận 24 giờ — đã hoàn trả vật tư về kho");
                allocations.save(allocation);
            }

            req.setStatus("CANCELLED");
            repository.save(req);
        }
    }

    private BigDecimal getAvailableStock(Long itemId) {
        return donationItems.findLockedAvailableByItemId(itemId).stream()
                .map(d -> d.getAcceptedQuantity().subtract(d.getReservedQuantity()).subtract(d.getDeliveredQuantity()))
                .filter(q -> q.signum() > 0)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private void reserveStockForPickup(AssistanceRequest request, List<RequestItem> lines, User approver) {
        LocalDateTime deadline = request.getApprovedAt().plusHours(24);
        Allocation allocation = new Allocation();
        allocation.setAllocationCode("PK-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase());
        allocation.setRequest(request);
        allocation.setCoordinator(approver);
        allocation.setStatus("IN_PROGRESS");
        allocation.setNote("Nhận tại điểm tập kết trước " + DEADLINE_FMT.format(deadline));
        allocation = allocations.save(allocation);

        List<String> insufficientItems = new ArrayList<>();

        for (RequestItem line : lines) {
            BigDecimal remaining = line.getApprovedQuantity();
            if (remaining == null || remaining.signum() <= 0) continue;

            List<DonationItem> stockBatches = donationItems.findLockedAvailableByItemId(line.getItem().getId());
            for (DonationItem batch : stockBatches) {
                if (remaining.signum() <= 0) break;
                BigDecimal available = batch.getAcceptedQuantity()
                        .subtract(batch.getReservedQuantity())
                        .subtract(batch.getDeliveredQuantity());
                if (available.signum() <= 0) continue;

                BigDecimal take = remaining.min(available);
                AllocationItem allocItem = new AllocationItem();
                allocItem.setAllocation(allocation);
                allocItem.setRequestItem(line);
                allocItem.setDonationItem(batch);
                allocItem.setQuantity(take);
                allocationItems.save(allocItem);

                batch.setReservedQuantity(batch.getReservedQuantity().add(take));
                donationItems.save(batch);

                SupplyMovement movement = new SupplyMovement();
                movement.setDonationItem(batch);
                movement.setMovementType("RESERVED");
                movement.setQuantity(take);
                movement.setFromLocationType("AVAILABLE");
                movement.setToLocationType("ALLOCATION");
                movement.setToLocationId(allocation.getId());
                movement.setReferenceType("ALLOCATION");
                movement.setReferenceId(allocation.getId());
                movement.setCreatedBy(approver);
                movements.save(movement);

                remaining = remaining.subtract(take);
            }

            if (remaining.signum() > 0) {
                String unitSymbol = line.getItem().getUnit() != null ? line.getItem().getUnit().getSymbol() : "";
                String suffix = unitSymbol.isBlank() ? "" : " " + unitSymbol;
                insufficientItems.add(line.getItem().getName() + " (thiếu " + remaining.stripTrailingZeros().toPlainString() + suffix + ")");
            }
        }

        if (!insufficientItems.isEmpty()) {
            throw new ConflictException("Kho hiện tại không đủ số lượng cho vật tư:\n- " + String.join("\n- ", insufficientItems));
        }
    }

    private void setEntityId(AssistanceRequest entity, Long id) {
        new BeanWrapperImpl(entity).setPropertyValue("id", id);
    }
}
