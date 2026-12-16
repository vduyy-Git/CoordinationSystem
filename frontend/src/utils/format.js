export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('vi-VN');
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatQty(value) {
  const num = Number(value ?? 0);
  return Number.isNaN(num) ? '0' : num.toLocaleString('vi-VN');
}

export const PRIORITY_MAP = {
  URGENT: { label: 'Khẩn cấp', cls: 'badge-danger' },
  HIGH: { label: 'Cao', cls: 'badge-warning' },
  NORMAL: { label: 'Bình thường', cls: 'badge-info' },
  LOW: { label: 'Thấp', cls: '' },
};

export const STATUS_MAP = {
  PENDING: { label: 'Chờ duyệt', cls: 'badge-warning' },
  APPROVED: { label: 'Đã duyệt', cls: 'badge-success' },
  PARTIALLY_APPROVED: { label: 'Duyệt một phần', cls: 'badge-info' },
  ALLOCATING: { label: 'Đang phân bổ', cls: 'badge-info' },
  FULFILLING: { label: 'Chờ nhận (24h)', cls: 'badge-info' },
  IN_PROGRESS: { label: 'Đang thực hiện', cls: 'badge-info' },
  BOOKED: { label: 'Đã điều phối xe', cls: 'badge-info' },
  PICKED_UP: { label: 'Đã lấy hàng', cls: 'badge-info' },
  IN_TRANSIT: { label: 'Đang vận chuyển', cls: 'badge-info' },
  OUT_FOR_DELIVERY: { label: 'Đang giao tận nơi', cls: 'badge-navy' },
  DELIVERED: { label: 'Đã giao hàng', cls: 'badge-success' },
  COMPLETED: { label: 'Hoàn thành', cls: 'badge-success' },
  REJECTED: { label: 'Từ chối', cls: 'badge-danger' },
  CANCELLED: { label: 'Đã hủy', cls: 'badge-danger' },
  FAILED: { label: 'Giao thất bại', cls: 'badge-danger' },
  RETURNED: { label: 'Đã hoàn trả', cls: 'badge-warning' },
  ACTIVE: { label: 'Hoạt động', cls: 'badge-success' },
  INACTIVE: { label: 'Ngừng hoạt động', cls: '' },
  LOCKED: { label: 'Đang khóa', cls: 'badge-danger' },
  CLOSED: { label: 'Đã đóng', cls: '' },
};

export const DONATION_TYPE_LABELS = {
  DONATED: 'Quyên góp trực tiếp',
  SPONSORED: 'Tài trợ / Đồng hành',
  PROVIDED: 'Cung cấp nguồn lực',
};

export const SHIPMENT_TRANSITIONS = {
  PENDING: ['BOOKED', 'CANCELLED'],
  BOOKED: ['PICKED_UP', 'CANCELLED', 'FAILED'],
  PICKED_UP: ['IN_TRANSIT', 'FAILED'],
  IN_TRANSIT: ['OUT_FOR_DELIVERY', 'FAILED', 'RETURNED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED', 'RETURNED'],
  FAILED: ['BOOKED', 'RETURNED'],
};

export function initials(name) {
  const words = String(name || '?').trim().split(/\s+/).filter(Boolean);
  return (words.slice(-2).map((w) => w[0]).join('') || '?').toUpperCase();
}

export function readFormDraft(key) {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveFormDraft(key, value) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

export function clearFormDraft(key) {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}
