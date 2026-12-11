'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import type { PaymentInput } from '@/types/settlement';
import { todayInVietnam } from './settlementLabels';
import { vnd } from './financeFormat';

/**
 * Records a transfer the Admin made outside the system (RS-12): amount, day, bank reference. It never exceeds what
 * is still owed, which the backend checks again.
 */
export function PaymentModal({
  open,
  title,
  owedVnd,
  busy,
  onClose,
  onSubmit,
}: {
  open: boolean;
  title: string;
  owedVnd: number;
  busy: boolean;
  onClose: () => void;
  onSubmit: (input: PaymentInput) => void;
}) {
  const [amount, setAmount] = useState(String(owedVnd));
  const [paidOn, setPaidOn] = useState(todayInVietnam());
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const amountVnd = Number(amount.replace(/[.\s,]/g, ''));
  const amountProblem =
    !Number.isInteger(amountVnd) || amountVnd < 1
      ? 'Nhập số tiền dương.'
      : amountVnd > owedVnd
        ? `Không vượt số còn phải trả (${vnd(owedVnd)}).`
        : null;
  const ok = !amountProblem && Boolean(paidOn) && reference.trim().length >= 3;

  return (
    <Modal open={open} onClose={onClose} title={title} subtitle={`Còn phải trả ${vnd(owedVnd)}`} maxWidth="max-w-md" tone="info">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) onSubmit({ amountVnd, paidOn, reference: reference.trim(), ...(note.trim() ? { note: note.trim() } : {}) });
        }}
      >
        <FormField label="Số tiền (VND)" required error={amount.trim() ? amountProblem : null}>
          <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} className={fieldInputClass} aria-label="Số tiền" />
        </FormField>
        <FormField label="Ngày chuyển" required>
          <input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={fieldInputClass} aria-label="Ngày chuyển" />
        </FormField>
        <FormField label="Mã giao dịch ngân hàng" required hint="Ít nhất 3 ký tự.">
          <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} className={fieldInputClass} aria-label="Mã giao dịch" />
        </FormField>
        <FormField label="Ghi chú">
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} className={fieldInputClass} aria-label="Ghi chú" />
        </FormField>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button type="submit" disabled={!ok || busy}>
            Ghi nhận thanh toán
          </Button>
        </div>
      </form>
    </Modal>
  );
}
