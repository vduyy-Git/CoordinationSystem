import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pencil } from 'lucide-react';

/**
 * Compact pencil action trigger for table rows.
 * Renders its dropdown in document.body via portal so it is never clipped by overflow-x: auto.
 *
 * actions: Array<{
 *   label: string,
 *   onClick: () => void,
 *   variant?: 'default' | 'success' | 'danger' | 'primary',
 *   icon?: React.ComponentType<{ size?: number, strokeWidth?: number }>,
 *   disabled?: boolean,
 *   dividerBefore?: boolean,
 * }>
 */
export default function RowActionMenu({ actions = [], label = 'Thao tác' }) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const visibleActions = actions.filter(Boolean);

  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      if (!btnRef.current) return;
      const rect = btnRef.current.getBoundingClientRect();
      const menuWidth = 196;
      const estimatedHeight = visibleActions.length * 40 + 16;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

      const left = Math.max(12, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12));
      const top = openUpward ? Math.max(12, rect.top - estimatedHeight - 6) : rect.bottom + 6;
      setCoords({ top, left });
    };

    updatePosition();

    const handleOutside = (e) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target) &&
        btnRef.current &&
        !btnRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleScroll = () => setOpen(false);

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', updatePosition);

    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [open, visibleActions.length]);

  if (visibleActions.length === 0) {
    return <span style={{ color: 'var(--text-muted)' }}>—</span>;
  }

  return (
    <div className="row-action-cell">
      <button
        ref={btnRef}
        type="button"
        className={`row-action-trigger ${open ? 'open' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-label={label}
        aria-expanded={open}
        title={label}
      >
        <Pencil size={15} strokeWidth={1.85} />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            className="row-action-dropdown"
            role="menu"
            style={{ top: coords.top, left: coords.left }}
          >
            {visibleActions.map((act, idx) => {
              const Icon = act.icon;
              return (
                <React.Fragment key={idx}>
                  {act.dividerBefore && <div className="row-action-divider" />}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={act.disabled}
                    className={`row-action-item ${act.variant || 'default'}`}
                    onClick={() => {
                      setOpen(false);
                      act.onClick?.();
                    }}
                  >
                    {Icon && <Icon size={15} strokeWidth={1.8} />}
                    <span>{act.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
}
