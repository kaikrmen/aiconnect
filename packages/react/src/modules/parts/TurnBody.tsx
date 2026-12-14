// What a turn shows under its question: the site's tools as they run, a thinking line until the first
// words arrive, the answer as it streams, a line once the visitor stopped it, and the site's own result
// cards. It reads the modules' copy alone, so a host draws it for a turn of its own.

import type { PreparedAttachment } from '@tensorpass/aiconnect/attachments';
import { useModuleCopy } from '../../ModuleCopyContext.ts';
import type { ChatTurn } from '../../useAiChat.ts';
import type { AiModuleProps } from '../types.ts';
import { AnswerText } from './AnswerText.tsx';
import { WaveIcon } from './icons.tsx';
import { ToolActivityList } from './ToolActivity.tsx';

// How a turn's tools are named, what a call that waits for the visitor will do, and how their results are drawn.
export type TurnView = Pick<AiModuleProps, 'toolLabels' | 'renderToolResults' | 'approvalDetails'>;

// A call the visitor declined, left to expire or that the classifier blocked never runs, so it holds no answer back.
const SETTLED_UNRUN = new Set<string | undefined>(['declined', 'expired', 'blocked']);

export interface TurnBodyProps {
  turn: ChatTurn;
  // Whether the answer of this turn is still coming.
  live: boolean;
  // Whether the visitor stopped the answer of this turn.
  stopped: boolean;
  view: TurnView;
  // Which links of the answer are drawn as links.
  linkAllowed: (href: string) => boolean;
  // Every file the visitor added up to this turn.
  attachments: PreparedAttachment[];
}

export function TurnBody({ turn, live, stopped, view, linkAllowed, attachments }: TurnBodyProps) {
  const { moduleMessages } = useModuleCopy();
  const toolRunning = turn.tools.some((activity) => activity.result === null
    && !SETTLED_UNRUN.has(activity.approval?.status));
  const results = view.renderToolResults?.(turn, { attachments });
  return (
    <>
      <ToolActivityList tools={turn.tools} labels={view.toolLabels} live={live}
        approvalDetails={view.approvalDetails} />
      {live && !turn.answer && !toolRunning ? (
        <p className="aic-thinking"><WaveIcon size={16} className="aic-live-arcs" />{moduleMessages.thinking}</p>
      ) : null}
      <AnswerText text={turn.answer} streaming={live && Boolean(turn.answer)} linkAllowed={linkAllowed}
        blocked={Boolean(turn.blocked)} />
      {stopped ? <p className="aic-stopped"><i aria-hidden="true" />{moduleMessages.stopped}</p> : null}
      {results ? <div className="aic-results">{results}</div> : null}
    </>
  );
}
