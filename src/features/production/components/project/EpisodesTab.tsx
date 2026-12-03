'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import type { Episode, Season } from '@/types/production';
import { Empty } from '@/components/data/ui';
import { OPEN_PROJECT, isIn } from '../../lib/capabilities';
import { AddEpisodeModal, AddSeasonModal, EditEpisodeModal, EditSeasonModal } from './EpisodeModals';
import { useProject } from './ProjectContext';
import { SeasonSection } from './SeasonSection';
import { CompleteScriptPanel } from './CompleteScriptPanel';

/** BR-37: a movie holds at most 20 seasons (project-structure.service). */
const MAX_SEASONS = 20;

/** Seasons with their release window, price and status, and the episodes of each with their prices and dates. */
export function EpisodesTab() {
  const { project, caps } = useProject();
  const [addingSeason, setAddingSeason] = useState(false);
  const [editingSeason, setEditingSeason] = useState<Season | null>(null);
  const [addingTo, setAddingTo] = useState<Season | null>(null);
  const [editing, setEditing] = useState<{ episode: Episode; season: Season } | null>(null);
  const plan = caps.manage && isIn(project.status, OPEN_PROJECT) && !project.scriptCompletedAt;

  return (
    <div className="space-y-4">
      {project.scriptCompletedAt && (
        <p className="rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground" role="status">
          Kịch bản đã hoàn tất và hợp đồng mẫu đã gửi cho Hãng phim. Mùa, tập và kịch bản đã khoá để khớp phạm vi hợp đồng.
        </p>
      )}
      {/* Only a multi-season film adds seasons; a feature film or series keeps its single one (BE assertFormatAllows). */}
      {plan && (project.projectType === 'MULTI_SEASON' || project.seasons.length === 0) && (
        <div className="flex justify-end">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setAddingSeason(true)}
            disabled={project.seasons.length >= MAX_SEASONS}
            title={project.seasons.length >= MAX_SEASONS ? `Một phim có tối đa ${MAX_SEASONS} mùa` : undefined}
          >
            Thêm mùa
          </Button>
        </div>
      )}

      {project.seasons.length === 0 && (
        <Empty>{plan ? 'Chưa có mùa nào. Thêm mùa, tập và hạn giao trước khi chốt Kịch bản bản cuối.' : 'Quản lý nội dung chưa tạo mùa và tập cho dự án.'}</Empty>
      )}

      {project.seasons.map((season) => (
        <SeasonSection
          key={season.id}
          season={season}
          onAddEpisode={() => setAddingTo(season)}
          onEditSeason={() => setEditingSeason(season)}
          onEditEpisode={(episode) => setEditing({ episode, season })}
        />
      ))}

      {caps.manage && project.status === 'DRAFT' && !project.scriptCompletedAt && <CompleteScriptPanel />}
      {addingSeason && <AddSeasonModal nextSeason={project.seasons.length + 1} onClose={() => setAddingSeason(false)} />}
      {editingSeason && <EditSeasonModal season={editingSeason} onClose={() => setEditingSeason(null)} />}
      {addingTo && <AddEpisodeModal season={addingTo} onClose={() => setAddingTo(null)} />}
      {editing && <EditEpisodeModal episode={editing.episode} season={editing.season} onClose={() => setEditing(null)} />}
    </div>
  );
}
