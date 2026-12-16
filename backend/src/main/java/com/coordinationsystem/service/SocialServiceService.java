package com.coordinationsystem.service;

import com.coordinationsystem.dtorequest.CreateServiceRegistrationRequest;
import com.coordinationsystem.exception.NotFoundException;
import com.coordinationsystem.model.ServiceRegistration;
import com.coordinationsystem.model.SocialService;
import com.coordinationsystem.repository.ServiceRegistrationRepository;
import com.coordinationsystem.repository.SocialServiceRepository;
import com.coordinationsystem.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
@Transactional
public class SocialServiceService {
    private final SocialServiceRepository services;
    private final ServiceRegistrationRepository registrations;
    private final UserRepository users;

    public SocialServiceService(SocialServiceRepository services, ServiceRegistrationRepository registrations, UserRepository users) {
        this.services = services;
        this.registrations = registrations;
        this.users = users;
    }

    @Transactional(readOnly = true)
    public List<SocialService> catalog() { return services.findByStatusIgnoreCaseOrderByNameAsc("ACTIVE"); }
    @Transactional(readOnly = true)
    public List<SocialService> all() { return services.findAll(); }
    public SocialService create(SocialService service) {
        service.setId(null);
        if (service.getAvailableQuantity() == null || service.getAvailableQuantity() < 0) {
            service.setAvailableQuantity(0);
        }
        return services.save(service);
    }
    public SocialService update(Long id, SocialService value) {
        SocialService existing = services.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ"));
        existing.setName(value.getName()); existing.setDescription(value.getDescription());
        existing.setServiceType(value.getServiceType() == null ? existing.getServiceType() : value.getServiceType());
        existing.setServiceArea(value.getServiceArea());
        existing.setContactPhone(value.getContactPhone());
        if (value.getAvailableQuantity() != null && value.getAvailableQuantity() >= 0) {
            existing.setAvailableQuantity(value.getAvailableQuantity());
        }
        existing.setStatus(value.getStatus() == null ? existing.getStatus() : value.getStatus());
        return services.save(existing);
    }
    public void delete(Long id) { services.delete(services.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ"))); }

    public ServiceRegistration register(CreateServiceRegistrationRequest request, String email) {
        var service = services.findById(request.serviceId()).orElseThrow(() -> new NotFoundException("Không tìm thấy dịch vụ"));
        int qty = request.quantity() == null ? 1 : request.quantity();
        int available = service.getAvailableQuantity() == null ? 0 : service.getAvailableQuantity();
        if (qty > available) {
            throw new com.coordinationsystem.exception.BadRequestException("Số lượng còn lại không đủ (" + available + ")");
        }
        var user = users.findByEmailIgnoreCase(email).orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản"));
        ServiceRegistration registration = new ServiceRegistration();
        registration.setService(service); registration.setUser(user);
        String qtyPrefix = "Số lượng: " + qty;
        String details = request.requestDetails() == null || request.requestDetails().isBlank()
                ? qtyPrefix
                : qtyPrefix + " | " + request.requestDetails();
        registration.setRequestDetails(details);
        registration.setStatus("PENDING");
        return registrations.save(registration);
    }
    @Transactional(readOnly = true)
    public List<ServiceRegistration> mine(String email) { return registrations.findByUser_EmailIgnoreCaseOrderByCreatedAtDesc(email); }
    @Transactional(readOnly = true)
    public List<ServiceRegistration> allRegistrations() { return registrations.findAll(); }
    public ServiceRegistration decide(Long id, String status) {
        return decide(id, status, null, null);
    }
    public ServiceRegistration decide(Long id, String status, String reason) {
        return decide(id, status, reason, null);
    }
    public ServiceRegistration decide(Long id, String status, String reason, Integer approvedQuantity) {
        return decide(id, status, reason, approvedQuantity, null);
    }
    public ServiceRegistration decide(Long id, String status, String reason, Integer approvedQuantity, String actorEmail) {
        ServiceRegistration registration = registrations.findById(id).orElseThrow(() -> new NotFoundException("Không tìm thấy đăng ký"));
        String prevStatus = registration.getStatus();
        registration.setStatus(status);
        String base = registration.getRequestDetails() == null ? "" : registration.getRequestDetails().trim();
        if ("PARTIALLY_APPROVED".equals(status)) {
            int requestedQty = extractRequestedQuantity(base);
            if (approvedQuantity != null && (approvedQuantity <= 0 || (requestedQty > 0 && approvedQuantity > requestedQty))) {
                throw new com.coordinationsystem.exception.BadRequestException("Số lượng duyệt một phần không hợp lệ");
            }
            String partLabel = approvedQuantity != null && requestedQty > 0
                    ? "[Duyệt một phần: " + approvedQuantity + "/" + requestedQty + "]"
                    : (approvedQuantity != null ? "[Duyệt một phần: " + approvedQuantity + "]" : "[Duyệt một phần]");
            String notePart = (reason != null && !reason.isBlank()) ? " · " + reason.trim() : "";
            registration.setRequestDetails(base.isEmpty() ? partLabel + notePart : base + " | " + partLabel + notePart);
        } else if ("REJECTED".equals(status) && reason != null && !reason.isBlank()) {
            String cleanReason = reason.trim();
            registration.setRequestDetails(base.isEmpty() ? "[Lý do từ chối: " + cleanReason + "]" : base + " | [Lý do từ chối: " + cleanReason + "]");
        } else if ("COMPLETED".equals(status) && !"COMPLETED".equalsIgnoreCase(prevStatus) && registration.getService() != null) {
            int finalQty = extractApprovedOrRequestedQuantity(base);
            var svc = registration.getService();
            int currentAvail = svc.getAvailableQuantity() == null ? 0 : svc.getAvailableQuantity();
            if (finalQty > currentAvail) {
                throw new com.coordinationsystem.exception.BadRequestException("Tồn kho dịch vụ/thiết bị không đủ (" + currentAvail + ")");
            }
            svc.setAvailableQuantity(currentAvail - finalQty);
            services.save(svc);
            if (actorEmail != null && !actorEmail.isBlank()) {
                String actorName = users.findByEmailIgnoreCase(actorEmail)
                        .map(u -> u.getFullName())
                        .filter(n -> n != null && !n.isBlank())
                        .orElse(actorEmail);
                String actorLabel = "[Người thực hiện: " + actorName + "]";
                registration.setRequestDetails(base.isEmpty() ? actorLabel : base + " | " + actorLabel);
            }
        }
        return registrations.save(registration);
    }

    private int extractApprovedOrRequestedQuantity(String details) {
        if (details != null && !details.isBlank()) {
            var partMatcher = java.util.regex.Pattern.compile("\\[Duyệt một phần:\\s*(\\d+)").matcher(details);
            if (partMatcher.find()) {
                try {
                    return Integer.parseInt(partMatcher.group(1));
                } catch (NumberFormatException ignored) {
                }
            }
        }
        int requested = extractRequestedQuantity(details);
        return requested > 0 ? requested : 1;
    }

    private int extractRequestedQuantity(String details) {
        if (details == null || details.isBlank()) return 0;
        var matcher = java.util.regex.Pattern.compile("Số lượng:\\s*(\\d+)").matcher(details);
        if (matcher.find()) {
            try {
                return Integer.parseInt(matcher.group(1));
            } catch (NumberFormatException ignored) {
                return 0;
            }
        }
        return 0;
    }
}
