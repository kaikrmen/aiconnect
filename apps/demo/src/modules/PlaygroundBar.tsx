// The playground's own bar above the shop: which form, language, theme and mode of tool approval the page shows, the
// second factor of the shop's refund, with the authenticator app's secret when the factor is a code, and a link to the
// same modules as Web Components on a plain HTML page. The store manager answers the deletions at /approvals.html.

import { SegmentedControl } from '../SegmentedControl.tsx';
import { DemoTotpSecret } from '../secondFactor/DemoTotpSecret.tsx';
import { APPROVAL_MODES, FORMS, LANGUAGES, SECOND_FACTORS, THEMES } from './playgroundSettings.ts';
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
      <SegmentedControl label="Second factor" options={SECOND_FACTORS} value={settings.factor}
        onChange={(factor) => onChange({ factor })} />
      {settings.factor === 'code' ? <DemoTotpSecret /> : null}
      {settings.factor === 'none' ? null : (
        <a className="playground-link" href="/approvals.html" target="_blank" rel="noreferrer">Manager&apos;s desk</a>
      )}
      <a className="playground-link" href="/elements.html">Web Components page</a>
    </div>
  );
}
