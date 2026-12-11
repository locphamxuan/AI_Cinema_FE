import { AdminPageFrame } from '@/features/admin/components/AdminPageFrame';
import { DeviceMonitorPanel } from '@/features/devices/DeviceMonitorPanel';

export default function Page() {
  return (
    <AdminPageFrame title="Thiết bị thành viên" description="Theo dõi thiết bị và luồng xem của thành viên, gỡ máy hoặc dừng phát khi cần.">
      <DeviceMonitorPanel />
    </AdminPageFrame>
  );
}
