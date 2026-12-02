import type {
  ComplianceCheckType,
  ComplianceResult,
  EpisodeStatus,
  HandoffMaterialKind,
  LabelLocation,
  LabelType,
  MediaIngestStatus,
  MediaSourceMethod,
  MovieStatus,
  SeasonStatus,
  StudioMilestoneStatus,
  UnpublishMode,
  UnpublishReason,
} from '@/types/production';
import type { CostEntryType } from '@/types/cost';
import type { ContractStatus } from '@/types/contract';

export type Tone = 'neutral' | 'amber' | 'emerald' | 'blue' | 'purple' | 'rose';

interface Label {
  label: string;
  tone: Tone;
}

export const MOVIE_STATUS: Record<MovieStatus, Label> = {
  DRAFT: { label: 'Nháp', tone: 'neutral' },
  IN_PRODUCTION: { label: 'Hãng phim đang sản xuất', tone: 'purple' },
  COMPLETED: { label: 'Hoàn tất', tone: 'emerald' },
  UNDER_REVISION: { label: 'Đang sửa tập', tone: 'amber' },
  STOPPED: { label: 'Đã dừng', tone: 'neutral' },
  CANCELLED: { label: 'Đã huỷ', tone: 'rose' },
  REMOVED: { label: 'Đã gỡ', tone: 'rose' },
};

export const SEASON_STATUS: Record<SeasonStatus, Label> = {
  DRAFT: { label: 'Nháp', tone: 'neutral' },
  IN_PRODUCTION: { label: 'Đang sản xuất', tone: 'purple' },
  COMPLETED: { label: 'Hoàn tất', tone: 'emerald' },
  UNDER_REVISION: { label: 'Đang sửa tập', tone: 'amber' },
};

export const EPISODE_STATUS: Record<EpisodeStatus, Label> = {
  DRAFT: { label: 'Nháp', tone: 'neutral' },
  AWAITING_MEDIA: { label: 'Chờ Hãng phim giao', tone: 'neutral' },
  PROCESSING: { label: 'Đang xử lý video', tone: 'blue' },
  IN_REVIEW: { label: 'Chờ duyệt', tone: 'amber' },
  CHANGES_REQUESTED: { label: 'Yêu cầu sửa', tone: 'rose' },
  APPROVED: { label: 'Đã duyệt', tone: 'blue' },
  LABELED: { label: 'Đã gắn nhãn AI', tone: 'blue' },
  COMPLIANCE_PASSED: { label: 'Đạt kiểm tra', tone: 'emerald' },
  SCHEDULED: { label: 'Đã lên lịch', tone: 'purple' },
  PUBLISHED: { label: 'Đã phát hành', tone: 'emerald' },
  UNPUBLISHED: { label: 'Đã gỡ', tone: 'rose' },
};

export const INGEST_STATUS: Record<MediaIngestStatus, Label> = {
  PENDING: { label: 'Chờ xử lý', tone: 'neutral' },
  DOWNLOADING: { label: 'Đang tải về', tone: 'blue' },
  TRANSCODING: { label: 'Đang xử lý video', tone: 'blue' },
  VALIDATING: { label: 'Đang kiểm tra link', tone: 'blue' },
  READY: { label: 'Sẵn sàng', tone: 'emerald' },
  FAILED: { label: 'Lỗi', tone: 'rose' },
  SUPERSEDED: { label: 'Đã có bản mới', tone: 'neutral' },
};

export const SOURCE_METHOD: Record<MediaSourceMethod, string> = {
  UPLOAD: 'Tải file lên',
  HLS_URL: 'Link video của Hãng phim',
  REMOTE_FILE: 'Link file (hệ thống tải về)',
};

export const LABEL_TYPE: Record<LabelType, string> = {
  AI_GENERATED: 'Do AI tạo',
  AI_EDITED: 'AI chỉnh sửa',
  AI_ASSISTED: 'AI hỗ trợ',
};

/** Default text of each label, editable by the Reviewer (BR-40). */
export const LABEL_DEFAULT_TEXT: Record<LabelType, string> = {
  AI_GENERATED: 'Nội dung được tạo bởi AI',
  AI_EDITED: 'Nội dung được chỉnh sửa bằng AI',
  AI_ASSISTED: 'Nội dung có sự hỗ trợ của AI',
};

export const LABEL_LOCATION: Record<LabelLocation, string> = {
  TOP_RIGHT: 'Góc trên phải',
  TOP_LEFT: 'Góc trên trái',
  BOTTOM_RIGHT: 'Góc dưới phải',
  BOTTOM_LEFT: 'Góc dưới trái',
  INTRO_NOTICE: 'Thông báo đầu phim',
};

export const COMPLIANCE_CHECK: Record<ComplianceCheckType, string> = {
  AI_LABEL_PRESENCE: 'Có nhãn AI',
  DECREE_142_NOTICE: 'Thông báo theo Nghị định 142',
  CONTENT_SAFETY: 'An toàn nội dung',
  REAL_PERSON_LIKENESS: 'Không giả mạo người/sự kiện thật',
};

export const COMPLIANCE_RESULT: Record<ComplianceResult, Label> = {
  PENDING: { label: 'Chưa kiểm', tone: 'neutral' },
  PASS: { label: 'Đạt', tone: 'emerald' },
  FAIL: { label: 'Không đạt', tone: 'rose' },
};

export const COST_ENTRY: Record<CostEntryType, string> = {
  BUDGET: 'Ngân sách ban đầu',
  ADDITIONAL: 'Cấp thêm theo yêu cầu',
  CORRECTION: 'Điều chỉnh',
};

export const CONTRACT_STATUS: Record<ContractStatus, Label> = {
  SENT: { label: 'Đã gửi Hãng phim, chờ Hãng phim ký', tone: 'neutral' },
  STUDIO_SIGNED: { label: 'Hãng phim đã ký, chờ Quản lý nội dung', tone: 'amber' },
  ADMIN_COUNTERED: { label: 'Quản lý nội dung đề xuất giá mới, chờ Hãng phim', tone: 'amber' },
  SIGNED: { label: 'Đã ký đủ 2 bên', tone: 'emerald' },
  SUPERSEDED: { label: 'Đã thay bằng vòng mới', tone: 'neutral' },
};

/** Where a hand-off stands with the studio (BR-58). */
export const MILESTONE_STATUS: Record<StudioMilestoneStatus, Label> = {
  BRIEF_SENT: { label: 'Đã gửi bản yêu cầu', tone: 'blue' },
  STUDIO_ACCEPTED: { label: 'Hãng phim đã nhận', tone: 'purple' },
  IN_PROGRESS: { label: 'Hãng phim đang làm', tone: 'amber' },
  DELIVERED: { label: 'Hãng phim đã giao', tone: 'emerald' },
  STUDIO_DECLINED: { label: 'Hãng phim từ chối', tone: 'rose' },
  SUPERSEDED: { label: 'Đã đổi Hãng phim', tone: 'neutral' },
};

export const MATERIAL_KIND: Record<HandoffMaterialKind, string> = {
  BRIEF: 'Brief',
  SCRIPT: 'Kịch bản',
  REFERENCE: 'Tài liệu tham khảo',
  OTHER: 'Khác',
};

export const UNPUBLISH_MODE: Record<UnpublishMode, { label: string; hint: string }> = {
  REVISION: {
    label: 'Gỡ để sửa',
    hint: 'Tập quay lại khâu sản xuất để Hãng phim sửa. Người đã mua vẫn giữ quyền xem, không hoàn Xu; người xem thấy thông báo bảo trì.',
  },
  REMOVAL: {
    label: 'Gỡ hẳn',
    hint: 'Tập bị gỡ vĩnh viễn và người đã mua được hoàn Xu.',
  },
};

export const UNPUBLISH_REASON: Record<UnpublishReason, string> = {
  MANUAL: 'Quyết định của Quản lý nội dung',
  COMPLIANCE_ISSUE: 'Vấn đề tuân thủ',
  BROKEN_SOURCE: 'Nguồn video hỏng',
};

/** Parts of an episode the studio may have made with AI (BR-41). */
export const AI_PARTS: { value: string; label: string }[] = [
  { value: 'image', label: 'Hình ảnh' },
  { value: 'video', label: 'Video' },
  { value: 'voice', label: 'Giọng nói' },
  { value: 'music', label: 'Âm nhạc' },
  { value: 'script', label: 'Kịch bản' },
  { value: 'subtitle', label: 'Phụ đề' },
];

/** Audit events of a project, as the timeline shows them. Unknown actions fall back to their key. */
export const EVENT_LABEL: Record<string, string> = {
  PROJECT_CREATED: 'Tạo dự án',
  PROJECT_UPDATED: 'Sửa thông tin dự án',
  IDEA_FILE_UPLOADED: 'Tải file ý tưởng',
  IDEA_FILE_DELETED: 'Xoá file ý tưởng',
  IDEA_FILE_REMOVED: 'Xoá file ý tưởng',
  SEASON_UPDATED: 'Sửa thông tin mùa phim',
  EPISODE_UPDATED: 'Sửa thông tin tập phim',
  EPISODE_FLAGS_SET: 'Đổi tập miễn phí / cần mở khoá',
  PRICE_CHANGE_ASKED: 'Đề nghị đổi giá Xu',
  COST_BUDGET_SET: 'Đặt ngân sách sản xuất',
  COST_ADDED: 'Cấp thêm chi phí sản xuất',
  COST_CORRECTED: 'Điều chỉnh ngân sách sản xuất',
  COST_REQUESTED: 'Yêu cầu thêm chi phí sản xuất',
  COST_REQUEST_APPROVED: 'Quản trị viên duyệt yêu cầu thêm chi phí',
  COST_REQUEST_REJECTED: 'Quản trị viên từ chối yêu cầu thêm chi phí',
  PROJECT_ASSIGNED: 'Giao Quản lý nội dung phụ trách',
  SCRIPT_SUBMITTED: 'Lưu bản kịch bản',
  SCRIPT_REVIEWED: 'Kiểm tra kịch bản',
  SCRIPT_REVISION_REQUESTED: 'Yêu cầu sửa kịch bản',
  SCRIPT_FINALIZED: 'Chốt Kịch bản bản cuối',
  CONTRACT_SENT: 'Gửi hợp đồng mẫu cho Hãng phim',
  CONTRACT_PROPOSED: 'Hãng phim báo giá và ký',
  CONTRACT_COUNTERED: 'Đề xuất giá mới',
  CONTRACT_SIGNED: 'Hợp đồng ký đủ 2 bên',
  STUDIO_ACCOUNT_CREATED: 'Mở tài khoản Hãng phim',
  STUDIO_POSTER_UPLOADED: 'Hãng phim nộp poster phim',
  FINAL_FILM_CONFIRMED: 'Xác nhận Phim bản cuối',
  FINAL_FILM_REJECTED: 'Trả lại Phim bản cuối',
  STUDIO_HANDOFF_SENT: 'Gửi bản yêu cầu cho Hãng phim',
  STUDIO_CHANGED: 'Đổi Hãng phim',
  STUDIO_MILESTONE_UPDATED: 'Cập nhật mốc Hãng phim',
  STUDIO_CREATED: 'Thêm Hãng phim vào danh mục',
  STUDIO_UPDATED: 'Sửa Hãng phim',
  STUDIO_DELETED: 'Xoá Hãng phim',
  CREATOR_ADDED: 'Thêm Creator vào dự án',
  CREATOR_REMOVED: 'Gỡ Creator khỏi dự án',
  EPISODE_ASSIGNED: 'Giao tập cho Creator',
  EPISODE_DELEGATED: 'Creator uỷ quyền tập',
  EPISODE_NOTE_SENT: 'Ghi chú về tập',
  PROJECT_CANCELLED: 'Huỷ dự án',
  PROJECT_STOPPED: 'Dừng dự án',
  PROJECT_COMPLETED: 'Hoàn tất dự án',
  PROJECT_UNDER_REVISION: 'Dự án có tập đang sửa',
  MEDIA_SUBMITTED: 'Hãng phim nộp bản phim',
  MEDIA_READY: 'Video sẵn sàng',
  MEDIA_FAILED: 'Xử lý video lỗi',
  CONTENT_CHANGES_REQUESTED: 'Yêu cầu sửa tập',
  CONTENT_APPROVED: 'Duyệt tập',
  AI_LABEL_APPLIED: 'Gắn nhãn AI',
  COMPLIANCE_PASSED: 'Đạt kiểm tra tuân thủ',
  COMPLIANCE_FAILED: 'Không đạt kiểm tra tuân thủ',
  EPISODE_PRICED: 'Đặt giá Xu',
  PRICE_OUT_OF_RANGE: 'Giá Xu ngoài khoảng',
  PROJECT_CHANGE_REQUESTED: 'Gửi đề xuất cho Quản trị viên',
  PROJECT_CHANGE_APPROVED: 'Quản trị viên duyệt đề xuất',
  PROJECT_CHANGE_ACCEPTED: 'Quản trị viên duyệt đề xuất',
  PROJECT_CHANGE_REJECTED: 'Quản trị viên từ chối đề xuất',
  EPISODE_SCHEDULED: 'Lên lịch phát hành',
  EPISODE_PUBLISHED: 'Phát hành tập',
  EPISODE_UNPUBLISHED: 'Gỡ tập',
};

/** Every notification type the backend sends a back-office account (Admin, Content Manager, Staff), as the inbox badges it. */
export const NOTIFICATION_TYPE_LABEL: Record<string, string> = {
  PROJECT_ASSIGNED: 'Giao dự án',
  PROJECT_CANCELLED: 'Dự án bị huỷ',
  PROJECT_STOPPED: 'Dự án đã dừng',
  SCRIPT_UPDATED: 'Kịch bản',
  COST_BUDGET_CHANGED: 'Ngân sách',
  STUDIO_SELECTED: 'Chọn Hãng phim',
  STUDIO_HANDOFF_SENT: 'Giao việc cho Hãng phim',
  CONTRACT_UPDATED: 'Hợp đồng',
  BRIEF_EMAIL_FAILED: 'Gửi email lỗi',
  MEDIA_SUBMITTED: 'Hãng phim nộp tập',
  MEDIA_READY: 'Video sẵn sàng',
  MEDIA_FAILED: 'Video bị lỗi',
  EPISODE_OVERDUE: 'Tập trễ hạn',
  HLS_LINK_DEAD: 'Link video hỏng',
  FINAL_FILM_REJECTED: 'Phim bản cuối bị trả lại',
  EPISODE_PUBLISHED: 'Đã phát hành',
  EPISODE_UNPUBLISHED: 'Đã gỡ tập',
  EPISODE_RELEASE_FAILED: 'Phát hành lỗi',
  SUPPORT_CASE_ESCALATED: 'AI chuyển cho nhân viên',
  SUPPORT_CASE_ASSIGNED: 'Yêu cầu hỗ trợ được giao',
  SUPPORT_MEMBER_REPLIED: 'Thành viên trả lời',
};
