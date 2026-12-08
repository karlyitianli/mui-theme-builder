import { Suspense, useState, type ReactNode } from 'react';
import { ArrowClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowClockwise';
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut';
import { ArrowUUpLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowUUpLeft';
import { ArrowUUpRightIcon } from '@phosphor-icons/react/dist/csr/ArrowUUpRight';
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown';
import { ExportIcon } from '@phosphor-icons/react/dist/csr/Export';
import { MoonIcon } from '@phosphor-icons/react/dist/csr/Moon';
import { SunIcon } from '@phosphor-icons/react/dist/csr/Sun';
import {
  Autocomplete,
  Box,
  Button,
  Card,
  IconButton,
  Link,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';

import { isPristineProject } from '../../domain/project';
import { GeneratedCodeDrawer } from '../../generator/GeneratedCodeDrawer';
import { PreviewBoundary } from '../../preview/PreviewBoundary';
import { PreviewProvider } from '../../preview/PreviewProvider';
import { useEditorDispatch, useEditorState } from '../../state/editor-hooks';
import { dropdownIconElement } from '../../theme/dropdown-icon-element';
import {
  filterPreviewComponents,
  groupPreviewComponents,
  PREVIEW_COMPONENTS,
  type PreviewComponentEntry,
} from './component-registry';
import { PillTab, SearchBox } from './primitives';
import { shellBorderForMode, shellInkForMode } from './shell-border';
import { SHELL_FONT_FAMILY } from './shell-theme';
import {
  DEFAULT_TEMPLATE_ID,
  TEMPLATE_ENTRIES,
  type TemplateEntry,
} from './templates/template-registry';
import { TemplateSkeleton } from './templates/templates-lazy';
import { ResetProjectDialog } from './reset-project-dialog';
import { useProjectReset } from './use-project-reset';

// Right side of the v2 shell, from Figma frame 358:10: top bar, preview
// tabs (Components, Templates), search, and the component cards.
//
// Phase 4 wired the top bar: the light/dark switch dispatches
// set-active-mode, Undo and Redo dispatch the reducer's history actions,
// Reset goes through the shared reset flow (use-project-reset.ts), and
// Export opens the existing GeneratedCodeDrawer over the current project.
// Phase 3 made the preview area real: the Components tab renders the
// component registry (component-registry.tsx) as pure preview cards
// grouped under collapsible category headers, the search box filters the
// registry by name, and the Templates tab showed four stub cards.
// Tasks 2.5 and 2.6 (Dec 3, 2026) replaced the stubs with a picker
// over the template registry (templates/template-registry.tsx): the
// picker is shell chrome, and the selected template renders beneath
// it inside its own PreviewProvider, under the project theme.
//
// The shell insulation (Nov 25, 2026) split the styling ownership in
// this area: the frame, top bar, tabs, headings, and search render
// under the shell theme (see shell-theme.ts), while each component
// demo renders under the full project theme inside its own
// PreviewProvider. Since Dec 7, 2026 (item 48) the containing cards
// are shell too: the card, its title, and its Docs link sit outside
// the provider, so token edits move nothing on them, and only the
// demo area inside takes the project theme. Layout spacing stays the
// shell's: the card grid's gap, the section margins, and this area's
// padding sit outside the providers on the shell's 8px scale, and the
// card's internal padding is a fixed pixel value for the same reason.

// MUI's lightGreen A700: the top bar's mode switch track fills with
// it while dark mode is active (Karl, Dec 4, 2026). The switch is
// shell chrome, so the color is a fixed shell value, never a project
// token, and nothing in the exported theme changes.
const MODE_SWITCH_DARK_TRACK = '#64dd17';

// The top bar's history controls (Undo, Redo, Reset) read in this
// ink while they are enabled (Karl, Dec 5, 2026); disabled, they
// keep the greyed rendering they had. A fixed shell value, like the
// switch track above, never a project token.
const TOP_BAR_ACTIVE_INK = '#0a0a0a';

function ShellTopBar() {
  const { activeMode, activePreset, future, past, project } = useEditorState();
  const dispatch = useEditorDispatch();
  const { cancelReset, confirmOpen, confirmPresetName, confirmReset, requestReset } =
    useProjectReset();
  const [codeOpen, setCodeOpen] = useState(false);
  // Reset has nothing to restore while the project still matches the
  // active preset's factory defaults exactly, so it stays disabled
  // until the first edit (Karl's Dec 4, 2026 video). The comparison
  // lives in isPristineProject (theme-presets.ts); a reset, a preset
  // switch, and undoing every edit all land back on a factory-equal
  // project and re-disable the button on their own.
  const resetDisabled = isPristineProject(project, activePreset);

  return (
    <Box
      sx={{
        alignItems: 'center',
        borderBottom: 1,
        borderColor: 'divider',
        display: 'flex',
        flexShrink: 0,
        height: 56,
        px: 1,
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        {/* Light/dark switch: dispatches set-active-mode with the other
            mode; the knob and icon follow the active mode, and the
            track fills green (MODE_SWITCH_DARK_TRACK) while dark
            mode is active. */}
        <Box
          aria-checked={activeMode === 'dark'}
          aria-label="Toggle preview mode"
          onClick={() =>
            dispatch({
              type: 'set-active-mode',
              mode: activeMode === 'light' ? 'dark' : 'light',
            })
          }
          role="switch"
          sx={{
            bgcolor: activeMode === 'dark' ? MODE_SWITCH_DARK_TRACK : 'secondary.main',
            border: shellBorderForMode(activeMode),
            borderRadius: 999,
            cursor: 'pointer',
            flexShrink: 0,
            height: 24,
            position: 'relative',
            width: 44,
          }}
        >
          <Box
            sx={{
              alignItems: 'center',
              bgcolor: 'background.paper',
              borderRadius: '50%',
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.12)',
              display: 'flex',
              height: 20,
              justifyContent: 'center',
              left: activeMode === 'light' ? 2 : 22,
              position: 'absolute',
              top: 1,
              transition: 'left 150ms ease',
              width: 20,
            }}
          >
            {activeMode === 'light' ? <SunIcon size={12} /> : <MoonIcon size={12} />}
          </Box>
        </Box>

        <Box sx={{ bgcolor: 'divider', height: 32, width: '1px' }} />

        {/* Undo and Redo carry tooltips above the button (the shell
            convention, item 33; Karl asked for these two on Dec 5,
            2026). Each tooltip wraps a span, not the button itself,
            so the hover still lands somewhere while the button is
            disabled and the tooltip can open. Enabled, the buttons
            read #0a0a0a (Karl, Dec 5, 2026); disabled they keep the
            plain inherited rendering, as does Reset below. */}
        <Stack direction="row">
          <Tooltip placement="top" title="Undo">
            <span>
              <IconButton
                aria-label="Undo"
                disabled={past.length === 0}
                onClick={() => dispatch({ type: 'undo' })}
                size="small"
                sx={{
                  color: past.length === 0 ? 'inherit' : TOP_BAR_ACTIVE_INK,
                  height: 36,
                  width: 36,
                }}
              >
                <ArrowUUpLeftIcon size={16} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip placement="top" title="Redo">
            <span>
              <IconButton
                aria-label="Redo"
                disabled={future.length === 0}
                onClick={() => dispatch({ type: 'redo' })}
                size="small"
                sx={{
                  color: future.length === 0 ? 'inherit' : TOP_BAR_ACTIVE_INK,
                  height: 36,
                  width: 36,
                }}
              >
                <ArrowUUpRightIcon size={16} />
              </IconButton>
            </span>
          </Tooltip>
        </Stack>

        <Box sx={{ bgcolor: 'divider', height: 32, width: '1px' }} />

        <Button
          color="inherit"
          disabled={resetDisabled}
          onClick={requestReset}
          startIcon={<ArrowClockwiseIcon size={14} />}
          sx={{
            color: resetDisabled ? 'text.secondary' : TOP_BAR_ACTIVE_INK,
            height: 32,
            minHeight: 32,
          }}
          variant="text"
        >
          Reset
        </Button>
      </Stack>

      <Button
        onClick={() => setCodeOpen(true)}
        startIcon={<ExportIcon size={14} />}
        sx={{ height: 32, marginLeft: 'auto', minHeight: 32 }}
        variant="contained"
      >
        Export
      </Button>

      <ResetProjectDialog
        onCancel={cancelReset}
        onConfirm={confirmReset}
        open={confirmOpen}
        presetName={confirmPresetName}
      />
      <GeneratedCodeDrawer onClose={() => setCodeOpen(false)} open={codeOpen} project={project} />
    </Box>
  );
}

type PreviewTabId = 'components' | 'templates';

interface PreviewTabsProps {
  active: PreviewTabId;
  onChange: (tab: PreviewTabId) => void;
}

function PreviewTabs({ active, onChange }: PreviewTabsProps) {
  return (
    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexShrink: 0, height: 52, px: 1 }}>
      <PillTab active={active === 'components'} label="Components" onClick={() => onChange('components')} />
      <PillTab active={active === 'templates'} label="Templates" onClick={() => onChange('templates')} />
    </Stack>
  );
}

interface CardShellProps {
  children: ReactNode;
  // Registry cards pass their MUI documentation URL (task 3.2).
  docsUrl?: string;
  title: string;
}

// The containing card is app shell, not preview content (Karl,
// Dec 7, 2026, item 48): it is a real MuiCard, but it renders
// outside the PreviewProvider, under the shell theme, so no token
// edit can restyle it. Its elevation is always 0 (no shadow), its
// radius is always the shell's 6px, never the theme's card radius,
// and its title is pinned to the shell's fixed ink and Inter stack,
// never the project text color or typography tokens. Only the demo
// area inside it takes the project theme, through its own
// PreviewProvider. The hairline edge stays the shell border: the
// dark defaults make the paper and page colors identical (#0a0a0a),
// so without it the card's edge would vanish in dark mode. The
// card's internal padding is a fixed 16px rather than sx spacing
// units, because inside the provider spacing units would resolve
// against the project's spacing scale.
//
// This reverses the Nov 25, 2026 rule, which had the container
// taking its surface, elevation, and radius from the edited theme.
// The demo Card component itself is unaffected: it still renders
// under the project theme inside the provider, and its outlined
// variant is a deliberate choice (see component-demos.tsx).
function CardShell({ children, docsUrl, title }: CardShellProps) {
  const { activeMode, project } = useEditorState();

  return (
    <Card
      elevation={0}
      sx={{
        border: shellBorderForMode(activeMode),
        borderRadius: '6px',
        p: '16px',
      }}
    >
      <Box sx={{ alignItems: 'center', display: 'flex' }}>
        <Typography
          sx={{
            color: shellInkForMode(activeMode),
            fontFamily: SHELL_FONT_FAMILY,
            fontSize: 14,
            fontWeight: 600,
            lineHeight: '20px',
          }}
        >
          {title}
        </Typography>
        {docsUrl && (
          <Link
            aria-label={`MUI documentation for ${title}`}
            href={docsUrl}
            rel="noreferrer"
            sx={{
              alignItems: 'center',
              color: 'text.secondary',
              display: 'inline-flex',
              flexShrink: 0,
              fontSize: 12,
              gap: 0.5,
              lineHeight: '20px',
              marginLeft: 'auto',
            }}
            target="_blank"
            underline="hover"
          >
            Docs
            <ArrowSquareOutIcon size={12} />
          </Link>
        )}
      </Box>
      <Box sx={{ mt: '16px' }}>
        <PreviewBoundary>
          <PreviewProvider mode={activeMode} project={project}>
            {children}
          </PreviewProvider>
        </PreviewBoundary>
      </Box>
    </Card>
  );
}

function PreviewCard({ entry }: { entry: PreviewComponentEntry }) {
  return (
    <CardShell docsUrl={entry.docsUrl} title={entry.name}>
      <Box sx={{ bgcolor: 'background.default', color: 'text.primary' }}>
        {entry.render()}
      </Box>
    </CardShell>
  );
}

interface CategorySectionProps {
  category: string;
  collapsed: boolean;
  entries: PreviewComponentEntry[];
  onToggle: () => void;
}

function CategorySection({ category, collapsed, entries, onToggle }: CategorySectionProps) {
  return (
    <Box>
      <Box
        onClick={onToggle}
        sx={{ alignItems: 'center', cursor: 'pointer', display: 'flex' }}
      >
        {/* Component count for the section (task 3.1): the number of
            cards the section currently shows, so it follows the
            search filter like the cards do. Styled Nov 26, 2026 to
            Karl's screenshot of an MUI notification badge (fully
            rounded pill, 20px tall, min-width 20px, 0 6px padding,
            0.75rem medium text), but placed inline immediately after
            the category name, where the original 3.1 pill sat, not
            anchored over the title's corner like a notification
            badge; Karl corrected the placement the same day. It is
            shell chrome, so its colors come from the shell palette:
            the shell's muted secondary surface with primary text,
            which reads as the screenshot's light grey pill with dark
            text in light mode and as a muted dark pill with light
            text in dark mode. */}
        <Box sx={{ alignItems: 'center', display: 'flex', gap: 1 }}>
          <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: '20px' }}>
            {category}
          </Typography>
          <Box
            component="span"
            sx={{
              alignItems: 'center',
              backgroundColor: 'secondary.main',
              borderRadius: '10px',
              color: 'text.primary',
              display: 'inline-flex',
              fontSize: '0.75rem',
              fontWeight: 500,
              height: '20px',
              justifyContent: 'center',
              lineHeight: 1,
              minWidth: '20px',
              padding: '0 6px',
            }}
          >
            {entries.length}
          </Box>
        </Box>
        <CaretDownIcon
          size={16}
          style={{
            marginLeft: 'auto',
            transform: collapsed ? 'rotate(-90deg)' : undefined,
          }}
        />
      </Box>
      {!collapsed && (
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' },
            mt: 1.5,
          }}
        >
          {entries.map((entry) => (
            <PreviewCard entry={entry} key={entry.id} />
          ))}
        </Box>
      )}
    </Box>
  );
}

function ComponentsView() {
  const { activeMode } = useEditorState();
  const [query, setQuery] = useState('');
  // The MUI X section starts collapsed, so its lazy chunk loads on
  // first open rather than at startup (first wave, Karl, Dec 6,
  // 2026). The header and its badge still render, and search still
  // surfaces the section, so the card is one click away; collapsing
  // is the same state a user collapse produces, so nothing else in
  // the section behaviour is special-cased.
  const [collapsedCategories, setCollapsedCategories] = useState<ReadonlySet<string>>(
    new Set(['MUI X']),
  );

  const filtered = filterPreviewComponents(PREVIEW_COMPONENTS, query);
  const groups = groupPreviewComponents(filtered);

  const toggleCategory = (category: string) => {
    setCollapsedCategories((previous) => {
      const next = new Set(previous);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
  };

  return (
    <>
      <SearchBox mode={activeMode} onChange={setQuery} value={query} />
      {filtered.length === 0 ? (
        <Typography
          color="text.secondary"
          sx={{ fontSize: 14, lineHeight: '20px', mt: 1.5 }}
        >
          No components match
        </Typography>
      ) : (
        groups.map((group, index) => (
          <Box key={group.category} sx={{ mt: index === 0 ? 1.5 : 3 }}>
            <CategorySection
              category={group.category}
              collapsed={collapsedCategories.has(group.category)}
              entries={group.entries}
              onToggle={() => toggleCategory(group.category)}
            />
          </Box>
        ))
      )}
    </>
  );
}

// The Templates tab (tasks 2.6 and 2.5, Dec 3, 2026): a shell-styled
// picker over the template registry, with the selected template
// rendered beneath it. The picker itself is chrome, so it renders
// under the shell theme like the panels' controls; only the rendered
// template takes the project theme, through its own PreviewProvider
// (the PreviewCard pattern). Templates without a component yet are
// listed with a [coming soon] suffix and disabled. Dashboard is the
// default selection; its registry entry renders the ported MUI
// Dashboard template (task 2.3, Dec 3, 2026). The entries are lazy
// (task 9.1): the selected template loads behind the Suspense
// boundary below, which shows the full-area skeleton while its chunk
// fetches.
//
// Karl replaced the picker's original Select with a typeahead
// Autocomplete later on Dec 3, 2026: full width instead of the
// Select's content width, filtering the list as the user types, and
// the Phosphor caret (dropdownIconElement, the same element the
// project themes set as the Autocomplete popupIcon) instead of MUI's
// arrow. The Autocomplete is controlled and not freeSolo, so typed
// text never becomes a value: clearing the text or blurring resets
// the field to the selected template's name, and the selection only
// changes when an enabled option is picked.
function TemplatesView() {
  const { activeMode, project } = useEditorState();
  const [selected, setSelected] = useState<TemplateEntry>(
    () =>
      TEMPLATE_ENTRIES.find((entry) => entry.id === DEFAULT_TEMPLATE_ID) ??
      TEMPLATE_ENTRIES[0],
  );
  const SelectedTemplate = selected.component;

  return (
    <Box>
      <Autocomplete
        disableClearable
        fullWidth
        getOptionDisabled={(entry) => !entry.component}
        getOptionLabel={(entry) => entry.name}
        onChange={(_event, value) => setSelected(value)}
        options={TEMPLATE_ENTRIES}
        popupIcon={dropdownIconElement}
        renderInput={(params) => (
          <TextField
            {...params}
            slotProps={{
              ...params.slotProps,
              htmlInput: {
                ...params.slotProps.htmlInput,
                'aria-label': 'Template',
              },
            }}
          />
        )}
        renderOption={(props, entry) => {
          const { key, ...optionProps } = props;
          return (
            <li {...optionProps} key={key ?? entry.id}>
              {entry.component ? entry.name : `${entry.name} [coming soon]`}
            </li>
          );
        }}
        size="small"
        sx={{
          fontSize: 14,
          fontWeight: 500,
        }}
        value={selected}
      />
      {SelectedTemplate && (
        <Box sx={{ mt: 1.5 }}>
          <PreviewBoundary>
            <PreviewProvider mode={activeMode} project={project}>
              <Suspense fallback={<TemplateSkeleton />}>
                <SelectedTemplate />
              </Suspense>
            </PreviewProvider>
          </PreviewBoundary>
        </Box>
      )}
    </Box>
  );
}

export function PreviewArea() {
  const [tab, setTab] = useState<PreviewTabId>('components');

  return (
    <Box sx={{ display: 'flex', flex: 1, flexDirection: 'column', height: '100%', minWidth: 0 }}>
      <ShellTopBar />
      <PreviewTabs active={tab} onChange={setTab} />
      <Box sx={{ flex: 1, overflowY: 'auto', px: 1, pb: 2 }}>
        {tab === 'components' ? <ComponentsView /> : <TemplatesView />}
      </Box>
    </Box>
  );
}
