package com.coordinationsystem.service;

import com.coordinationsystem.exception.BadRequestException;
import com.coordinationsystem.exception.ForBiddenException;
import com.coordinationsystem.exception.NotFoundException;
import com.coordinationsystem.model.Attachment;
import com.coordinationsystem.repository.AssistanceRequestRepository;
import com.coordinationsystem.repository.AttachmentRepository;
import com.coordinationsystem.repository.DonationRepository;
import com.coordinationsystem.repository.UserRepository;
import org.springframework.beans.BeanWrapperImpl;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
@Transactional
public class AttachmentService {
    private final AttachmentRepository repository;
    private final UserRepository users;
    private final AssistanceRequestRepository requests;
    private final DonationRepository donations;

    public AttachmentService(AttachmentRepository repository, UserRepository users,
                             AssistanceRequestRepository requests, DonationRepository donations) {
        this.repository = repository;
        this.users = users;
        this.requests = requests;
        this.donations = donations;
    }

    public List<Attachment> getAll() {
        return repository.findAll();
    }

    @Transactional(readOnly = true)
    public List<Attachment> getByOwner(String ownerType, Long ownerId, String email, boolean coordinatorOrAdmin) {
        String type = normalizeOwnerType(ownerType);
        verifyOwnerAccess(type, ownerId, email, coordinatorOrAdmin);
        return repository.findByOwnerTypeIgnoreCaseAndOwnerIdOrderByCreatedAtDesc(type, ownerId);
    }

    public Attachment getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dữ liệu với id: " + id));
    }

    public Attachment create(Attachment entity) {
        setEntityId(entity, null);
        return repository.save(entity);
    }

    public Attachment createForActor(String ownerType, Long ownerId, String fileUrl, String fileType,
                                    String email, boolean coordinatorOrAdmin) {
        if (fileUrl == null || fileUrl.isBlank()) {
            throw new BadRequestException("Đường dẫn tệp đính kèm là bắt buộc");
        }
        String type = normalizeOwnerType(ownerType);
        verifyOwnerAccess(type, ownerId, email, coordinatorOrAdmin);
        Attachment attachment = new Attachment();
        attachment.setOwnerType(type);
        attachment.setOwnerId(ownerId);
        attachment.setFileUrl(fileUrl.trim());
        attachment.setFileType(fileType == null || fileType.isBlank() ? "DOCUMENT" : fileType.trim());
        attachment.setUploadedBy(users.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy tài khoản")));
        return repository.save(attachment);
    }

    private String normalizeOwnerType(String ownerType) {
        if (ownerType == null || ownerType.isBlank()) {
            throw new BadRequestException("Loại hồ sơ đính kèm là bắt buộc");
        }
        return ownerType.trim().toUpperCase(Locale.ROOT);
    }

    private void verifyOwnerAccess(String type, Long ownerId, String email, boolean coordinatorOrAdmin) {
        if (ownerId == null) throw new BadRequestException("Thiếu mã hồ sơ");
        if (coordinatorOrAdmin) return;
        if ("ASSISTANCE_REQUEST".equals(type)) {
            var req = requests.findById(ownerId).orElseThrow(() -> new NotFoundException("Không tìm thấy yêu cầu hỗ trợ"));
            if (!req.getRecipient().getEmail().equalsIgnoreCase(email)) {
                throw new ForBiddenException("Bạn không có quyền truy cập minh chứng của yêu cầu này");
            }
        } else if ("DONATION".equals(type)) {
            var don = donations.findById(ownerId).orElseThrow(() -> new NotFoundException("Không tìm thấy quyên góp"));
            if (!don.getDonor().getEmail().equalsIgnoreCase(email)) {
                throw new ForBiddenException("Bạn không có quyền truy cập minh chứng của quyên góp này");
            }
        } else {
            throw new ForBiddenException("Bạn không có quyền truy cập loại đính kèm này");
        }
    }

    public Attachment update(Long id, Attachment entity) {
        getById(id);
        setEntityId(entity, id);
        return repository.save(entity);
    }

    public void delete(Long id) {
        repository.delete(getById(id));
    }

    private void setEntityId(Attachment entity, Long id) {
        new BeanWrapperImpl(entity).setPropertyValue("id", id);
    }
}
