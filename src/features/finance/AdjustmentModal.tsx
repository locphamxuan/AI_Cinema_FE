'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass, fieldTextareaClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { useResource } from '@/hooks/useResource';
import { studioService } from '@/services/studioService';
import type { AdjustmentInput } from '@/types/settlement';
import { monthLabel } from './settlementLabels';

/** A manual adjustment of a studio's draft statement, either way, always with its reason (RS-10). */
export function AdjustmentModal({
  open,
  period,
  busy,
  onClose,
  onSubmit,
}: {
  open: boolean;
  period: string;
  busy: boolean;
  onClose: () => void;
  onSubmit: (input: AdjustmentInput) => void;
}) {
  const studios = useResource(open ? 'finance:studios' : null, () => studioService.list());
  const [studioId, setStudioId] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const amountVnd = Number(amount.replace(/[.\s,]/g, ''));
  const amountOk = amount.trim() !== '' && Number.isInteger(amountVnd) && amountVnd !== 0;
  const ok = Boolean(studioId) && amountOk && reason.trim().length >= 5;

  return (
    <Modal open={open} onClose={onClose} title="Thêm điều chỉnh" subtitle={monthLabel(period)} maxWidth="max-w-md" tone="warning">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onSubmit({ studioId, amountVnd, reason: reason.trim() });
        }}
      >
        <FormField label="Hãng phim" required>
          <Select
            value={studioId}
            onChange={setStudioId}
            placeholder={studios.loading ? 'Đang tải…' : 'Chọn hãng phim'}
            options={(studios.data ?? []).map((s) => ({ value: s.id, label: s.name }))}
            aria-label="Hãng phim"
          />
        </FormField>
        <FormField
          label="Số tiền (VND)"
          required
          hint="Số dương cộng thêm cho Hãng phim, số âm trừ bớt."
          error={amount.trim() && !amountOk ? 'Nhập số nguyên khác 0.' : null}
        >
          <input value={amount} onChange={(e) => setAmount(e.target.value)} className={fieldInputClass} aria-label="Số tiền điều chỉnh" />
        </FormField>
        <FormField label="Lý do" required hint="Ít nhất 5 ký tự; Hãng phim thấy lý do này trên bảng kê.">
          <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} className={fieldTextareaClass} aria-label="Lý do" />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" disabled={!ok || busy}>
            Thêm điều chỉnh
          </Button>
        </div>
      </form>
    </Modal>
  );
}
