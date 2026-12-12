import { PERMISSION } from '@/lib/permissions';
import { PermissionGate } from '@/components/auth/PermissionGate';
import { SectionTabs } from '@/features/admin/components/SectionTabs';
import { CommissionTab } from '@/features/finance/CommissionTab';
import { FilmProfitTab } from '@/features/finance/FilmProfitTab';

/** MF-5 Financial Dashboard and what the studios earn: Admin only (finance:report.read, finance:settlement.manage). */
export default function Page() {
  return (
    <PermissionGate permission={PERMISSION.FINANCE_REPORT_READ}>
    <SectionTabs
      title="Tài chính"
      tabs={[
        { key: 'profit', label: 'Doanh thu và lợi nhuận', permission: PERMISSION.FINANCE_REPORT_READ, content: <FilmProfitTab /> },
        { key: 'commissions', label: 'Hoa hồng Hãng phim', permission: PERMISSION.FINANCE_SETTLEMENT_MANAGE, content: <CommissionTab /> },
      ]}
    />
    </PermissionGate>
  );
}
