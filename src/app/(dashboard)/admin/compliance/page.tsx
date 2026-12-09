import { PERMISSION } from '@/lib/permissions';
import { PermissionGate } from '@/components/auth/PermissionGate';
import { SectionTabs } from '@/features/admin/components/SectionTabs';
import { AiLabelReportTab } from '@/features/compliance/AiLabelReportTab';

/** Regulatory AI label report (Điều 44 Luật 134/2025/QH15): Admin only (compliance:report.read). */
export default function Page() {
  return (
    <PermissionGate permission={PERMISSION.COMPLIANCE_REPORT_READ}>
      <SectionTabs
        title="Báo cáo nhãn AI"
        tabs={[
          { key: 'ai-labels', label: 'Nhật ký nhãn AI', permission: PERMISSION.COMPLIANCE_REPORT_READ, content: <AiLabelReportTab /> },
        ]}
      />
    </PermissionGate>
  );
}
