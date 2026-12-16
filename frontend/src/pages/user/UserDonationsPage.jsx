import React, { useEffect, useState } from 'react';
import { Eye, Package, Stethoscope, Upload, XCircle } from 'lucide-react';
import { catalogApi, donationApi, fileApi, profileApi, serviceApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import { clearFormDraft, DONATION_TYPE_LABELS, formatDate, formatQty, readFormDraft, saveFormDraft } from '../../utils/format';

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export default function UserDonationsPage() {
  const [donations, setDonations] = useState([]);
  const [itemsCatalog, setItemsCatalog] = useState([]);
  const [servicesCatalog, setServicesCatalog] = useState([]);
  const [unitsCatalog, setUnitsCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const initialDraft = React.useMemo(() => readFormDraft('draft_user_donations') || {}, []);
  const [donationKind, setDonationKind] = useState(
    initialDraft.donationKind === 'SERVICE' ? 'SERVICE' : 'SUPPLY'
  ); // 'SUPPLY' | 'SERVICE'
  const [pickupAddress, setPickupAddress] = useState(initialDraft.pickupAddress || '');
  const [donationType, setDonationType] = useState(initialDraft.donationType || 'DONATED');
  const [note, setNote] = useState(initialDraft.note || '');
  const [lines, setLines] = useState(
    Array.isArray(initialDraft.lines) && initialDraft.lines.length > 0
      ? initialDraft.lines
      : [{ itemId: '', itemName: '', unitId: '', unitLabel: 'thùng', offeredQuantity: 10, itemCondition: 'NEW' }]
  );
  const [openSuggestIdx, setOpenSuggestIdx] = useState(null);
  const [imageUrl, setImageUrl] = useState(initialDraft.imageUrl || '');
  const [imageFileName, setImageFileName] = useState(initialDraft.imageFileName || '');
  const [uploadingFile, setUploadingFile] = useState(false);

  useEffect(() => {
    saveFormDraft('draft_user_donations', {
      donationKind,
      pickupAddress,
      donationType,
      note,
      lines,
      imageUrl,
      imageFileName,
    });
  }, [donationKind, pickupAddress, donationType, note, lines, imageUrl, imageFileName]);

  const [detail, setDetail] = useState(null);
  const [newImgUrl, setNewImgUrl] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [donRows, catRows, svcRows, unitRows, prof] = await Promise.all([
        donationApi.mine(),
        catalogApi.items(),
        serviceApi.publicCatalog().catch(() => []),
        catalogApi.units().catch(() => []),
        profileApi.get().catch(() => null),
      ]);
      setDonations(donRows);
      setItemsCatalog(catRows);
      setServicesCatalog(Array.isArray(svcRows) ? svcRows : []);
      setUnitsCatalog(Array.isArray(unitRows) ? unitRows : []);
      if (!pickupAddress && prof?.address) {
        setPickupAddress([prof.address, prof.ward].filter(Boolean).join(', '));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const defaultUnitId = unitsCatalog[0]?.id ? String(unitsCatalog[0].id) : '';
  const unitOptions = React.useMemo(() => {
    const base = unitsCatalog.map((u) => ({
      id: String(u.id),
      symbol: u.symbol || u.unitName,
      label: u.unitName && u.symbol && u.unitName.toLowerCase() !== u.symbol.toLowerCase()
        ? `${u.symbol} (${u.unitName})`
        : (u.symbol || u.unitName),
    }));
    const existing = new Set(base.map((b) => String(b.symbol).toLowerCase()));
    ['thùng', 'gói', 'kg', 'cái', 'hộp', 'chai', 'bộ', 'lít', 'chiếc'].forEach((sym) => {
      if (!existing.has(sym.toLowerCase())) {
        base.push({ id: '', symbol: sym, label: sym });
      }
    });
    return base;
  }, [unitsCatalog]);

  const handleDonationKindChange = (nextKind) => {
    setDonationKind(nextKind);
    setOpenSuggestIdx(null);
    setLines([
      {
        itemId: '',
        itemName: '',
        unitId: defaultUnitId,
        unitLabel: nextKind === 'SERVICE' ? 'bộ' : (unitOptions[0]?.symbol || 'thùng'),
        offeredQuantity: nextKind === 'SERVICE' ? 1 : 10,
        itemCondition: 'NEW',
      },
    ]);
  };

  const addLine = () => {
    setLines([
      ...lines,
      {
        itemId: '',
        itemName: '',
        unitId: defaultUnitId,
        unitLabel: donationKind === 'SERVICE' ? 'bộ' : (unitOptions[0]?.symbol || 'thùng'),
        offeredQuantity: donationKind === 'SERVICE' ? 1 : 5,
        itemCondition: 'NEW',
      },
    ]);
  };

  const removeLine = (idx) => {
    if (lines.length <= 1) return;
    setLines(lines.filter((_, i) => i !== idx));
    if (openSuggestIdx === idx) setOpenSuggestIdx(null);
  };

  const updateLine = (idx, patch) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, ...patch } : l)));
  };

  const handleItemInputChange = (idx, rawValue) => {
    if (donationKind === 'SERVICE') {
      updateLine(idx, {
        itemName: rawValue,
        itemId: '',
      });
      setOpenSuggestIdx(idx);
      return;
    }
    const exact = itemsCatalog.find(
      (item) => normalizeText(item.name) === normalizeText(rawValue)
    );
    updateLine(idx, {
      itemName: rawValue,
      itemId: exact ? String(exact.id) : '',
      unitId: exact?.unit?.id ? String(exact.unit.id) : lines[idx]?.unitId || defaultUnitId,
      unitLabel: exact?.unit?.symbol || lines[idx]?.unitLabel || 'thùng',
    });
    setOpenSuggestIdx(idx);
  };

  const selectSuggestion = (idx, item) => {
    if (donationKind === 'SERVICE') {
      updateLine(idx, {
        itemId: '',
        itemName: item.name,
        unitId: defaultUnitId,
        unitLabel: 'bộ',
      });
      setOpenSuggestIdx(null);
      return;
    }
    updateLine(idx, {
      itemId: String(item.id),
      itemName: item.name,
      unitId: item.unit?.id ? String(item.unit.id) : defaultUnitId,
      unitLabel: item.unit?.symbol || 'thùng',
    });
    setOpenSuggestIdx(null);
  };

  const getSuggestions = (query) => {
    const q = normalizeText(query);
    if (donationKind === 'SERVICE') {
      if (!q) return servicesCatalog.slice(0, 8);
      return servicesCatalog
        .filter(
          (svc) =>
            normalizeText(svc.name).includes(q) ||
            normalizeText(svc.description).includes(q)
        )
        .slice(0, 8);
    }
    if (!q) return itemsCatalog.slice(0, 8);
    return itemsCatalog
      .filter(
        (item) =>
          normalizeText(item.name).includes(q) ||
          normalizeText(item.category?.name).includes(q)
      )
      .slice(0, 8);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const validLines = lines
        .filter((l) => (l.itemId || l.itemName.trim()) && Number(l.offeredQuantity) > 0)
        .map((l) => {
          const matched =
            l.itemId
              ? itemsCatalog.find((it) => String(it.id) === String(l.itemId))
              : itemsCatalog.find((it) => normalizeText(it.name) === normalizeText(l.itemName));

          if (donationKind === 'SUPPLY' && matched) {
            return {
              itemId: Number(matched.id),
              unitId: l.unitId ? Number(l.unitId) : null,
              unitLabel: l.unitLabel || matched.unit?.symbol || null,
              offeredQuantity: Number(l.offeredQuantity),
              itemCondition: l.itemCondition || 'NEW',
            };
          }
          return {
            itemId: null,
            customItemName: l.itemName.trim(),
            unitId: l.unitId ? Number(l.unitId) : null,
            unitLabel: l.unitLabel || null,
            offeredQuantity: Number(l.offeredQuantity),
            itemCondition: l.itemCondition || 'NEW',
          };
        });

      if (validLines.length === 0) {
        throw new Error(
          donationKind === 'SERVICE'
            ? 'Vui lòng chọn hoặc nhập ít nhất 1 dịch vụ xã hội / thiết bị trao tặng.'
            : 'Vui lòng chọn hoặc nhập ít nhất 1 vật tư trao tặng.'
        );
      }

      const rawNote = note.trim();
      const finalNote =
        donationKind === 'SERVICE'
          ? (rawNote.startsWith('[Dịch vụ') ? rawNote : `[Dịch vụ xã hội & thiết bị]${rawNote ? ` ${rawNote}` : ''}`)
          : (rawNote || null);

      const created = await donationApi.create({
        pickupAddress: pickupAddress.trim(),
        donationType,
        note: finalNote,
        items: validLines,
      });
      if (imageUrl.trim()) {
        await donationApi.addImage(created.id, imageUrl.trim(), imageFileName || 'donation-photo');
      }
      clearFormDraft('draft_user_donations');
      setNote('');
      setImageUrl('');
      setImageFileName('');
      setLines([{ itemId: '', itemName: '', unitId: defaultUnitId, unitLabel: unitOptions[0]?.symbol || 'thùng', offeredQuantity: 10, itemCondition: 'NEW' }]);
      setMessage(`Đã tạo phiếu trao tặng ${created.donationCode}. Điều phối viên sẽ kiểm duyệt và nhập kho.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Bạn muốn hủy phiếu trao tặng đang chờ duyệt này?')) return;
    setError('');
    try {
      await donationApi.cancel(id);
      setMessage('Đã hủy phiếu trao tặng.');
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const openDetail = async (donation) => {
    setError('');
    try {
      const [donItems, images] = await Promise.all([
        donationApi.itemsByDonation(donation.id),
        donationApi.imagesByDonation(donation.id).catch(() => []),
      ]);
      setDetail({ donation, items: donItems, images });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleImageFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingFile(true);
    try {
      const uploaded = await fileApi.upload(file);
      setImageUrl(uploaded.url);
      setImageFileName(uploaded.fileName || file.name);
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
      await donationApi.addImage(detail.donation.id, uploaded.url, uploaded.fileName || file.name);
      await openDetail(detail.donation);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleAddImage = async (e) => {
    e.preventDefault();
    if (!detail || !newImgUrl.trim()) return;
    try {
      await donationApi.addImage(detail.donation.id, newImgUrl.trim(), 'donation-image');
      setNewImgUrl('');
      await openDetail(detail.donation);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Trao tặng vật tư (Quyên góp)</h1>
          <p>Đóng góp lương thực, nhu yếu phẩm và thiết bị an sinh cho cộng đồng</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card" style={{ overflow: 'visible' }}>
        <div className="card-header">
          <div className="card-title">+ Đăng ký trao tặng vật tư mới</div>
        </div>
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-group" style={{ marginBottom: 16 }}>
              <label className="form-label">Chọn nhóm trao tặng *</label>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className={`btn ${donationKind === 'SUPPLY' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => handleDonationKindChange('SUPPLY')}
                >
                  <Package size={16} />
                  <span>Vật tư</span>
                </button>
                <button
                  type="button"
                  className={`btn ${donationKind === 'SERVICE' ? 'btn-primary' : 'btn-outline'}`}
                  onClick={() => handleDonationKindChange('SERVICE')}
                >
                  <Stethoscope size={16} />
                  <span>Dịch vụ xã hội &amp; thiết bị</span>
                </button>
              </div>
            </div>

            <div className="form-grid">
              <div className="form-group">
                <label className="form-label">Hình thức trao tặng *</label>
                <select className="form-control" value={donationType} onChange={(e) => setDonationType(e.target.value)}>
                  <option value="DONATED">Quyên góp trực tiếp (DONATED)</option>
                  <option value="SPONSORED">Tài trợ / Đồng hành (SPONSORED)</option>
                  <option value="PROVIDED">Cung cấp nguồn lực (PROVIDED)</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Địa điểm tập kết / Lấy hàng *</label>
                <input
                  className="form-control"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="Địa chỉ tiếp nhận vật tư quyên góp"
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Ảnh minh họa vật tư (Chọn từ máy hoặc dán URL)</label>
                <div className="file-upload-box">
                  <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                    <Upload size={15} strokeWidth={1.85} />
                    <span>{uploadingFile ? 'Đang tải ảnh...' : 'Chọn ảnh từ máy'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleImageFilePick}
                      disabled={uploadingFile}
                    />
                  </label>
                  <input
                    className="form-control"
                    style={{ flex: 1, minWidth: 160 }}
                    value={imageUrl}
                    onChange={(e) => { setImageUrl(e.target.value); setImageFileName(''); }}
                    placeholder="Hoặc dán URL https://..."
                  />
                </div>
                {imageUrl && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                    <img src={imageUrl} alt="Xem trước vật tư" className="upload-preview-thumb" />
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-mid)' }}>
                      Đã chọn: <strong>{imageFileName || imageUrl}</strong>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Ghi chú thêm</label>
              <textarea
                className="form-control"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Thời gian thuận tiện bàn giao, thông tin liên hệ..."
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div>
                  <label className="form-label" style={{ margin: 0 }}>
                    {donationKind === 'SERVICE'
                      ? 'Danh sách dịch vụ xã hội & thiết bị trao tặng *'
                      : 'Danh sách vật tư trao tặng *'}
                  </label>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>
                    {donationKind === 'SERVICE'
                      ? 'Chọn từ danh sách dịch vụ/thiết bị hoặc gõ trực tiếp tên mới bạn muốn đóng góp'
                      : 'Chọn từ danh sách gợi ý hoặc gõ trực tiếp tên vật tư mới bạn muốn trao tặng'}
                  </div>
                </div>
                <button type="button" className="btn btn-outline btn-sm" onClick={addLine}>
                  {donationKind === 'SERVICE' ? '+ Thêm dòng dịch vụ / thiết bị' : '+ Thêm dòng vật tư'}
                </button>
              </div>

              {lines.map((line, idx) => {
                const suggestions = getSuggestions(line.itemName);
                const selectedCatalogItem =
                  donationKind === 'SERVICE'
                    ? servicesCatalog.find((sv) => normalizeText(sv.name) === normalizeText(line.itemName))
                    : line.itemId
                      ? itemsCatalog.find((it) => String(it.id) === String(line.itemId))
                      : null;
                const isCustomNew = Boolean(line.itemName.trim() && !selectedCatalogItem);

                return (
                  <div key={idx} className="donation-line-row">
                    <div className="combobox-wrap">
                      <input
                        className="form-control"
                        value={line.itemName}
                        onFocus={() => setOpenSuggestIdx(idx)}
                        onBlur={() => setTimeout(() => setOpenSuggestIdx((cur) => (cur === idx ? null : cur)), 160)}
                        onChange={(e) => handleItemInputChange(idx, e.target.value)}
                        placeholder={
                          donationKind === 'SERVICE'
                            ? 'Nhập hoặc chọn dịch vụ / thiết bị (VD: Máy phát điện, Xe lăn...)'
                            : 'Nhập hoặc chọn vật tư (VD: Gạo, Mì gói, Chăn mền...)'
                        }
                        autoComplete="off"
                        required
                      />
                      {openSuggestIdx === idx && (
                        <div className="combobox-dropdown">
                          {suggestions.length > 0 && (
                            <>
                              <div className="combobox-section-label">
                                {donationKind === 'SERVICE'
                                  ? 'Gợi ý dịch vụ xã hội & thiết bị'
                                  : 'Gợi ý vật tư trong kho'}
                              </div>
                              {suggestions.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  className={`combobox-option ${
                                    donationKind === 'SERVICE'
                                      ? (normalizeText(line.itemName) === normalizeText(item.name) ? 'selected' : '')
                                      : (String(line.itemId) === String(item.id) ? 'selected' : '')
                                  }`}
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                    selectSuggestion(idx, item);
                                  }}
                                >
                                  <span>{item.name}</span>
                                  <span className="combobox-option-meta">
                                    {donationKind === 'SERVICE'
                                      ? (item.serviceType === 'EQUIPMENT' || item.serviceType === 'MOBILITY' || item.serviceType === 'TEMPORARY_SHELTER' ? 'Thiết bị' : 'Dịch vụ')
                                      : (item.unit?.symbol || 'đv')}
                                  </span>
                                </button>
                              ))}
                            </>
                          )}
                          {isCustomNew && (
                            <button
                              type="button"
                              className="combobox-option combobox-option-new"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                setOpenSuggestIdx(null);
                              }}
                            >
                              <span>
                                + Dùng {donationKind === 'SERVICE' ? 'dịch vụ / thiết bị' : 'vật tư'} mới: <strong>“{line.itemName.trim()}”</strong>
                              </span>
                            </button>
                          )}
                          {suggestions.length === 0 && !isCustomNew && (
                            <div className="combobox-empty">
                              {donationKind === 'SERVICE'
                                ? 'Gõ tên dịch vụ hoặc thiết bị bạn muốn đóng góp...'
                                : 'Gõ tên vật tư bạn muốn trao tặng...'}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <input
                      type="number"
                      min="1"
                      step="1"
                      className="form-control"
                      value={line.offeredQuantity}
                      onChange={(e) => updateLine(idx, { offeredQuantity: e.target.value })}
                      placeholder="Số lượng"
                      required
                    />

                    <select
                      className="form-control"
                      value={line.unitLabel || ''}
                      onChange={(e) => {
                        const chosen = unitOptions.find((u) => u.symbol === e.target.value);
                        updateLine(idx, {
                          unitLabel: e.target.value,
                          unitId: chosen?.id || '',
                        });
                      }}
                      title="Chọn đơn vị tính (thùng, gói, kg, cái...)"
                    >
                      {unitOptions.map((u) => (
                        <option key={`${u.id}-${u.symbol}`} value={u.symbol}>
                          {u.label}
                        </option>
                      ))}
                    </select>

                    <div style={{ display: 'flex', gap: 8 }}>
                      <select
                        className="form-control"
                        value={line.itemCondition}
                        onChange={(e) => updateLine(idx, { itemCondition: e.target.value })}
                      >
                        <option value="NEW">Mới 100%</option>
                        <option value="GOOD">Còn tốt / Sử dụng tốt</option>
                      </select>
                      {lines.length > 1 && (
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => removeLine(idx)}>Xóa</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <button type="submit" className="btn btn-gold" disabled={busy}>
              {busy ? 'Đang gửi...' : 'Gửi phiếu trao tặng vật tư'}
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Lịch sử trao tặng của tôi ({donations.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã quyên góp</th>
                <th>Hình thức</th>
                <th>Địa chỉ tiếp nhận</th>
                <th>Trạng thái</th>
                <th>Ngày tạo</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6}>Đang tải...</td></tr>
              ) : donations.length === 0 ? (
                <tr><td colSpan={6}>Bạn chưa có phiếu trao tặng nào.</td></tr>
              ) : (
                donations.map((d) => (
                  <tr key={d.id}>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{d.donationCode}</td>
                    <td>{DONATION_TYPE_LABELS[d.donationType] || d.donationType}</td>
                    <td>{d.pickupAddress}</td>
                    <td><StatusBadge status={d.status} /></td>
                    <td>{formatDate(d.createdAt)}</td>
                    <td>
                      <RowActionMenu
                        actions={[
                          { label: 'Chi tiết & Ảnh', icon: Eye, variant: 'primary', onClick: () => openDetail(d) },
                          d.status === 'PENDING' && {
                            label: 'Hủy phiếu',
                            icon: XCircle,
                            variant: 'danger',
                            dividerBefore: true,
                            onClick: () => handleCancel(d.id),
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

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Chi tiết quyên góp {detail.donation.donationCode}</h3>
                <StatusBadge status={detail.donation.status} />
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDetail(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: 12 }}>
                <strong>Địa điểm lấy hàng:</strong> {detail.donation.pickupAddress}<br />
                <strong>Ghi chú:</strong> {detail.donation.note || '—'}
              </p>

              <h4 style={{ marginBottom: 8 }}>Danh sách vật tư</h4>
              <table className="data-table" style={{ marginBottom: 18 }}>
                <thead>
                  <tr>
                    <th>Vật tư</th>
                    <th>Đề nghị</th>
                    <th>Đã nhập kho</th>
                    <th>Đã giữ chỗ</th>
                    <th>Đã giao</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((line) => (
                    <tr key={line.id}>
                      <td>{line.item?.name}</td>
                      <td>{formatQty(line.offeredQuantity)} {line.item?.unit?.symbol}</td>
                      <td>{formatQty(line.acceptedQuantity)}</td>
                      <td>{formatQty(line.reservedQuantity)}</td>
                      <td>{formatQty(line.deliveredQuantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <h4 style={{ marginBottom: 8 }}>Hình ảnh quyên góp ({detail.images.length})</h4>
              {detail.images.length > 0 && (
                <div className="media-thumb-grid">
                  {detail.images.map((img) => (
                    <a key={img.id} href={img.imageUrl} target="_blank" rel="noreferrer" className="media-thumb-card">
                      <img src={img.imageUrl} alt={img.fileName || 'Ảnh quyên góp'} />
                      <div style={{ padding: '6px 8px', fontSize: '0.74rem', color: 'var(--blue-coord)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {img.fileName || 'Xem ảnh'}
                      </div>
                    </a>
                  ))}
                </div>
              )}
              <div className="file-upload-box" style={{ marginBottom: 10 }}>
                <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer', margin: 0 }}>
                  <Upload size={15} strokeWidth={1.85} />
                  <span>{uploadingFile ? 'Đang tải...' : 'Chọn ảnh từ máy tính'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleDetailFilePick}
                    disabled={uploadingFile}
                  />
                </label>
              </div>
              <form onSubmit={handleAddImage} style={{ display: 'flex', gap: 8 }}>
                <input
                  className="form-control"
                  value={newImgUrl}
                  onChange={(e) => setNewImgUrl(e.target.value)}
                  placeholder="Dán URL hình ảnh vật tư..."
                  required
                />
                <button type="submit" className="btn btn-primary btn-sm">+ Thêm ảnh</button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
