package com.coordinationsystem.repository;

import com.coordinationsystem.model.DonationImage;
import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DonationImageRepository extends JpaRepository<DonationImage, Long> {
    @Override
    @EntityGraph(attributePaths = {"donation"})
    List<DonationImage> findAll();

    @EntityGraph(attributePaths = {"donation"})
    List<DonationImage> findByDonation_IdOrderByUploadedAtDesc(Long donationId);
    void deleteByDonation_Id(Long donationId);
}
