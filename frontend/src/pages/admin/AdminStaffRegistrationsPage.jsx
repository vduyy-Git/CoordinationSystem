import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { adminApi } from '../../api/endpoints';
import { StatusBadge } from '../../components/StatusBadge';
import RowActionMenu from '../../components/RowActionMenu';
import { formatDateTime } from '../../utils/format';

export default function AdminStaffRegistrationsPage() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = () => {
    adminApi
      .staffRegistrations()
      .then(setRows)
      .catch((err) => setError(err.message));
  };

  useEffect(() => {
    loadData();
  }, []);

  const decide = async (id, action) => {
    setError('');
    setMessage('');
    try {
      if (action === 'approve') await adminApi.approveStaff(id);
      else await adminApi.rejectStaff(id);
      setMessage(action === 'approve' ? 'Đã duyệt hồ sơ cán bộ và cấp tài khoản COORDINATOR.' : 'Đã từ chối hồ sơ cán bộ.');
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Duyệt hồ sơ đăng ký cán bộ</h1>
          <p>Xem xét hồ sơ cán bộ điều phối nộp từ cổng đăng ký và phê duyệt quyền truy cập</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {message && <div className="alert alert-success">{message}</div>}

      <div className="card">
        <div className="card-header">
          <div className="card-title">Danh sách hồ sơ cán bộ ({rows.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Họ tên</th>
                <th>Email công vụ</th>
                <th>Số điện thoại</th>
                <th>Phòng ban / Đơn vị</th>
                <th>Ngày gửi</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7}>Chưa có hồ sơ đăng ký cán bộ nào.</td></tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.fullName}</strong></td>
                    <td>{r.email}</td>
                    <td>{r.phone || '—'}</td>
                    <td>{r.department}</td>
                    <td>{formatDateTime(r.createdAt)}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td>
                      {r.status === 'PENDING' ? (
                        <RowActionMenu
                          actions={[
                            { label: 'Phê duyệt', icon: CheckCircle2, variant: 'success', onClick: () => decide(r.id, 'approve') },
                            { label: 'Từ chối', icon: XCircle, variant: 'danger', dividerBefore: true, onClick: () => decide(r.id, 'reject') },
                          ]}
                        />
                      ) : (
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>
                          Đã xử lý {r.reviewedAt ? `(${formatDateTime(r.reviewedAt)})` : ''}
                        </span>
                      )}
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
