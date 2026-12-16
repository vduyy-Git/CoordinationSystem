import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Clock, Eye, Package, PackageCheck, Stethoscope, Upload, XCircle } from 'lucide-react';
import { allocationApi, attachmentApi, catalogApi, fileApi, profileApi, requestApi, serviceApi } from '../../api/endpoints';
import { PriorityBadge, StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import { clearFormDraft, formatDate, formatDateTime, formatQty, readFormDraft, saveFormDraft } from '../../utils/format';

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export default function UserRequestsPage() {
  const location = useLocation();
  const [requests, setRequests] = useState([]);
  const [itemsCatalog, setItemsCatalog] = useState([]);
  const [servicesCatalog, setServicesCatalog] = useState([]);
  const [myServiceRegs, setMyServiceRegs] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [allocations, setAllocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Form state (auto-restored from sessionStorage draft)
  const initialDraft = useMemo(() => readFormDraft('draft_user_requests') || {}, []);
  const [supportKind, setSupportKind] = useState(
    initialDraft.supportKind === 'SERVICE' ? 'SERVICE' : 'SUPPLY'
  ); // 'SUPPLY' | 'SERVICE'
  const [selectedServiceId, setSelectedServiceId] = useState(initialDraft.selectedServiceId || '');
  const [serviceQuery, setServiceQuery] = useState(initialDraft.serviceQuery || '');
  const [openServiceSuggest, setOpenServiceSuggest] = useState(false);
  const [serviceQuantity, setServiceQuantity] = useState(initialDraft.serviceQuantity || '');
  const [title, setTitle] = useState(initialDraft.title || '');
  const [priority, setPriority] = useState(initialDraft.priority || 'NORMAL');
  const [deliveryAddress, setDeliveryAddress] = useState(initialDraft.deliveryAddress || '');
  const [description, setDescription] = useState(initialDraft.description || '');
  const [lines, setLines] = useState(
    Array.isArray(initialDraft.lines) && initialDraft.lines.length > 0
      ? initialDraft.lines.map((l) => ({ itemName: '', ...l }))
      : [{ itemId: '', itemName: '', requestedQuantity: '', note: '' }]
  );
  const [openSuggestIdx, setOpenSuggestIdx] = useState(null);
  const [evidenceUrl, setEvidenceUrl] = useState(initialDraft.evidenceUrl || '');
  const [evidenceType, setEvidenceType] = useState(initialDraft.evidenceType || 'IMAGE');
  const [evidenceFileName, setEvidenceFileName] = useState(initialDraft.evidenceFileName || '');
  const [uploadingFile, setUploadingFile] = useState(false);

  useEffect(() => {
    saveFormDraft('draft_user_requests', {
      supportKind,
      selectedServiceId,
      serviceQuery,
      serviceQuantity,
      title,
      priority,
      deliveryAddress,
      description,
      lines,
      evidenceUrl,
      evidenceType,
      evidenceFileName,
    });
  }, [
    supportKind,
    selectedServiceId,
    serviceQuery,
    serviceQuantity,
    title,
    priority,
    deliveryAddress,
    description,
    lines,
    evidenceUrl,
    evidenceType,
    evidenceFileName,
  ]);

  // Detail modal state
  const [detail, setDetail] = useState(null); // { request, items, attachments }
  const [newAttUrl, setNewAttUrl] = useState('');
  const [newAttType, setNewAttType] = useState('IMAGE');

  const filteredItems = itemsCatalog;

  const loadAll = async () => {
    setLoading(true);
    try {
      const [reqRows, catRows, svcRows, regRows, invRows, allocRows, prof] = await Promise.all([
        requestApi.mine(),
        catalogApi.items(),
        serviceApi.publicCatalog().catch(() => []),
        serviceApi.myRegistrations().catch(() => []),
        catalogApi.inventorySummary().catch(() => []),
        allocationApi.all().catch(() => []),
        profileApi.get().catch(() => null),
      ]);
      setRequests(reqRows);
      setItemsCatalog(catRows);
      setServicesCatalog(Array.isArray(svcRows) ? svcRows : []);
      setMyServiceRegs(Array.isArray(regRows) ? regRows : []);
      setInventory(Array.isArray(invRows) ? invRows : []);
      setAllocations(Array.isArray(allocRows) ? allocRows : []);
      if (!deliveryAddress && prof?.address) {
        setDeliveryAddress([prof.address, prof.ward].filter(Boolean).join(', '));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const stockMap = new Map(inventory.map((row) => [String(row.itemId), Number(row.available || 0)]));
  const pickupByRequestId = new Map();
  allocations.forEach((a) => {
    const rid = a.request?.id;
    if (!rid) return;
    if (a.status === 'IN_PROGRESS' || !pickupByRequestId.has(rid)) {
      pickupByRequestId.set(rid, a);
    }
  });
  const readyPickupRequests = requests.filter((r) => r.status === 'FULFILLING');

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    const prefill = location.state?.prefillService;
    if (prefill?.id) {
      setSupportKind('SERVICE');
      setSelectedServiceId(String(prefill.id));
      setServiceQuery(prefill.name || '');
      setServiceQuantity(1);
      setTitle(`Đăng ký sử dụng: ${prefill.name}`);
    }
  }, [location.state]);

  const handleSupportKindChange = (nextKind) => {
    setSupportKind(nextKind);
    setOpenSuggestIdx(null);
    setOpenServiceSuggest(false);
    if (nextKind === 'SUPPLY') {
      setLines([{ itemId: '', itemName: '', requestedQuantity: '', note: '' }]);
    } else if (nextKind === 'SERVICE') {
      setSelectedServiceId('');
      setServiceQuery('');
      setServiceQuantity('');
    }
  };

  const addLine = () => {
    setLines([...lines, { itemId: '', itemName: '', requestedQuantity: '', note: '' }]);
  };

  const removeLine = (index) => {
    if (lines.length <= 1) return;
    setLines(lines.filter((_, i) => i !== index));
    if (openSuggestIdx === index) setOpenSuggestIdx(null);
  };

  const updateLine = (index, field, value) => {
    setLines(lines.map((l, i) => {
      if (i !== index) return l;
      if (field === 'itemId') {
        return {
          ...l,
          itemId: value,
          requestedQuantity: value ? (l.requestedQuantity || 1) : '',
        };
      }
      return { ...l, [field]: value };
    }));
  };

  const handleSupplyInputChange = (idx, rawValue) => {
    const exact = itemsCatalog.find((it) => normalizeText(it.name) === normalizeText(rawValue));
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const nextId = exact ? String(exact.id) : '';
        return {
          ...l,
          itemName: rawValue,
          itemId: nextId,
          requestedQuantity: nextId ? (l.requestedQuantity || 1) : l.requestedQuantity,
        };
      })
    );
    setOpenSuggestIdx(idx);
  };

  const selectSupplySuggestion = (idx, item) => {
    const nextId = String(item.id);
    setLines((prev) =>
      prev.map((l, i) =>
        i === idx
          ? { ...l, itemId: nextId, itemName: item.name, requestedQuantity: l.requestedQuantity || 1 }
          : l
      )
    );
    setOpenSuggestIdx(null);
  };

  const getSupplySuggestions = (query) => {
    const q = normalizeText(query);
    if (!q) return itemsCatalog.slice(0, 8);
    return itemsCatalog
      .filter(
        (item) =>
          normalizeText(item.name).includes(q) ||
          normalizeText(item.category?.name).includes(q)
      )
      .slice(0, 8);
  };

  const getServiceSuggestions = (query) => {
    const q = normalizeText(query);
    if (!q) return servicesCatalog.slice(0, 8);
    return servicesCatalog
      .filter(
        (svc) =>
          normalizeText(svc.name).includes(q) ||
          normalizeText(svc.serviceArea).includes(q)
      )
      .slice(0, 8);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      if (supportKind === 'SERVICE') {
        if (!selectedServiceId) {
          throw new Error('Vui lòng chọn dịch vụ cần hỗ trợ.');
        }
        const chosenSvc = servicesCatalog.find((s) => String(s.id) === String(selectedServiceId));
        const availSvc = Number(chosenSvc?.availableQuantity ?? 0);
        const reqSvcQty = Number(serviceQuantity || 0);
        if (reqSvcQty <= 0) {
          throw new Error('Số lượng yêu cầu phải lớn hơn 0.');
        }
        if (reqSvcQty > availSvc) {
          throw new Error(`Số lượng còn lại của "${chosenSvc?.name}" không đủ (còn ${availSvc}).`);
        }
        const detailsParts = [
          title.trim() ? `Tiêu đề: ${title.trim()}` : '',
          `Mức độ ưu tiên: ${priority}`,
          deliveryAddress.trim() ? `Địa chỉ: ${deliveryAddress.trim()}` : '',
          description.trim() ? `Chi tiết: ${description.trim()}` : '',
          evidenceUrl.trim() ? `Minh chứng: ${evidenceUrl.trim()}` : '',
        ].filter(Boolean);
        await serviceApi.register({
          serviceId: Number(selectedServiceId),
          quantity: reqSvcQty,
          requestDetails: detailsParts.join(' | '),
        });
        clearFormDraft('draft_user_requests');
        setTitle('');
        setDescription('');
        setSelectedServiceId('');
        setServiceQuantity('');
        setEvidenceUrl('');
        setEvidenceFileName('');
        setMessage('Đã gửi yêu cầu hỗ trợ dịch vụ / thiết bị thành công.');
        await loadAll();
        return;
      }

      const validLines = lines
        .filter((l) => l.itemId && Number(l.requestedQuantity) > 0)
        .map((l) => ({
          itemId: Number(l.itemId),
          requestedQuantity: Number(l.requestedQuantity),
          note: l.note.trim() || null,
        }));
      if (validLines.length === 0) {
        throw new Error('Vui lòng chọn ít nhất 1 vật tư cần hỗ trợ.');
      }
      const totalRequestedByItem = new Map();
      validLines.forEach((l) => {
        totalRequestedByItem.set(l.itemId, (totalRequestedByItem.get(l.itemId) || 0) + l.requestedQuantity);
      });
      for (const [itemId, totalQty] of totalRequestedByItem.entries()) {
        const available = stockMap.get(String(itemId)) ?? 0;
        if (totalQty > available) {
          throw new Error('Kho hiện tại không đủ số lượng bạn nhập.');
        }
      }
      const normalizedTitle = title.trim().startsWith('[') ? title.trim() : `[Vật tư] ${title.trim()}`;
      const created = await requestApi.create({
        title: normalizedTitle,
        priority,
        deliveryAddress: deliveryAddress.trim(),
        description: description.trim() || null,
        items: validLines,
      });
      if (evidenceUrl.trim()) {
        await attachmentApi.create({
          ownerType: 'ASSISTANCE_REQUEST',
          ownerId: created.id,
          fileUrl: evidenceUrl.trim(),
          fileType: evidenceType,
        });
      }
      clearFormDraft('draft_user_requests');
      setTitle('');
      setDescription('');
      setEvidenceUrl('');
      setEvidenceFileName('');
      setLines([{ itemId: '', requestedQuantity: '', note: '' }]);
      setMessage(`Đã gửi yêu cầu ${created.requestCode} thành công.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Bạn có chắc muốn hủy yêu cầu hỗ trợ đang chờ duyệt này?')) return;
    setError('');
    try {
      await requestApi.cancel(id);
      setMessage('Đã hủy yêu cầu hỗ trợ.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const openDetail = async (req) => {
    setError('');
    try {
      const [reqItems, atts] = await Promise.all([
        requestApi.itemsByRequest(req.id),
        attachmentApi.byOwner('ASSISTANCE_REQUEST', req.id).catch(() => []),
      ]);
      setDetail({ request: req, items: reqItems, attachments: atts });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEvidenceFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingFile(true);
    try {
      const uploaded = await fileApi.upload(file);
      setEvidenceUrl(uploaded.url);
      setEvidenceType(uploaded.fileType || 'IMAGE');
      setEvidenceFileName(uploaded.fileName || file.name);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleDetailFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !detail) return;
    setError('');
    setUploadingFile(true);
    try {
      const uploaded = await fileApi.upload(file);
      await attachmentApi.create({
        ownerType: 'ASSISTANCE_REQUEST',
        ownerId: detail.request.id,
        fileUrl: uploaded.url,
        fileType: uploaded.fileType || 'IMAGE',
      });
      await openDetail(detail.request);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleAddAttachment = async (e) => {
    e.preventDefault();
    if (!detail || !newAttUrl.trim()) return;
    try {
      await attachmentApi.create({
        ownerType: 'ASSISTANCE_REQUEST',
        ownerId: detail.request.id,
        fileUrl: newAttUrl.trim(),
        fileType: newAttType,
      });
      setNewAttUrl('');
      await openDetail(detail.request);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Yêu cầu hỗ trợ của tôi</h1>
          <p>Tạo yêu cầu hỗ trợ kèm danh sách vật tư, đính kèm hồ sơ minh chứng và theo dõi/hủy đơn</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card" style={{ overflow: 'visible' }}>
        <div className="card-header">
          <div className="card-title">+ Tạo yêu cầu hỗ trợ mới</div>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-group" style={{ marginBottom: 16 }}>
              <label className="form-label">Chọn nhóm hỗ trợ cần yêu cầu *</label>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn ${supportKind === 'SUPPLY' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => handleSupportKindChange('SUPPLY')}
                >
                  <Package size={16} />
                  <span>Vật tư</span>
                </button>
                <button
                  type="button"
                  className={`btn ${supportKind === 'SERVICE' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => handleSupportKindChange('SERVICE')}
                >
                  <Stethoscope size={16} />
                  <span>Dịch vụ xã hội &amp; thiết bị</span>
                </button>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Tiêu đề yêu cầu *</label>
                <input
                  className="form-control"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ví dụ: Hỗ trợ gạo, nước sạch hoặc nhu yếu phẩm sau bão"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Mức độ ưu tiên *</label>
                <select className="form-control" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="LOW">Thấp</option>
                  <option value="NORMAL">Bình thường</option>
                  <option value="HIGH">Cao</option>
                  <option value="URGENT">Khẩn cấp</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Địa chỉ nhận hỗ trợ *</label>
                <input
                  className="form-control"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Số nhà, đường, tổ dân phố, phường"
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Mô tả hoàn cảnh / Chi tiết</label>
              <textarea
                className="form-control"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Số nhân khẩu, tình trạng ngập lụt / khó khăn..."
              />
            </div>

            {supportKind === 'SERVICE' ? (
              <div className="form-grid" style={{ marginBottom: 14, alignItems: 'start' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Chọn dịch vụ xã hội / thiết bị *</label>
                  <div className="combobox-wrap">
                    <input
                      className="form-control"
                      value={
                        serviceQuery ||
                        servicesCatalog.find((s) => String(s.id) === String(selectedServiceId))?.name ||
                        ''
                      }
                      onFocus={() => setOpenServiceSuggest(true)}
                      onBlur={() => setTimeout(() => setOpenServiceSuggest(false), 160)}
                      onChange={(e) => {
                        const val = e.target.value;
                        setServiceQuery(val);
                        const exact = servicesCatalog.find((s) => normalizeText(s.name) === normalizeText(val));
                        setSelectedServiceId(exact ? String(exact.id) : '');
                        if (exact && !serviceQuantity) setServiceQuantity(1);
                        setOpenServiceSuggest(true);
                      }}
                      placeholder="Nhập hoặc chọn dịch vụ xã hội / thiết bị..."
                      autoComplete="off"
                      required
                    />
                    {openServiceSuggest && (
                      <div className="combobox-dropdown">
                        {getServiceSuggestions(serviceQuery).length > 0 ? (
                          <>
                            <div className="combobox-section-label">Gợi ý dịch vụ xã hội &amp; thiết bị</div>
                            {getServiceSuggestions(serviceQuery).map((svc) => (
                              <button
                                key={svc.id}
                                type="button"
                                className={`combobox-option ${String(selectedServiceId) === String(svc.id) ? 'selected' : ''}`}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  setSelectedServiceId(String(svc.id));
                                  setServiceQuery(svc.name);
                                  if (!serviceQuantity) setServiceQuantity(1);
                                  setOpenServiceSuggest(false);
                                }}
                              >
                                <span>{svc.name}</span>
                                <span className="combobox-option-meta">
                                  Còn {svc.availableQuantity ?? 0}
                                </span>
                              </button>
                            ))}
                          </>
                        ) : (
                          <div className="combobox-empty">Không tìm thấy dịch vụ hoặc thiết bị phù hợp.</div>
                        )}
                      </div>
                    )}
                  </div>
                  {servicesCatalog.length === 0 && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-light)', marginTop: 6 }}>
                      Hiện chưa có dịch vụ hoặc thiết bị nào đang mở trong danh mục.
                    </div>
                  )}
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Số lượng yêu cầu *</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className="form-control"
                    value={serviceQuantity}
                    onChange={(e) => setServiceQuantity(e.target.value)}
                    placeholder="Nhập số lượng"
                    required
                  />
                </div>
              </div>
            ) : (
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <label className="form-label" style={{ margin: 0 }}>
                    Danh sách vật tư cần hỗ trợ *
                  </label>
                  <button type="button" className="btn btn-outline btn-sm" onClick={addLine}>+ Thêm dòng</button>
                </div>
                {lines.map((line, idx) => {
                  const available = stockMap.get(String(line.itemId)) ?? 0;
                  const totalForItem = lines
                    .filter((l) => String(l.itemId) === String(line.itemId))
                    .reduce((sum, l) => sum + Number(l.requestedQuantity || 0), 0);
                  const overStock = Boolean(line.itemId) && (Number(line.requestedQuantity || 0) > available || totalForItem > available);
                  const displayName =
                    line.itemName ||
                    itemsCatalog.find((it) => String(it.id) === String(line.itemId))?.name ||
                    '';
                  const suggestions = getSupplySuggestions(displayName);
                  return (
                    <div key={idx} className="form-grid" style={{ gap: 10, marginBottom: 10, alignItems: 'start' }}>
                      <div className="combobox-wrap">
                        <input
                          className="form-control"
                          value={displayName}
                          onFocus={() => setOpenSuggestIdx(idx)}
                          onBlur={() => setTimeout(() => setOpenSuggestIdx((cur) => (cur === idx ? null : cur)), 160)}
                          onChange={(e) => handleSupplyInputChange(idx, e.target.value)}
                          placeholder="Nhập hoặc chọn vật tư (VD: Gạo, Mì gói, Nước sạch...)"
                          autoComplete="off"
                          required
                        />
                        {openSuggestIdx === idx && (
                          <div className="combobox-dropdown">
                            {suggestions.length > 0 ? (
                              <>
                                <div className="combobox-section-label">Gợi ý vật tư trong kho</div>
                                {suggestions.map((item) => {
                                  const avail = stockMap.get(String(item.id)) ?? 0;
                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      className={`combobox-option ${String(line.itemId) === String(item.id) ? 'selected' : ''}`}
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        selectSupplySuggestion(idx, item);
                                      }}
                                    >
                                      <span>{item.name}</span>
                                      <span className="combobox-option-meta">
                                        Còn {formatQty(avail)} {item.unit?.symbol || 'đv'}
                                      </span>
                                    </button>
                                  );
                                })}
                              </>
                            ) : (
                              <div className="combobox-empty">Không tìm thấy vật tư phù hợp trong kho.</div>
                            )}
                          </div>
                        )}
                      </div>
                      <div>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          className="form-control"
                          style={overStock ? { borderColor: 'var(--danger)' } : undefined}
                          value={line.requestedQuantity}
                          onChange={(e) => updateLine(idx, 'requestedQuantity', e.target.value)}
                          placeholder="Số lượng"
                          required
                        />
                        {overStock && (
                          <div style={{ color: '#DC2626', fontSize: '0.78rem', fontWeight: 600, marginTop: 4 }}>
                            Kho hiện tại không đủ số lượng bạn nhập
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <input
                          className="form-control"
                          value={line.note}
                          onChange={(e) => updateLine(idx, 'note', e.target.value)}
                          placeholder="Ghi chú thêm"
                        />
                        {lines.length > 1 && (
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => removeLine(idx)}>Xóa</button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Đính kèm ảnh / hồ sơ minh chứng (Chọn từ máy hoặc dán URL)</label>
                <div className="file-upload-box">
                  <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                    <Upload size={15} strokeWidth={1.85} />
                    <span>{uploadingFile ? 'Đang tải lên...' : 'Chọn ảnh từ máy'}</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      style={{ display: 'none' }}
                      onChange={handleEvidenceFilePick}
                      disabled={uploadingFile}
                    />
                  </label>
                  <input
                    className="form-control"
                    style={{ flex: 1, minWidth: 180 }}
                    value={evidenceUrl}
                    onChange={(e) => { setEvidenceUrl(e.target.value); setEvidenceFileName(''); }}
                    placeholder="Hoặc dán URL https://... (tùy chọn)"
                  />
                </div>
                {evidenceUrl && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                    {evidenceType === 'IMAGE' && (
                      <img src={evidenceUrl} alt="Xem trước minh chứng" className="upload-preview-thumb" />
                    )}
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-mid)' }}>
                      Đã chọn: <strong>{evidenceFileName || evidenceUrl}</strong>
                    </div>
                  </div>
                )}
              </div>
              <div className="form-group">
                <label className="form-label">Loại tệp minh chứng</label>
                <select className="form-control" value={evidenceType} onChange={(e) => setEvidenceType(e.target.value)}>
                  <option value="IMAGE">Hình ảnh hiện trạng</option>
                  <option value="DOCUMENT">Hồ sơ xác nhận / Giấy tờ</option>
                </select>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Đang gửi yêu cầu...' : 'Gửi yêu cầu hỗ trợ'}
            </button>
          </form>
        </div>
      </div>

      {readyPickupRequests.length > 0 && (
        <div className="card" style={{ overflow: 'visible' }}>
          <div className="card-header">
            <div className="card-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <PackageCheck size={18} strokeWidth={1.85} style={{ color: 'var(--primary)' }} />
              <span>Đơn chờ nhận tại điểm tập kết ({readyPickupRequests.length})</span>
            </div>
          </div>
          <div className="card-body">
            <div className="grid-2">
              {readyPickupRequests.map((req) => {
                const alloc = pickupByRequestId.get(req.id);
                const deadline = req.approvedAt ? new Date(new Date(req.approvedAt).getTime() + 24 * 60 * 60 * 1000) : null;
                return (
                  <div key={req.id} style={{ padding: 16, borderRadius: 12, border: '1px solid var(--primary-border)', background: 'var(--primary-soft)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <span style={{ fontFamily: 'monospace', fontWeight: 800, fontSize: '0.96rem', color: 'var(--primary)' }}>
                        Mã đơn: {alloc?.allocationCode || req.requestCode}
                      </span>
                      <StatusBadge status={req.status} />
                    </div>
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>{req.title}</div>
                    <div style={{ fontSize: '0.83rem', color: 'var(--text-mid)', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Clock size={14} strokeWidth={1.8} />
                      <span>Hạn nhận tại kho (24h): <strong>{deadline ? formatDateTime(deadline) : 'Trong 24 giờ'}</strong></span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-light)', marginTop: 4 }}>
                      Quá 24 giờ chưa nhận, đơn hàng sẽ tự động hủy và hoàn trả vật tư về kho.
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="card" style={{ overflow: 'visible' }}>
        <div className="card-header">
          <div className="card-title">Lịch sử yêu cầu đã gửi ({requests.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã yêu cầu</th>
                <th>Tiêu đề</th>
                <th>Địa chỉ giao</th>
                <th>Ưu tiên</th>
                <th>Trạng thái</th>
                <th>Ngày gửi</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7}>Đang tải...</td></tr>
              ) : requests.length === 0 ? (
                <tr><td colSpan={7}>Bạn chưa gửi yêu cầu hỗ trợ nào.</td></tr>
              ) : (
                requests.map((req) => (
                  <tr key={req.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{req.requestCode}</td>
                    <td>
                      <strong>{req.title}</strong>
                      {req.description && <div style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>{req.description}</div>}
                    </td>
                    <td>{req.deliveryAddress}</td>
                    <td><PriorityBadge priority={req.priority} /></td>
                    <td><StatusBadge status={req.status} /></td>
                    <td>{formatDate(req.createdAt)}</td>
                    <td>
                      <RowActionMenu
                        actions={[
                          { label: 'Chi tiết & Minh chứng', icon: Eye, variant: 'primary', onClick: () => openDetail(req) },
                          req.status === 'PENDING' && {
                            label: 'Hủy yêu cầu',
                            icon: XCircle,
                            variant: 'danger',
                            dividerBefore: true,
                            onClick: () => handleCancel(req.id),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-header">
          <div className="card-title">Yêu cầu dịch vụ xã hội đã đăng ký ({myServiceRegs.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Dịch vụ / Thiết bị</th>
                <th>Nội dung chi tiết</th>
                <th>Trạng thái</th>
                <th>Ngày đăng ký</th>
              </tr>
            </thead>
            <tbody>
              {myServiceRegs.length === 0 ? (
                <tr><td colSpan={4}>Bạn chưa gửi yêu cầu dịch vụ xã hội nào.</td></tr>
              ) : (
                myServiceRegs.map((reg) => (
                  <tr key={reg.id}>
                    <td><strong>{reg.service?.name || '—'}</strong></td>
                    <td>{reg.requestDetails || '—'}</td>
                    <td><StatusBadge status={reg.status} /></td>
                    <td>{formatDate(reg.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Chi tiết yêu cầu {detail.request.requestCode}</h3>
                <StatusBadge status={detail.request.status} />
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDetail(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 12 }}>
                <strong>Tiêu đề:</strong> {detail.request.title}<br />
                <strong>Địa chỉ giao:</strong> {detail.request.deliveryAddress}<br />
                <strong>Mô tả:</strong> {detail.request.description || '—'}
              </p>

              <h4 style={{ marginBottom: 8 }}>Vật tư trong yêu cầu</h4>
              <table className="data-table" style={{ marginBottom: 18 }}>
                <thead>
                  <tr>
                    <th>Vật tư</th>
                    <th>Số lượng yêu cầu</th>
                    <th>Số lượng được duyệt</th>
                    <th>Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.length === 0 ? (
                    <tr><td colSpan={4}>Chưa có dòng vật tư.</td></tr>
                  ) : (
                    detail.items.map((line) => (
                      <tr key={line.id}>
                        <td>{line.item?.name}</td>
                        <td>{formatQty(line.requestedQuantity)} {line.item?.unit?.symbol}</td>
                        <td><strong>{formatQty(line.approvedQuantity)} {line.item?.unit?.symbol}</strong></td>
                        <td>{line.note || '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>

              <h4 style={{ marginBottom: 8 }}>Hồ sơ &amp; Minh chứng đính kèm ({detail.attachments.length})</h4>
              {detail.attachments.length === 0 ? (
                <p style={{ color: 'var(--text-light)', marginBottom: 10 }}>Chưa có tệp minh chứng.</p>
              ) : (
                <div className="media-thumb-grid">
                  {detail.attachments.map((att) => {
                    const isImg = att.fileType === 'IMAGE' || /\.(png|jpe?g|gif|webp|bmp)$/i.test(att.fileUrl || '');
                    return (
                      <a key={att.id} href={att.fileUrl} target="_blank" rel="noreferrer" className="media-thumb-card">
                        {isImg ? (
                          <img src={att.fileUrl} alt="Minh chứng" />
                        ) : (
                          <div style={{ padding: 14, fontSize: '0.8rem', fontWeight: 700, color: 'var(--navy-mid)' }}>📄 {att.fileType}</div>
                        )}
                        <div style={{ padding: '6px 8px', fontSize: '0.74rem', color: 'var(--blue-coord)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          Mở tệp
                        </div>
                      </a>
                    );
                  })}
                </div>
              )}

              <div className="file-upload-box" style={{ marginBottom: 10 }}>
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                  <Upload size={15} strokeWidth={1.85} />
                  <span>{uploadingFile ? 'Đang tải...' : 'Tải ảnh / tệp từ máy tính'}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    style={{ display: 'none' }}
                    onChange={handleDetailFilePick}
                    disabled={uploadingFile}
                  />
                </label>
              </div>

              <form onSubmit={handleAddAttachment} className="form-grid" style={{ alignItems: 'end' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Bổ sung URL minh chứng</label>
                  <input
                    className="form-control"
                    value={newAttUrl}
                    onChange={(e) => setNewAttUrl(e.target.value)}
                    placeholder="https://..."
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Loại</label>
                  <select className="form-control" value={newAttType} onChange={(e) => setNewAttType(e.target.value)}>
                    <option value="IMAGE">Hình ảnh</option>
                    <option value="DOCUMENT">Hồ sơ / PDF</option>
                  </select>
                </div>
                <button type="submit" className="btn btn-primary btn-sm">+ Đính kèm</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
