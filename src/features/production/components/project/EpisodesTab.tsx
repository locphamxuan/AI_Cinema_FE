'use client';

import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import type { Episode, Season } from '@/types/production';
import { Empty } from '@/components/data/ui';
import { OPEN_PROJECT, isIn } from '../../lib/capabilities';
import { AddEpisodeModal, AddSeasonModal, EditEpisodeModal, EditSeasonModal } from './EpisodeModals';
import { structureAction, structureWording } from '@/lib/projectFormat';
import { MOVIE_PROJECT_TYPE_LABEL } from '@/types/production-enums';
import { useProject } from './ProjectContext';
import { ProjectFormatModal } from './ProjectFormatModal';
import { SeasonSection } from './SeasonSection';
import { CompleteScriptPanel } from './CompleteScriptPanel';
import { ReleaseAllPanel } from './ReleaseAllPanel';

/** BR-37: a movie holds at most 20 seasons (project-structure.service). */
const MAX_SEASONS = 20;

/** Seasons with their release window, price and status, and the episodes of each with their prices and dates. */
export function EpisodesTab() {
  const { project, caps } = useProject();
  const [addingSeason, setAddingSeason] = useState(false);
  const [editingSeason, setEditingSeason] = useState<Season | null>(null);
  // `null` season: the first episode of a feature film or series, which brings its single season with it.
  const [addingTo, setAddingTo] = useState<{ season: Season | null } | null>(null);
  const [changingFormat, setChangingFormat] = useState(false);
  const [editing, setEditing] = useState<{ episode: Episode; season: Season } | null>(null);
  const plan = caps.manage && isIn(project.status, OPEN_PROJECT) && !project.scriptCompletedAt;
  const action = structureAction(project.projectType, project.seasons);
  const wording = structureWording(project.projectType);
  const seasonsFull = project.seasons.length >= MAX_SEASONS;
  const add = () => (action.kind === 'season' ? setAddingSeason(true) : setAddingTo({ season: project.seasons[0] ?? null }));

  return (
    <div className="space-y-4">
      {project.scriptCompletedAt && (
        <p className="rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground" role="status">
          Kịch bản đã hoàn tất và hợp đồng mẫu đã gửi cho Hãng phim. Cấu trúc phim và kịch bản đã khoá để khớp với hợp đồng.
        </p>
      )}
      <ReleaseAllPanel />
      {/*
        The film format chosen at creation sets what is added (owner, 04/12/2026): seasons for a film of several
        seasons, episodes for a series, the single episode of a feature film (BE assertFormatAllows).
      */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Loại phim:{' '}
          <span className="font-medium text-foreground">
            {project.projectType ? MOVIE_PROJECT_TYPE_LABEL[project.projectType] : 'Chưa chọn'}
          </span>
        </p>
        {plan && (
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={() => setChangingFormat(true)}>
              Sửa cấu trúc dự án
            </Button>
            {!action.full && (
              <Button
                size="sm"
                variant="secondary"
                onClick={add}
                disabled={action.kind === 'season' && seasonsFull}
                title={action.kind === 'season' && seasonsFull ? `Một phim có tối đa ${MAX_SEASONS} mùa` : undefined}
              >
                {action.label}
              </Button>
            )}
          </div>
        )}
      </div>

      {project.seasons.length === 0 && (
        <Empty>
          {plan
            ? `${wording.empty} Bấm "${action.label}" và đặt hạn giao trước khi hoàn tất kịch bản.`
            : `${wording.empty} Quản lý nội dung phụ trách chưa thêm vào dự án.`}
        </Empty>
      )}

      {project.seasons.map((season) => (
        <SeasonSection
          key={season.id}
          season={season}
          onAddEpisode={() => setAddingTo({ season })}
          onEditSeason={() => setEditingSeason(season)}
          onEditEpisode={(episode) => setEditing({ episode, season })}
        />
      ))}

      {caps.manage && project.status === 'DRAFT' && !project.scriptCompletedAt && <CompleteScriptPanel />}
      {addingSeason && <AddSeasonModal nextSeason={project.seasons.length + 1} onClose={() => setAddingSeason(false)} />}
      {editingSeason && <EditSeasonModal season={editingSeason} onClose={() => setEditingSeason(null)} />}
      {addingTo && <AddEpisodeModal season={addingTo.season} onClose={() => setAddingTo(null)} />}
      {changingFormat && <ProjectFormatModal onClose={() => setChangingFormat(false)} />}
      {editing && <EditEpisodeModal episode={editing.episode} season={editing.season} onClose={() => setEditing(null)} />}
    </div>
  );
}
