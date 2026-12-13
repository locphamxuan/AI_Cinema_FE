import { SectionTabs } from '@/features/admin/components/SectionTabs';
import { DeviceMonitorPanel } from '@/features/devices/DeviceMonitorPanel';
import { DeviceTablePanel } from '@/features/devices/DeviceTablePanel';
import { PERMISSION } from '@/lib/permissions';

/** MF-4: the table of every member device, and the accounts whose devices look shared. */
export default function Page() {
  return (
    <SectionTabs
      title="Thiết bị thành viên"
      description="Quản lý thiết bị của thành viên và theo dõi tài khoản có dấu hiệu dùng chung."
      tabs={[
        { key: 'list', label: 'Danh sách thiết bị', permission: PERMISSION.USER_READ, content: <DeviceTablePanel /> },
        { key: 'sharing', label: 'Thống kê và tài khoản dùng chung', permission: PERMISSION.USER_READ, content: <DeviceMonitorPanel /> },
      ]}
    />
  );
}
