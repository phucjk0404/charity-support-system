package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.campaign.Campaign;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CampaignRepository extends JpaRepository<Campaign, String> {

    @Query("""
            SELECT c FROM Campaign c
            WHERE (:keyword IS NULL OR LOWER(c.campaignName) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(c.location) LIKE LOWER(CONCAT('%', :keyword, '%')))
              AND (:category IS NULL OR c.category = :category)
              AND (:status IS NULL OR c.status = :status)
            ORDER BY c.startDate DESC
            """)
    List<Campaign> searchCampaigns(
            @Param("keyword") String keyword,
            @Param("category") String category,
            @Param("status") String status
    );
}
