import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { CaseBrief } from '@/features/staff/components/CaseBrief';
import { CaseTranscript } from '@/features/staff/components/CaseTranscript';
import { caseBrief, summaryRows } from '@/features/staff/caseSummary';
import type { SupportCase } from '@/types/support';

const TEMPLATE = (problem: string, result: string) =>
  `Vấn đề chính: ${problem}\nThông tin đã xác minh:\n- (không có)\nCác bước đã thử:\n- Mở lại ứng dụng\nKết quả hiện tại: ${result}`;
const base = {
  id: 'c1', status: 'RESOLVED', escalationReason: 'MEMBER_REQUEST', escalationNote: 'Thành viên yêu cầu được nhân viên hỗ trợ.',
  aiSummary: null, resolutionNote: null, satisfactionRating: null, satisfactionComment: null,
} as unknown as SupportCase;

describe('Case brief (13/12/2026)', () => {
  it('splits the template summary into rows and leaves the empty ones out', () => {
    expect(summaryRows(TEMPLATE('Bị trừ Xu hai lần', 'Chờ kiểm tra ví'))).toEqual([
      { label: 'Vấn đề', lines: ['Bị trừ Xu hai lần'] },
      { label: 'Đã thử', lines: ['Mở lại ứng dụng'] },
      { label: 'Kết quả', lines: ['Chờ kiểm tra ví'] },
    ]);
    expect(summaryRows(null)).toEqual([]);
  });

  it('keeps a summary the AI wrote freely, a line per bullet', () => {
    expect(summaryRows('- Tập 3 không phát\n- Đã trả 10 Xu')).toEqual([{ label: 'Tóm tắt', lines: ['Tập 3 không phát', 'Đã trả 10 Xu'] }]);
  });

  it('says the reason once when the member only asked for a human', () => {
    const asked = 'Thành viên yêu cầu nhân viên hỗ trợ.';
    const c = { ...base, aiSummary: TEMPLATE(asked, asked).replace('Mở lại ứng dụng', '(không có)') };
    expect(caseBrief(c)).toEqual([{ label: 'Lý do chuyển', lines: ['Thành viên yêu cầu nhân viên'] }]);
  });

  it('shows the note sent to the member and the rating as rows', () => {
    render(<CaseBrief c={{ ...base, resolutionNote: 'Đã hoàn 10 Xu', satisfactionRating: 4, satisfactionComment: 'Nhanh' }} />);
    const brief = screen.getByLabelText('Tóm tắt yêu cầu');
    expect(within(brief).getByText('Đã hoàn 10 Xu')).toBeInTheDocument();
    expect(within(brief).getByText('4/5: "Nhanh"')).toBeInTheDocument();
  });

  it('leaves the buttons the member is told about out of the Staff transcript', () => {
    render(
      <CaseTranscript
        messages={[{
          id: 'm1', senderType: 'SYSTEM', isInternal: false, createdAt: '2026-12-13T16:16:00.000Z',
          content: 'Nhân viên đã xử lý yêu cầu của bạn: Xong.\nChọn "Đã giải quyết" để đóng, hoặc "Vẫn cần hỗ trợ".',
        } as never]}
      />,
    );
    expect(screen.getByText(/^Nhân viên đã xử lý yêu cầu của bạn: Xong\./)).toBeInTheDocument();
    expect(screen.queryByText(/Vẫn cần hỗ trợ/)).toBeNull();
  });
});
