'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { FormField, fieldInputClass, fieldTextareaClass } from '@/components/ui/FormField';
import { Modal } from '@/components/ui/Modal';
import type { Genre } from '@/types/production';

/** Renames a genre or edits its description; films keep the same genre (BE PATCH /genres/:id). */
export function GenreEditModal({
  genre,
  busy,
  onClose,
  onSave,
}: {
  genre: Genre | null;
  busy: boolean;
  onClose: () => void;
  onSave: (input: { name: string; description: string }) => void;
}) {
  return (
    <Modal open={genre !== null} onClose={onClose} title="Sửa thể loại" maxWidth="max-w-md">
      {genre && <EditForm key={genre.id} genre={genre} busy={busy} onClose={onClose} onSave={onSave} />}
    </Modal>
  );
}

/** Keyed by the genre, so opening another genre starts from its own values. */
function EditForm({
  genre,
  busy,
  onClose,
  onSave,
}: {
  genre: Genre;
  busy: boolean;
  onClose: () => void;
  onSave: (input: { name: string; description: string }) => void;
}) {
  const [name, setName] = useState(genre.name);
  const [description, setDescription] = useState(genre.description ?? '');

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ name: name.trim(), description: description.trim() });
      }}
    >
      <p className="text-sm text-muted-foreground">
        Các phim đang có thể loại này tự hiện tên mới. Tên trùng một thể loại khác thì hãy dùng Gộp.
      </p>
      <FormField label="Tên thể loại" required>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={100}
          required
          aria-label="Tên thể loại"
          className={fieldInputClass}
        />
      </FormField>
      <FormField label="Mô tả">
        <textarea
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={2000}
          aria-label="Mô tả thể loại"
          className={fieldTextareaClass}
        />
      </FormField>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" variant="secondary" onClick={onClose}>
          Huỷ
        </Button>
        <Button type="submit" disabled={busy || !name.trim()}>
          Lưu
        </Button>
      </div>
    </form>
  );
}
