import { CaretDown as IconCaretDown, CaretUpDown as IconCaretUpDown } from '@phosphor-icons/react';

// Table v2.0 (1473:18913, dibaca 2026-11-24): kolom belum diurutkan memakai caret-up-down 14 netral; kolom aktif caret-down (desc)
// atau caret-up (asc, MUI memutar ikon 180°) berwarna aksen. Dipasang global lewat MuiTableSortLabel.defaultProps.IconComponent.
const TableSortIcon = ({ className }: { className?: string }) => (
  <span className={className} aria-hidden>
    <IconCaretUpDown className="LippoSortIcon-idle" size={14} />
    <IconCaretDown className="LippoSortIcon-active" size={14} />
  </span>
);

export default TableSortIcon;
