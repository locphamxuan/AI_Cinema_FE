'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useResource } from '@/hooks/useResource';
import { productionService } from '@/services/productionService';
import type { Genre } from '@/types/production';

/**
 * Picks the active genre that takes over `source`: its films and the members who followed it move there, then
 * `source` is deleted. A film never ends up with more genres than before (BE POST /genres/:id/merge).
 */
export function GenreMergeModal({
  source,
  busy,
  onClose,
  onMerge,
}: {
  source: Genre | null;
  busy: boolean;
  onClose: () => void;
  onMerge: (targetId: string) => void;
}) {
  const targets = useResource(source ? `admin:genres:merge-targets:${source.id}` : null, productionService.listGenres);
  const [targetId, setTargetId] = useState('');
  const options = (targets.data ?? [])
    .filter((genre) => genre.id !== source?.id)
    .map((genre) => ({ value: genre.id, label: genre.name }));
  const close = () => {
    setTargetId('');
    onClose();
  };

  return (
    <Modal open={source !== null} onClose={close} title="Gộp thể loại" maxWidth="max-w-md">
      <p className="text-sm text-muted-foreground">
        {source &&
          `"${source.name}" đang gắn với ${source.movieCount ?? 0} phim. Các phim và sở thích của thành viên sẽ chuyển sang thể loại được chọn, sau đó "${source.name}" bị xoá khỏi danh sách.`}
      </p>
      <Select
        value={targetId}
        onChange={setTargetId}
        options={options}
        placeholder={targets.loading ? 'Đang tải thể loại…' : 'Chọn thể loại đích'}
        aria-label="Thể loại đích"
      />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={close}>
          Huỷ
        </Button>
        <Button
          disabled={busy || !targetId}
          onClick={() => {
            onMerge(targetId);
            setTargetId('');
          }}
        >
          Gộp
        </Button>
      </div>
    </Modal>
  );
}
