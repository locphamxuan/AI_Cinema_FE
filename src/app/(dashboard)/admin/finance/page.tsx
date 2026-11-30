import { PERMISSION } from '@/lib/permissions';
import { PermissionGate } from '@/components/auth/PermissionGate';
import { SectionTabs } from '@/features/admin/components/SectionTabs';
import { FilmProfitTab } from '@/features/finance/FilmProfitTab';

/** MF-5 Financial Dashboard: Admin only (finance:report.read). */
export default function Page() {
  return (
    <PermissionGate permission={PERMISSION.FINANCE_REPORT_READ}>
    <SectionTabs
      title="Tài chính"
      description="Lợi nhuận từng phim (gồm tiền bán tập lẻ và phần chia từ gói Tháng). Số liệu lấy trực tiếp từ sổ sách hệ thống."
      tabs={[
        { key: 'profit', label: 'Lợi nhuận từng phim', permission: PERMISSION.FINANCE_REPORT_READ, content: <FilmProfitTab /> },
      ]}
    />
    </PermissionGate>
  );
}
