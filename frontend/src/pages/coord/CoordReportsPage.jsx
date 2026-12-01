import React, { useEffect, useState } from 'react';
import { adminApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import CountUpNumber from '../../components/CountUpNumber';
import { formatQty } from '../../utils/format';

const DATASETS = [
  ['requests', 'Yêu cầu hỗ trợ'],
  ['donations', 'Quyên góp vật tư'],
  ['allocations', 'Phân bổ nguồn lực'],
  ['inventory', 'Tồn kho vật tư'],
  ['shipments', 'Vận chuyển giao nhận'],
  ['beneficiaries', 'Hộ thụ hưởng'],
  ['summary', 'Báo cáo tổng hợp'],
];

export default function CoordReportsPage() {
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .reportSummary()
      .then(setSummary)
      .catch((err) => setError(err.message));
  }, []);

  const exportCsv = async (dataset) => {
    setError('');
    try {
      await adminApi.exportCsv(dataset);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Thống kê &amp; Báo cáo tổng hợp</h1>
          <p>Phân tích số liệu điều phối theo trạng thái và xuất tệp CSV chuẩn UTF-8 cho Excel</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {summary && (
        <>
          <div className="stat-grid">
            <div className="stat-card blue reveal-text reveal-delay-1"><div className="stat-val"><CountUpNumber value={summary.requests} /></div><div className="stat-label">Tổng yêu cầu hỗ trợ</div></div>
            <div className="stat-card green reveal-text reveal-delay-2"><div className="stat-val"><CountUpNumber value={summary.donations} /></div><div className="stat-label">Tổng phiếu quyên góp</div></div>
            <div className="stat-card reveal-text reveal-delay-3"><div className="stat-val"><CountUpNumber value={summary.allocations} /></div><div className="stat-label">Tổng đợt phân bổ</div></div>
            <div className="stat-card navy reveal-text reveal-delay-4"><div className="stat-val"><CountUpNumber value={summary.shipments} /></div><div className="stat-label">Tổng chuyến giao (<CountUpNumber value={summary.deliveryConfirmations} /> xác nhận)</div></div>
          </div>

          <div className="grid-3">
            {[
              ['Yêu cầu theo trạng thái', summary.requestsByStatus],
              ['Quyên góp theo trạng thái', summary.donationsByStatus],
              ['Chuyến giao theo trạng thái', summary.shipmentsByStatus],
            ].map(([title, map]) => (
              <div key={title} className="card">
                <div className="card-header"><div className="card-title">{title}</div></div>
                <div className="card-body">
                  {Object.entries(map || {}).length === 0 ? (
                    <p style={{ color: 'var(--text-light)' }}>Chưa có dữ liệu.</p>
                  ) : (
                    Object.entries(map || {}).map(([k, v]) => (
                      <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid #eee' }}>
                        <StatusBadge status={k} />
                        <strong>{formatQty(v)}</strong>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="card">
        <div className="card-header"><div className="card-title">Xuất dữ liệu báo cáo CSV</div></div>
        <div className="card-body" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {DATASETS.map(([key, label]) => (
            <button key={key} type="button" className="btn btn-gold" onClick={() => exportCsv(key)}>
              ⬇ Xuất CSV: {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
