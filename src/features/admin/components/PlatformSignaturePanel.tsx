'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ErrorNote, Panel } from '@/components/data/ui';
import { SignatureImageInput } from '@/features/production/components/shared/SignatureImageInput';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { formatDateTime } from '@/lib/format';
import { platformSignatureService as signatureService } from '@/services/platformSignatureService';

/**
 * AI Cinema's signature image on the contract tab of the platform settings (11/12/2026): the platform's, not one Admin's,
 * so a contract is sent and signed by the system. Drawn into Bên A of every contract a Content Manager signs.
 */
export function PlatformSignaturePanel() {
  const signature = useResource('settings:contract-signature', signatureService.get);
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);
  const { busy, run } = useAction();
  const updatedAt = signature.data?.updatedAt;

  useEffect(() => {
    // Without a signature there is nothing to load; the stale preview is simply not shown.
    if (!signature.data?.hasSignature) return;
    let url: string | null = null;
    void signatureService.image().then((blob) => {
      if (!blob) return;
      url = URL.createObjectURL(blob);
      setPreview(url);
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [signature.data?.hasSignature, updatedAt]);

  const save = async () => {
    if (!file) return;
    if (await run(() => signatureService.upload(file), 'Đã lưu ảnh chữ ký')) {
      setFile(null);
      setInputKey((k) => k + 1);
      await signature.reload();
    }
  };
  const remove = async () => {
    if (await run(() => signatureService.remove(), 'Đã xoá ảnh chữ ký')) await signature.reload();
  };

  return (
    <Panel title="Ảnh chữ ký AI Cinema" description="Chữ ký của nền tảng, không thuộc riêng tài khoản nào: khi Quản lý nội dung ký hợp đồng, hệ thống tự đặt ảnh này vào ô Bên A kèm họ tên, chức vụ người đại diện và ngày ký.">
      <div className="space-y-4">
        {signature.error && <ErrorNote message={signature.error} onRetry={signature.reload} />}
        {signature.data?.hasSignature ? (
          <figure className="rounded-lg border border-border bg-white p-3 text-xs text-muted-foreground">
            {preview && signature.data?.hasSignature && (
              // eslint-disable-next-line @next/next/no-img-element -- a private image streamed behind auth
              <img src={preview} alt="Ảnh chữ ký hiện tại" className="mx-auto h-20 max-w-full object-contain" />
            )}
            <figcaption className="mt-2 border-t border-border pt-2 text-center">Cập nhật lúc {updatedAt ? formatDateTime(updatedAt) : '-'}</figcaption>
          </figure>
        ) : (
          signature.data && <p className="text-xs text-warning">Chưa có ảnh chữ ký: Quản lý nội dung chưa thể ký hợp đồng cho đến khi ảnh được tải lên.</p>
        )}
        <SignatureImageInput key={inputKey} label={signature.data?.hasSignature ? 'Thay ảnh chữ ký' : 'Tải lên ảnh chữ ký'} onChange={setFile} />
        <div className="flex justify-end gap-2">
          {signature.data?.hasSignature && (
            <Button type="button" variant="secondary" onClick={() => void remove()} disabled={busy}>
              Xoá ảnh chữ ký
            </Button>
          )}
          <Button type="button" onClick={() => void save()} disabled={busy || !file}>
            Lưu ảnh chữ ký
          </Button>
        </div>
      </div>
    </Panel>
  );
}
