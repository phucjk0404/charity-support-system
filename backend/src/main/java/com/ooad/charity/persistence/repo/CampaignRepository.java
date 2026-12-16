package com.ooad.charity.persistence.repo;

import com.ooad.charity.domain.campaign.Campaign;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface CampaignRepository extends JpaRepository<Campaign, String> {

    @Query("""
            SELECT c FROM Campaign c
            WHERE (:keyword IS NULL
                   OR LOWER(c.campaignName) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR LOWER(c.campaignId) LIKE LOWER(CONCAT('%', :keyword, '%'))
                   OR (c.location IS NOT NULL AND LOWER(c.location) LIKE LOWER(CONCAT('%', :keyword, '%')))
                   OR (c.targetBeneficiaryGroup IS NOT NULL AND LOWER(c.targetBeneficiaryGroup) LIKE LOWER(CONCAT('%', :keyword, '%')))
                   OR (c.description IS NOT NULL AND LOWER(c.description) LIKE LOWER(CONCAT('%', :keyword, '%'))))
              AND (:category IS NULL OR c.category = :category)
              AND (:status IS NULL OR c.status = :status)
            ORDER BY c.startDate DESC
            """)
    List<Campaign> searchCampaigns(
            @Param("keyword") String keyword,
            @Param("category") String category,
            @Param("status") String status
    );

    @Query("SELECT DISTINCT c.category FROM Campaign c ORDER BY c.category ASC")
    List<String> findDistinctCategories();

    boolean existsByCampaignId(String campaignId);
}
