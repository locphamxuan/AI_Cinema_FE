import { PERMISSION } from '@/lib/permissions';
import { PermissionGate } from '@/components/auth/PermissionGate';
import { SectionTabs } from '@/features/admin/components/SectionTabs';
import { ContractFeesTab } from '@/features/finance/ContractFeesTab';
import { FilmProfitTab } from '@/features/finance/FilmProfitTab';
import { SettlementTab } from '@/features/finance/SettlementTab';

/** MF-5 Financial Dashboard and studio revenue sharing: Admin only (finance:report.read, finance:settlement.manage). */
export default function Page() {
  return (
    <PermissionGate permission={PERMISSION.FINANCE_REPORT_READ}>
    <SectionTabs
      title="Tài chính"
      tabs={[
        { key: 'profit', label: 'Lợi nhuận từng phim', permission: PERMISSION.FINANCE_REPORT_READ, content: <FilmProfitTab /> },
        { key: 'settlements', label: 'Quyết toán Hãng phim', permission: PERMISSION.FINANCE_SETTLEMENT_MANAGE, content: <SettlementTab /> },
        { key: 'fees', label: 'Phí sản xuất cố định', permission: PERMISSION.FINANCE_SETTLEMENT_MANAGE, content: <ContractFeesTab /> },
      ]}
    />
    </PermissionGate>
  );
}
