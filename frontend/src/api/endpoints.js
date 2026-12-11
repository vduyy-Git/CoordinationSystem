import { apiClient, setSession } from './client';

export const authApi = {
  async login(identifier, password) {
    const auth = await apiClient.post('/auth/login', { identifier, password });
    setSession(auth);
    return auth;
  },
  googleConfig: () => apiClient.get('/auth/google-config'),
  async googleLogin(payload) {
    const auth = await apiClient.post('/auth/google', payload);
    setSession(auth);
    return auth;
  },
  register: (payload) => apiClient.post('/auth/register', payload),
  staffRegister: (payload) => apiClient.post('/auth/staff-registration', payload),
  forgotPassword: (payload) => apiClient.post('/auth/forgot-password', payload),
  me: () => apiClient.get('/auth/me'),
};

export const profileApi = {
  get: () => apiClient.get('/profile'),
  update: (payload) => apiClient.put('/profile', payload),
  changePassword: (payload) => apiClient.put('/profile/password', payload),
};

export const catalogApi = {
  items: () => apiClient.get('/items'),
  createItem: (payload) => apiClient.post('/items', payload),
  updateItem: (id, payload) => apiClient.put(`/items/${id}`, payload),
  deleteItem: (id) => apiClient.del(`/items/${id}`),

  categories: () => apiClient.get('/categories'),
  createCategory: (payload) => apiClient.post('/categories', payload),
  updateCategory: (id, payload) => apiClient.put(`/categories/${id}`, payload),
  deleteCategory: (id) => apiClient.del(`/categories/${id}`),

  units: () => apiClient.get('/units'),
  createUnit: (payload) => apiClient.post('/units', payload),
  updateUnit: (id, payload) => apiClient.put(`/units/${id}`, payload),
  deleteUnit: (id) => apiClient.del(`/units/${id}`),

  inventorySummary: () => apiClient.get('/inventory/summary'),
};

export const requestApi = {
  mine: () => apiClient.get('/assistance-requests/mine'),
  all: () => apiClient.get('/assistance-requests'),
  byId: (id) => apiClient.get(`/assistance-requests/${id}`),
  create: (payload) => apiClient.post('/assistance-requests', payload),
  update: (id, payload) => apiClient.put(`/assistance-requests/${id}`, payload),
  cancel: (id) => apiClient.post(`/assistance-requests/${id}/cancel`, {}),
  approve: (id) => apiClient.post(`/assistance-requests/${id}/approve`, {}),
  reject: (id, reason) => apiClient.post(`/assistance-requests/${id}/reject`, reason ? { reason } : {}),
  approvePartial: (id, payload) => apiClient.post(`/assistance-requests/${id}/approve-partial`, payload),
  confirmPickup: (id) => apiClient.post(`/assistance-requests/${id}/confirm-pickup`, {}),
  itemsByRequest: (requestId) => apiClient.get(`/request-items/request/${requestId}`),
  allItems: () => apiClient.get('/request-items'),
};

export const donationApi = {
  mine: () => apiClient.get('/donations/mine'),
  all: () => apiClient.get('/donations'),
  create: (payload) => apiClient.post('/donations', payload),
  cancel: (id) => apiClient.post(`/donations/${id}/cancel`, {}),
  approve: (id) => apiClient.post(`/donations/${id}/approve`, {}),
  reject: (id, reason) => apiClient.post(`/donations/${id}/reject`, reason ? { reason } : {}),
  itemsByDonation: (donationId) => apiClient.get(`/donation-items/donation/${donationId}`),
  allItems: () => apiClient.get('/donation-items'),
  imagesByDonation: (donationId) => apiClient.get(`/donation-images/donation/${donationId}`),
  addImage: (donationId, imageUrl, fileName) =>
    apiClient.post('/donation-images', { donation: { id: donationId }, imageUrl, fileName }),
};

export const attachmentApi = {
  byOwner: (ownerType, ownerId) =>
    apiClient.get(`/attachments/owner?ownerType=${encodeURIComponent(ownerType)}&ownerId=${ownerId}`),
  create: (payload) => apiClient.post('/attachments', payload),
  delete: (id) => apiClient.del(`/attachments/${id}`),
};

export const fileApi = {
  upload: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.request('/files/upload', { method: 'POST', body: formData });
  },
};

export const allocationApi = {
  all: () => apiClient.get('/allocations'),
  allItems: () => apiClient.get('/allocation-items'),
  create: (payload) => apiClient.post('/allocations', payload),
  cancel: (id) => apiClient.post(`/allocations/${id}/cancel`, {}),
};

export const shipmentApi = {
  mine: () => apiClient.get('/shipments/mine'),
  all: () => apiClient.get('/shipments'),
  allItems: () => apiClient.get('/shipment-items'),
  events: (shipmentId) => apiClient.get(`/shipments/${shipmentId}/events`),
  createFromAllocation: (payload) => apiClient.post('/shipments/from-allocation', payload),
  addEvent: (shipmentId, payload) => apiClient.post(`/shipments/${shipmentId}/events`, payload),
  confirmationsMine: () => apiClient.get('/delivery-confirmations/mine'),
  allConfirmations: () => apiClient.get('/delivery-confirmations'),
  submitFeedback: (payload) => apiClient.post('/feedback', payload),
  feedbackMine: () => apiClient.get('/feedback/mine'),
};

export const serviceApi = {
  publicCatalog: () => apiClient.get('/services'),
  allAdmin: () => apiClient.get('/admin/services'),
  create: (payload) => apiClient.post('/admin/services', payload),
  update: (id, payload) => apiClient.put(`/admin/services/${id}`, payload),
  delete: (id) => apiClient.del(`/admin/services/${id}`),
  register: (payload) => apiClient.post('/service-registrations', payload),
  myRegistrations: () => apiClient.get('/service-registrations/mine'),
  allRegistrations: () => apiClient.get('/admin/service-registrations'),
  updateRegistrationStatus: (id, value, reason) =>
    apiClient.put(
      `/admin/service-registrations/${id}/status?value=${encodeURIComponent(value)}${reason ? `&reason=${encodeURIComponent(reason)}` : ''}`,
      {}
    ),
};

export const masterDataApi = {
  collectionPoints: () => apiClient.get('/collection-points'),
  createPoint: (payload) => apiClient.post('/collection-points', payload),
  updatePoint: (id, payload) => apiClient.put(`/collection-points/${id}`, payload),
  deletePoint: (id) => apiClient.del(`/collection-points/${id}`),

  partners: () => apiClient.get('/shipping-partners'),
  createPartner: (payload) => apiClient.post('/shipping-partners', payload),
  updatePartner: (id, payload) => apiClient.put(`/shipping-partners/${id}`, payload),
  deletePartner: (id) => apiClient.del(`/shipping-partners/${id}`),

  movements: () => apiClient.get('/supply-movements'),
};

export const adminApi = {
  users: () => apiClient.get('/users'),
  createUser: (payload) => apiClient.post('/users', payload),
  updateUser: (id, payload) => apiClient.put(`/users/${id}`, payload),
  roles: () => apiClient.get('/roles'),
  userRoles: () => apiClient.get('/user-roles'),
  assignRole: (userId, roleId) => apiClient.post('/user-roles', { user: { id: userId }, role: { id: roleId } }),
  removeRole: (userRoleId) => apiClient.del(`/user-roles/${userRoleId}`),

  staffRegistrations: () => apiClient.get('/admin/staff-registrations'),
  approveStaff: (id) => apiClient.post(`/admin/staff-registrations/${id}/approve`, {}),
  rejectStaff: (id) => apiClient.post(`/admin/staff-registrations/${id}/reject`, {}),

  dashboardSummary: () => apiClient.get('/dashboard/summary'),
  adminStatistics: () => apiClient.get('/admin/statistics'),
  reportSummary: () => apiClient.get('/reports/summary'),
  exportCsv: (dataset) => apiClient.download(`/reports/export?dataset=${encodeURIComponent(dataset)}&format=csv`, `coordination-${dataset}.csv`),
  notificationsMine: () => apiClient.get('/notifications/mine'),
};
