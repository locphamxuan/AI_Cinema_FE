'use client';

import { contractService } from '@/services/contractService';
import type { Contract } from '@/types/contract';
import { useAction } from '@/hooks/useAction';
import { useResource } from '@/hooks/useResource';
import { formatVnd } from '@/lib/format';
import { structureWording } from '@/lib/projectFormat';
import { ContractCard } from '../shared/ContractCard';
import { Button } from '@/components/ui/Button';
import { Empty, ErrorNote, Loading, Panel } from '@/components/data/ui';
import { useProject } from './ProjectContext';

/** Rounds still negotiated, or the signed one: a project then has its contract and needs no new template. */
const LIVE: Contract['status'][] = ['SENT', 'STUDIO_SIGNED', 'ADMIN_COUNTERED', 'SIGNED'];

/** The rounds of each studio the project negotiated with: studios as contracted, rounds newest first. */
function byStudio(contracts: Contract[]): { studio: Contract['studio']; rounds: Contract[] }[] {
  const groups = new Map<string, { studio: Contract['studio']; rounds: Contract[] }>();
  for (const c of contracts) {
    const group = groups.get(c.studioId) ?? { studio: c.studio, rounds: [] };
    group.rounds.unshift(c);
    groups.set(c.studioId, group);
  }
  return [...groups.values()];
}

/**
 * MF-1 §3–4: when the Content Manager finalises the script the system sends the project's studio a template contract
 * without a cost; the studio (on Studio Web) fills it in and signs; the manager signs to agree or proposes another
 * cost, until one round carries both signatures - which hands the project off to the studio automatically.
 * Owner, 12/12/2026: the round in progress comes first, earlier rounds fold away; the value is paid once, after every
 * episode is approved, and payments are tracked outside the system, so nothing here says paid or owed.
 */
export function ContractTab() {
  const { project, caps, reload } = useProject();
  const contracts = useResource(`contracts:${project.id}:${project.updatedAt}`, () => contractService.forProject(project.id));
  const groups = byStudio(contracts.data ?? []);
  const hasLive = (contracts.data ?? []).some((c) => LIVE.includes(c.status));

  const changed = async () => {
    await Promise.all([contracts.reload(), reload()]);
  };
  const card = (c: Contract) => (
    <ContractCard
      key={c.id}
      contract={c}
      canDecide={caps.contractManage}
      canDownload={caps.contractDocuments}
      showCost={caps.contractManage || caps.contractDocuments}
      onChanged={changed}
    />
  );

  return (
    <div className="space-y-5">
      {contracts.error && <ErrorNote message={contracts.error} onRetry={contracts.reload} />}
      {contracts.loading && !contracts.data && <Loading />}
      {contracts.data && !hasLive && <ResendTemplate canSend={caps.contractManage} onSent={changed} />}
      {groups.map(({ studio, rounds: [latest, ...earlier] }) => (
        <Panel
          key={studio.id}
          title={`Hợp đồng với Hãng phim ${studio.name}`}
          description={
            caps.contractManage
              ? 'Hãng phim ký đúng giá hoặc đề xuất giá khác trên Cổng hãng phim. Bạn ký Bên A để hoàn tất, hoặc đề xuất lại. Ký ở giá cao hơn thì ngân sách tự tăng theo.'
              : 'Hãng phim ký trên Cổng hãng phim, Quản lý nội dung phụ trách ký Bên A hoặc đề xuất giá khác. Bạn chỉ xem.'
          }
        >
          <div className="space-y-4">
            {caps.contractManage && <BudgetStrip />}
            <ul className="space-y-3">{card(latest)}</ul>
            {earlier.length > 0 && (
              <details className="group">
                <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
                  Các vòng trước ({earlier.length})
                </summary>
                <ul className="mt-3 space-y-3">{earlier.map(card)}</ul>
              </details>
            )}
          </div>
        </Panel>
      ))}
    </div>
  );
}

/** The production budget the contract value is held against, for the Content Manager who negotiates. */
function BudgetStrip() {
  const { budgetVnd, committedVnd, remainingVnd } = useProject().project.cost;
  return (
    <dl className="grid grid-cols-1 gap-3 rounded-xl bg-muted/50 px-4 py-3 text-sm sm:grid-cols-3">
      {(
        [
          ['Ngân sách sản xuất', budgetVnd],
          ['Đã ký với Hãng phim', committedVnd],
          ['Ngân sách còn lại', remainingVnd],
        ] as const
      ).map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="font-semibold tabular-nums text-foreground">{formatVnd(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * No live contract yet: normally the template goes out when the Final Script is approved. The Content Manager may
 * send it again (e.g. after the studio changed) while the project is a DRAFT with a studio and a Final Script.
 */
function ResendTemplate({ canSend, onSent }: { canSend: boolean; onSent: () => Promise<void> }) {
  const { project } = useProject();
  const { busy, run } = useAction({ onStale: onSent });
  const ready = project.status === 'DRAFT' && !!project.studio && !!project.scriptCompletedAt;

  const send = async () => {
    if (await run(() => contractService.create(project.id), 'Đã gửi hợp đồng mẫu cho Hãng phim')) await onSent();
  };

  return (
    <Panel title="Hợp đồng sản xuất">
      <Empty>Chưa có hợp đồng. Hệ thống tự gửi hợp đồng mẫu khi Quản lý nội dung hoàn tất kịch bản trong tab {structureWording(project.projectType).tab}.</Empty>
      {canSend && ready && (
        <div className="mt-3">
          <Button type="button" onClick={send} disabled={busy}>
            Gửi lại hợp đồng mẫu cho Hãng phim {project.studio?.name}
          </Button>
        </div>
      )}
    </Panel>
  );
}
