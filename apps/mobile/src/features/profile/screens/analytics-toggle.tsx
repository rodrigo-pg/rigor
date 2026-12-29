import { useEffect, useState } from "react";
import {
  analyticsAvailable,
  analyticsEnabled,
  setAnalyticsEnabled,
} from "../../../lib/analytics";
import { copy } from "../../../lib/i18n";
import { Card, Label, Note, Toggle } from "../../../ui";

const s = copy.settings;

export function AnalyticsToggle() {
  const [enabled, setEnabled] = useState<boolean>();
  useEffect(() => {
    void analyticsEnabled().then(setEnabled);
  }, []);
  if (!analyticsAvailable || enabled === undefined) return null;
  return (
    <Card>
      <Label>{s.analytics}</Label>
      <Toggle
        label={s.analyticsToggle}
        value={enabled}
        onChange={(value) => {
          setEnabled(value);
          void setAnalyticsEnabled(value);
        }}
      />
      <Note>{s.analyticsHint}</Note>
    </Card>
  );
}
