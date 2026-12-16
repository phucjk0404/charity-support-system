/**
 * Ánh xạ hình ảnh tư liệu thực tế cho từng chiến dịch & danh mục,
 * kèm tiện ích tính thời gian còn lại theo ngôn ngữ tiếng Việt tự nhiên.
 */

const CAMPAIGN_IMAGE_BY_ID: Record<string, string> = {
  'CMP-2026-01': '/images/campaign-ao-am.jpg',
  'CMP-2026-02': '/images/campaign-mien-trung.jpg',
  'CMP-2026-03': '/images/hero-community.jpg',
  'CMP-2026-04': '/images/campaign-mien-trung.jpg',
};

export const HERO_COMMUNITY_IMAGE = '/images/hero-community.jpg';
export const ORGANIZATION_NAME = 'Quỹ Kết Nối Yêu Thương';

export function getCampaignImage(campaignId?: string, category?: string): string {
  if (campaignId && CAMPAIGN_IMAGE_BY_ID[campaignId]) {
    return CAMPAIGN_IMAGE_BY_ID[campaignId];
  }
  const cat = (category || '').toLowerCase();
  if (cat.includes('giáo dục') || cat.includes('trẻ em')) {
    return '/images/campaign-ao-am.jpg';
  }
  if (cat.includes('thiên tai') || cat.includes('cứu trợ') || cat.includes('hạ tầng')) {
    return '/images/campaign-mien-trung.jpg';
  }
  return HERO_COMMUNITY_IMAGE;
}

export function getDaysRemainingLabel(endDateIso?: string | null, status?: string): string {
  if (status === 'COMPLETED') return 'Đã hoàn thành';
  if (status === 'CLOSED') return 'Đã kết thúc';
  if (!endDateIso) return 'Đang triển khai';
  const end = new Date(endDateIso);
  if (Number.isNaN(end.getTime())) return 'Đang triển khai';
  const diffMs = end.getTime() - Date.now();
  const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (days < 0) return 'Đã hết thời hạn';
  if (days === 0) return 'Kết thúc hôm nay';
  return `Còn ${days} ngày`;
}
