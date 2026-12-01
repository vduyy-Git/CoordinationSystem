import React, { useEffect, useState } from 'react';
import { serviceApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDate } from '../../utils/format';

export default function CoordServiceRegistrationsPage() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = () => {
    serviceApi
      .allRegistrations()
      .then(setRows)
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateStatus = async (id, value) => {
    setError('');
    setMessage('');
    try {
      await serviceApi.updateRegistrationStatus(id, value);
      setMessage(`Đã cập nhật trạng thái đăng ký -> ${value}.`);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Duyệt đăng ký dịch vụ xã hội</h1>
          <p>Xem xét hồ sơ đăng ký dịch vụ xã hội của người dân và cập nhật trạng thái xử lý</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Danh sách đăng ký dịch vụ ({rows.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Người dân</th>
                <th>Dịch vụ đăng ký</th>
                <th>Nội dung chi tiết</th>
                <th>Ngày đăng ký</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6}>Chưa có đăng ký dịch vụ nào.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <strong>{r.user?.fullName || '—'}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-light)' }}>{r.user?.phone || r.user?.email}</div>
                    </td>
                    <td>{r.service?.name || '—'}</td>
                    <td>{r.requestDetails || '—'}</td>
                    <td>{formatDate(r.createdAt)}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {r.status === 'PENDING' && (
                          <>
                            <button type="button" className="btn btn-success btn-sm" onClick={() => updateStatus(r.id, 'APPROVED')}>
                              Duyệt
                            </button>
                            <button type="button" className="btn btn-danger btn-sm" onClick={() => updateStatus(r.id, 'REJECTED')}>
                              Từ chối
                            </button>
                          </>
                        )}
                        {r.status === 'APPROVED' && (
                          <button type="button" className="btn btn-primary btn-sm" onClick={() => updateStatus(r.id, 'COMPLETED')}>
                            Đánh dấu hoàn tất
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
