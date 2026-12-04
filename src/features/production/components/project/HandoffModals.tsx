'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass, fieldTextareaClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import { seasonLabel } from '@/lib/seasonLabel';
import { studioService } from '@/services/studioService';
import { formatVnd } from '@/lib/format';
import { swapPreview } from '../../lib/studioSwap';
import { useAction } from '@/hooks/useAction';
import { parseVnd } from '@/lib/vnd';
import { useProject } from './ProjectContext';


interface HandoffForm {
  studioName: string;
  studioEmail: string;
  studioPhone: string;
  seasonId: string;
  /** Fixed fee (VND) the brief offers, typed as text. */
  fee: string;
}

/** Studio and season of the new brief a studio change sends; only its PDF is emailed. */
function HandoffFields(props: {
  studioName: string;
  studioEmail: string;
  studioPhone: string;
  seasonId: string;
  onChange: (patch: Partial<HandoffForm>) => void;
}) {
  const { project } = useProject();
  return (
    <>
      <fieldset className="space-y-3">
        <legend className="text-xs font-semibold text-foreground mb-1">Hãng phim nhận bản yêu cầu (nhập tay)</legend>
        <p className="text-[11px] text-muted-foreground">Email đã có trong hệ thống sẽ dùng lại Hãng phim đó.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <FormField label="Tên Hãng phim">
            <input value={props.studioName} onChange={(e) => props.onChange({ studioName: e.target.value })} minLength={2} maxLength={255} className={fieldInputClass} aria-label="Tên Hãng phim" />
          </FormField>
          <FormField label="Email nhận bản yêu cầu">
            <input type="email" value={props.studioEmail} onChange={(e) => props.onChange({ studioEmail: e.target.value })} maxLength={255} className={fieldInputClass} aria-label="Email Hãng phim" />
          </FormField>
        </div>
        <FormField label="Số điện thoại (không bắt buộc)">
          <input value={props.studioPhone} onChange={(e) => props.onChange({ studioPhone: e.target.value })} maxLength={30} className={fieldInputClass} aria-label="Số điện thoại Hãng phim" />
          {!phoneValid(props.studioPhone) && <span className="block mt-1 text-[11px] text-destructive">Chỉ gồm 6–30 chữ số và các ký tự + ( ) . -</span>}
        </FormField>
      </fieldset>
      <FormField label="Phạm vi giao việc">
        <select value={props.seasonId} onChange={(e) => props.onChange({ seasonId: e.target.value })} className={fieldInputClass} aria-label="Phạm vi giao việc">
          <option value="">Cả dự án (mọi tập chưa giao)</option>
          {project.seasons.map((season) => (
            <option key={season.id} value={season.id}>
              {seasonLabel(season.seasonNumber, project.projectType, season.title)}
            </option>
          ))}
        </select>
      </FormField>
    </>
  );
}

/** StudioChoiceDto.studioPhone: optional, else 6–30 digits, spaces and + ( ) . - */
const STUDIO_PHONE = /^[0-9+().\s-]{6,30}$/;
const phoneValid = (phone: string) => !phone.trim() || STUDIO_PHONE.test(phone.trim());

const EMPTY: HandoffForm = { studioName: '', studioEmail: '', studioPhone: '', seasonId: '', fee: '' };

/** The fee the brief offers: whole thousands of VND, above 0 and within what the budget allows. */
function FeeField({ value, maxVnd, onChange }: { value: string; maxVnd: number; onChange: (fee: string) => void }) {
  const fee = parseVnd(value);
  const over = fee > maxVnd;
  return (
    <FormField label="Phí sản xuất đề xuất cho Hãng phim mới (₫)" required>
      <input inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} required className={fieldInputClass} aria-label="Phí đề xuất" />
      <span className={`block mt-1 text-[11px] ${over ? 'text-destructive' : 'text-muted-foreground'}`}>
        Mức đề xuất ghi trong brief, trọn gói, không chia doanh thu; phí chính thức là giá ký trong hợp đồng. Tối đa {formatVnd(maxVnd)} (ngân sách còn lại).
        {over && ' Vượt phần ngân sách còn lại: ngân sách đã chốt theo hợp đồng đã ký nên không cấp thêm được.'}
      </span>
    </FormField>
  );
}

const feeValid = (value: string, maxVnd: number) => {
  const fee = parseVnd(value);
  return fee > 0 && fee <= maxVnd;
};

/** The typed studio as the API takes it; nothing when the fields are left empty. */
function typedStudio(form: HandoffForm) {
  const email = form.studioEmail.trim();
  return email ? { studioEmail: email, studioName: form.studioName.trim(), studioPhone: form.studioPhone.trim() } : {};
}

const studioTyped = (form: HandoffForm) =>
  form.studioEmail.trim() !== '' && form.studioName.trim().length >= 2 && phoneValid(form.studioPhone);


export function ChangeStudioModal({ onClose }: { onClose: () => void }) {
  const { project, reload } = useProject();
  const [form, setForm] = useState(EMPTY);
  const [reason, setReason] = useState('');
  const [kept, setKept] = useState('');
  const { busy, run } = useAction({ onStale: reload });
  const keptVnd = kept.trim() ? parseVnd(kept) : 0;
  const preview = swapPreview(project, form.seasonId || null, keptVnd);
  const keptValid = !Number.isNaN(keptVnd) && keptVnd >= 0 && keptVnd <= preview.replacedFeeVnd;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const done = await run(
      () =>
        studioService.changeStudio(project.id, {
          ...typedStudio(form),
          ...(form.seasonId ? { seasonId: form.seasonId } : {}),
          reason: reason.trim(),
          offeredFeeVnd: parseVnd(form.fee),
          ...(keptVnd > 0 ? { forfeitedVnd: keptVnd } : {}),
        }),
      'Đã đổi Hãng phim, gửi bản yêu cầu và hợp đồng mẫu cho Hãng phim mới',
    );
    if (done) {
      await reload();
      onClose();
    }
  };

  return (
    <Modal open onClose={onClose} title="Đổi Hãng phim" subtitle="Đợt giao việc cũ chuyển sang “Đã đổi Hãng phim”; Hãng phim mới nhận bản yêu cầu kèm hợp đồng mẫu để ký (có thể đề xuất giá khác) trên Cổng hãng phim, rồi mới bắt đầu sản xuất." maxWidth="max-w-lg">
      <form onSubmit={submit} className="space-y-4">
        <HandoffFields {...form} onChange={(patch) => setForm({ ...form, ...patch })} />
        <FormField label="Hãng phim cũ giữ lại (₫, đã chi hoặc đền bù)">
          <input inputMode="numeric" value={kept} onChange={(e) => setKept(e.target.value)} placeholder="0" className={fieldInputClass} aria-label="Hãng phim cũ giữ lại" />
          <span className={`block mt-1 text-[11px] ${keptValid ? 'text-muted-foreground' : 'text-destructive'}`}>
            Phí đã đề xuất cho Hãng phim cũ: {formatVnd(preview.replacedFeeVnd)}. Phần còn lại trả về ngân sách.
          </span>
        </FormField>
        <FeeField value={form.fee} maxVnd={preview.maxOfferVnd} onChange={(fee) => setForm({ ...form, fee })} />
        <FormField label="Lý do đổi Hãng phim" required>
          <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} minLength={5} maxLength={2000} required className={fieldTextareaClass} />
        </FormField>
        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose} className="rounded-full">
            Huỷ
          </Button>
          <Button type="submit" disabled={busy || !keptValid || !feeValid(form.fee, preview.maxOfferVnd) || !studioTyped(form) || reason.trim().length < 5} className="rounded-full bg-primary hover:bg-primary/90 text-primary-foreground">
            Đổi Hãng phim
          </Button>
        </div>
      </form>
    </Modal>
  );
}
