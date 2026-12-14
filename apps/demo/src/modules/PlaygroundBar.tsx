// The playground's own bar above the shop: which form, language, theme and mode of tool approval the page shows, and
// a link to the same modules as Web Components on a plain HTML page.

import { SegmentedControl } from '../SegmentedControl.tsx';
import { APPROVAL_MODES, FORMS, LANGUAGES, THEMES } from './playgroundSettings.ts';
import type { PlaygroundSettings } from './playgroundSettings.ts';

export interface PlaygroundBarProps {
  settings: PlaygroundSettings;
  onChange: (next: Partial<PlaygroundSettings>) => void;
}

export function PlaygroundBar({ settings, onChange }: PlaygroundBarProps) {
  return (
    <div className="playground-bar">
      <SegmentedControl label="Form" options={FORMS} value={settings.form} onChange={(form) => onChange({ form })} />
      <SegmentedControl label="Language" options={LANGUAGES} value={settings.lang}
        onChange={(lang) => onChange({ lang })} />
      <SegmentedControl label="Theme" options={THEMES} value={settings.theme}
        onChange={(theme) => onChange({ theme })} />
      <SegmentedControl label="Approval" options={APPROVAL_MODES} value={settings.approval}
        onChange={(approval) => onChange({ approval })} />
      <a className="playground-link" href="/elements.html">Web Components page</a>
    </div>
  );
}
