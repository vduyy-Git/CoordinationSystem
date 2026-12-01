package com.coordinationsystem.service;

import com.coordinationsystem.exception.BadRequestException;
import com.coordinationsystem.exception.ForBiddenException;
import com.coordinationsystem.exception.NotFoundException;
import com.coordinationsystem.model.DonationImage;
import com.coordinationsystem.repository.DonationImageRepository;
import com.coordinationsystem.repository.DonationRepository;
import org.springframework.beans.BeanWrapperImpl;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class DonationImageService {
    private final DonationImageRepository repository;
    private final DonationRepository donations;

    public DonationImageService(DonationImageRepository repository, DonationRepository donations) {
        this.repository = repository;
        this.donations = donations;
    }

    public List<DonationImage> getAll() {
        return repository.findAll();
    }

    @Transactional(readOnly = true)
    public List<DonationImage> getByDonation(Long donationId, String email, boolean coordinatorOrAdmin) {
        var donation = donations.findById(donationId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy quyên góp"));
        if (!coordinatorOrAdmin && !donation.getDonor().getEmail().equalsIgnoreCase(email)) {
            throw new ForBiddenException("Bạn không có quyền xem hình ảnh của quyên góp này");
        }
        return repository.findByDonation_IdOrderByUploadedAtDesc(donationId);
    }

    public DonationImage getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy dữ liệu với id: " + id));
    }

    public DonationImage create(DonationImage entity) {
        setEntityId(entity, null);
        return repository.save(entity);
    }

    public DonationImage createForActor(Long donationId, String imageUrl, String fileName,
                                        String email, boolean coordinatorOrAdmin) {
        if (donationId == null) throw new BadRequestException("Thiếu mã quyên góp");
        if (imageUrl == null || imageUrl.isBlank()) throw new BadRequestException("Đường dẫn ảnh là bắt buộc");
        var donation = donations.findById(donationId)
                .orElseThrow(() -> new NotFoundException("Không tìm thấy quyên góp"));
        if (!coordinatorOrAdmin && !donation.getDonor().getEmail().equalsIgnoreCase(email)) {
            throw new ForBiddenException("Bạn không thể thêm ảnh cho quyên góp của người khác");
        }
        DonationImage image = new DonationImage();
        image.setDonation(donation);
        image.setImageUrl(imageUrl.trim());
        image.setFileName(fileName == null || fileName.isBlank() ? "donation-image" : fileName.trim());
        return repository.save(image);
    }

    public DonationImage update(Long id, DonationImage entity) {
        getById(id);
        setEntityId(entity, id);
        return repository.save(entity);
    }

    public void delete(Long id) {
        repository.delete(getById(id));
    }

    private void setEntityId(DonationImage entity, Long id) {
        new BeanWrapperImpl(entity).setPropertyValue("id", id);
    }
}
