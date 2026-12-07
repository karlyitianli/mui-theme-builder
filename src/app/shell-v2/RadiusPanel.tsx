import { Divider, Stack } from '@mui/material';

import {
  DEFAULT_BORDER_RADIUS,
  DEFAULT_CARD_BORDER_RADIUS,
} from '../../domain/foundation-defaults';
import type { CssLengthValue } from '../../domain/value.types';
import { useEditorDispatch, useEditorState } from '../../state/editor-hooks';
import {
  ComponentStepperRow,
  PresetPills,
  SectionLabel,
  StepperRow,
} from './primitives';

// Radius tab panel, from Figma frame 294:444: preset pills, the global
// border radius field, and per-component override fields for Button,
// Card, and Input.
//
// Phase 5 wiring: the global field and the presets dispatch the
// existing set-border-radius action (0-99; the field's range ran 0-32,
// the old FoundationInspector's range, until the Full preset's 99
// raised its ceiling). The fields are typed numeric inputs since
// Dec 5, 2026 (the stepper buttons were removed); each setter clamps
// the committed value to the 0-99 range. set-border-radius is global only, so the Button and Input
// overrides go through the component settings actions the old inspectors
// use (set-button-settings / set-text-field-settings, writing
// style.border.radius, preserving the rest of each settings object).
// Card has its own model home since Phase 5
// (foundations.shape.cardBorderRadius, default 12px) and dispatches
// set-card-border-radius. Button and Input fall back to the global value
// unless their component settings carry their own border radius. The
// frame's pill row read Sharp / Rounded / Spacious; Karl's Nov 26,
// 2026 decision (task 5.3) renamed Spacious to Full and set the values
// to 0px, 8px, and 99px, with Rounded the default: a fresh Black
// project stores 8px (see create-default-project.ts), so the derived
// active pill is Rounded until the user picks another preset or steps
// off it. Karl's Dec 6, 2026 decision adds Slight at 4px between
// Sharp and Rounded: the Default preset stores stock MUI's
// shape.borderRadius of 4, so under Default the derived active pill
// is Slight. Presets set the global value only; the Button and Input
// overrides fall back to it unless stored, and Card carries its own
// stored value (4 under Default, 12 under Black).

const radiusPresets = ['Sharp', 'Slight', 'Rounded', 'Full'];
const radiusPresetValues = [0, 4, 8, 99];

function formatRadius(value: CssLengthValue): string {
  return typeof value === 'number' ? `${value}px` : value;
}

function asNumber(value: CssLengthValue, fallback: number): number {
  return typeof value === 'number' ? value : fallback;
}

const clampRadius = (value: number) => Math.min(99, Math.max(0, value));

export function RadiusPanel({ wide = false }: { wide?: boolean }) {
  const { activeMode, project } = useEditorState();
  const dispatch = useEditorDispatch();
  const globalRadius = project.foundations?.shape?.borderRadius ?? DEFAULT_BORDER_RADIUS;
  const globalNumber = asNumber(globalRadius, DEFAULT_BORDER_RADIUS);
  const buttonSettings = project.components?.button ?? {};
  const buttonStyle = buttonSettings.style ?? {};
  const textFieldSettings = project.components?.textField ?? {};
  const textFieldStyle = textFieldSettings.style ?? {};
  const buttonRadius = buttonStyle.border?.radius ?? globalRadius;
  const inputRadius = textFieldStyle.border?.radius ?? globalRadius;
  const cardRadius = project.foundations?.shape?.cardBorderRadius ?? DEFAULT_CARD_BORDER_RADIUS;

  const setGlobal = (value: number) =>
    dispatch({ type: 'set-border-radius', value: clampRadius(value) });
  const setButton = (radius: number) =>
    dispatch({
      type: 'set-button-settings',
      settings: {
        ...buttonSettings,
        style: {
          ...buttonStyle,
          border: { ...buttonStyle.border, radius: clampRadius(radius) },
        },
      },
    });
  const setInput = (radius: number) =>
    dispatch({
      type: 'set-text-field-settings',
      settings: {
        ...textFieldSettings,
        style: {
          ...textFieldStyle,
          border: { ...textFieldStyle.border, radius: clampRadius(radius) },
        },
      },
    });
  const setCard = (value: number) =>
    dispatch({ type: 'set-card-border-radius', value: clampRadius(value) });

  return (
    <Stack spacing={1.5}>
      <SectionLabel>Preset</SectionLabel>
      <PresetPills
        activeIndex={radiusPresetValues.indexOf(globalNumber)}
        mode={activeMode}
        onSelect={(index) => setGlobal(radiusPresetValues[index])}
        options={radiusPresets}
      />
      <StepperRow
        kind="integer"
        label="Global border radius"
        mode={activeMode}
        onCommit={setGlobal}
        value={formatRadius(globalRadius)}
        wide={wide}
      />
      <Divider />
      <SectionLabel>Overrides</SectionLabel>
      <ComponentStepperRow
        kind="integer"
        label="Button"
        mode={activeMode}
        onCommit={setButton}
        value={formatRadius(buttonRadius)}
        wide={wide}
      />
      <ComponentStepperRow
        kind="integer"
        label="Card"
        mode={activeMode}
        onCommit={setCard}
        value={formatRadius(cardRadius)}
        wide={wide}
      />
      <ComponentStepperRow
        kind="integer"
        label="Input"
        mode={activeMode}
        onCommit={setInput}
        value={formatRadius(inputRadius)}
        wide={wide}
      />
    </Stack>
  );
}
