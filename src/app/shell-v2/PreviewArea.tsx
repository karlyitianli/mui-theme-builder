import { Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowClockwise';
import { ArrowSquareOutIcon } from '@phosphor-icons/react/dist/csr/ArrowSquareOut';
import { ArrowUUpLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowUUpLeft';
import { ArrowUUpRightIcon } from '@phosphor-icons/react/dist/csr/ArrowUUpRight';
import { CaretDownIcon } from '@phosphor-icons/react/dist/csr/CaretDown';
import { CaretUpIcon } from '@phosphor-icons/react/dist/csr/CaretUp';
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
// it in both modes (Karl, Dec 4, 2026 for dark; Dec 8, 2026 for light
// too). The switch is shell chrome, so the color is a fixed shell
// value, never a project token, and nothing in the exported theme changes.
const MODE_SWITCH_TRACK = '#64dd17';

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
            track fills green (MODE_SWITCH_TRACK) in both modes. */}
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
            bgcolor: MODE_SWITCH_TRACK,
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

// Deferring off-screen preview sections (task 9.4, Dec 8, 2026):
// at first paint only the first section's cards mount, so the
// first-paint DOM is one section instead of eight. The registry's
// category order, used for the initial deferred set and for the
// idle queue below.
const PREVIEW_CATEGORIES: readonly string[] = groupPreviewComponents(
  PREVIEW_COMPONENTS,
).map((group) => group.category);

// The one section idle mounting never touches: its lazy chunk
// loads only on first open (first wave, Karl, Dec 6, 2026), and
// mounting it on idle would fetch the chunk on every page load.
// Scrolling it into view still mounts it, which is opening it.
const IDLE_EXCLUDED_CATEGORIES: ReadonlySet<string> = new Set(['MUI X']);

// Reports once when the element scrolls into view, then stops
// observing. Where IntersectionObserver is unavailable the hook
// never fires, and the preview falls back to mounting every
// section up front (see ComponentsView).
function useInViewOnce(ref: { current: Element | null }, onInView: () => void) {
  useEffect(() => {
    const element = ref.current;
    if (element === null || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        onInView();
        observer.disconnect();
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, onInView]);
}

interface CategorySectionProps {
  category: string;
  collapsed: boolean;
  entries: PreviewComponentEntry[];
  mounted: boolean;
  onHeaderInView: (category: string) => void;
  onToggle: () => void;
}

function CategorySection({ category, collapsed, entries, mounted, onHeaderInView, onToggle }: CategorySectionProps) {
  const headerRef = useRef<HTMLDivElement>(null);
  const handleInView = useCallback(() => {
    onHeaderInView(category);
  }, [category, onHeaderInView]);
  useInViewOnce(headerRef, handleInView);

  return (
    <Box>
      <Box
        onClick={onToggle}
        ref={headerRef}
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
      {!collapsed && mounted && (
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

// The collapse-all / expand-all button's icon (Karl, Dec 8, 2026,
// revising item 54): two Phosphor carets stacked in a column. The
// icon shows the STATE, not the action, so it flips item 54's
// single-glyph action mapping (CaretDoubleDown for Expand all,
// CaretDoubleUp for Collapse all). Collapsed state: the carets
// point at each other, CaretDown over CaretUp, tooltip "Expand
// all". Expanded state: the carets point away from each other,
// CaretUp over CaretDown, tooltip "Collapse all". Both states use
// the stacked pair, for consistency; the single CaretUpDown glyph
// is not used for either state. Each caret is 16px with a -6px
// overlap on the second, so the pair reads as one affordance 26px
// tall inside the 32px button (padding 0 on the button, so the
// stack is not squeezed); the chevrons' tips sit about 3px apart
// in the pointing-in state.
function StackedCaretsIcon({ pointingIn }: { pointingIn: boolean }) {
  const first = pointingIn ? (
    <CaretDownIcon size={16} />
  ) : (
    <CaretUpIcon size={16} />
  );
  const second = pointingIn ? (
    <CaretUpIcon size={16} style={{ marginTop: -6 }} />
  ) : (
    <CaretDownIcon size={16} style={{ marginTop: -6 }} />
  );
  return (
    <Box
      sx={{ alignItems: 'center', display: 'flex', flexDirection: 'column', lineHeight: 0 }}
    >
      {first}
      {second}
    </Box>
  );
}

function ComponentsView() {
  const { activeMode } = useEditorState();
  const [query, setQuery] = useState('');
  // Deferring off-screen sections (task 9.4, Dec 8, 2026): at first
  // paint only the first section's cards mount, so the first-paint
  // DOM is one section instead of eight. The rest mount on expand,
  // on scrolling into view, or during idle time, reusing the
  // collapsed-section contract the MUI X section already proves:
  // the header and its badge still render, search still surfaces
  // the section, and its cards stay hidden until it mounts. Where
  // IntersectionObserver is unavailable (jsdom, old browsers) the
  // sections mount up front, which is the pre-9.4 behaviour; the
  // MUI X section still starts collapsed either way, so its lazy
  // chunk loads on first open rather than at startup (first wave,
  // Karl, Dec 6, 2026).
  const [collapsedCategories, setCollapsedCategories] = useState<ReadonlySet<string>>(() => {
    if (typeof IntersectionObserver === 'undefined') return new Set(['MUI X']);
    return new Set(PREVIEW_CATEGORIES.slice(1));
  });
  // Sections whose cards have mounted at least once. Once a section
  // is in this set it stays there, so re-expanding a section the
  // user collapsed renders its cards again, and scrolling a
  // user-collapsed section back into view never re-expands it.
  const [mountedCategories, setMountedCategories] = useState<ReadonlySet<string>>(() => {
    if (typeof IntersectionObserver === 'undefined') {
      return new Set(PREVIEW_CATEGORIES);
    }
    return new Set(PREVIEW_CATEGORIES.slice(0, 1));
  });
  // A ref mirror of the mounted set, so the in-view and idle
  // callbacks (which outlive a render) can tell whether a section
  // is already mounted without a stale closure.
  const mountedRef = useRef(mountedCategories);
  useEffect(() => {
    mountedRef.current = mountedCategories;
  });

  // Sections the scroll-into-view trigger just expanded, with the
  // timer that clears each entry. A header click landing inside
  // the one-second window is the expand click the scroll
  // pre-empted: the section is already open, so the click is
  // absorbed instead of collapsing it. After the window the entry
  // is gone and the header toggles normally, so a deliberate later
  // click still collapses the section.
  const autoExpandedRef = useRef(new Set<string>());
  const autoExpandedTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(
    () => () => {
      for (const timer of autoExpandedTimers.current.values()) clearTimeout(timer);
    },
    [],
  );

  const filtered = filterPreviewComponents(PREVIEW_COMPONENTS, query);
  const groups = groupPreviewComponents(filtered);

  // Mounts a section and expands it, unless it is already mounted:
  // a section the user collapsed stays collapsed when it scrolls
  // back into view. Shared by the in-view trigger and the idle
  // queue below.
  const mountCategory = useCallback((category: string) => {
    if (mountedRef.current.has(category)) return;
    mountedRef.current = new Set(mountedRef.current).add(category);
    setMountedCategories((previous) => {
      if (previous.has(category)) return previous;
      const next = new Set(previous);
      next.add(category);
      return next;
    });
    setCollapsedCategories((previous) => {
      if (!previous.has(category)) return previous;
      const next = new Set(previous);
      next.delete(category);
      return next;
    });
  }, []);

  // The scroll-into-view trigger (task 9.4): mounts and expands
  // the section, and marks it so the header click the scroll
  // pre-empted is absorbed instead of collapsing it. An already
  // mounted section is left alone, so a section the user collapsed
  // stays collapsed when it scrolls back into view, and its next
  // click expands it.
  const mountCategoryOnScroll = useCallback(
    (category: string) => {
      if (mountedRef.current.has(category)) return;
      mountCategory(category);
      autoExpandedRef.current.add(category);
      const existing = autoExpandedTimers.current.get(category);
      if (existing !== undefined) clearTimeout(existing);
      autoExpandedTimers.current.set(
        category,
        setTimeout(() => {
          autoExpandedRef.current.delete(category);
          autoExpandedTimers.current.delete(category);
        }, 1000),
      );
    },
    [mountCategory],
  );

  // Idle mounting (task 9.4): after first paint, the remaining
  // deferred sections mount one per idle callback, in registry
  // order, so the page reaches the familiar all-sections-visible
  // state without blocking first paint. MUI X is excluded, so its
  // lazy chunk still loads only on first open. Where
  // requestIdleCallback is unavailable the fallback is a one-second
  // timer; where IntersectionObserver is unavailable there is
  // nothing to mount, because every section mounted up front.
  useEffect(() => {
    let cancelled = false;
    let idleId: number | undefined;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    const mountNext = (): void => {
      if (cancelled) return;
      const next = PREVIEW_CATEGORIES.find(
        (category) =>
          !IDLE_EXCLUDED_CATEGORIES.has(category) &&
          !mountedRef.current.has(category),
      );
      if (next === undefined) return;
      mountCategory(next);
      if (typeof requestIdleCallback !== 'undefined') {
        idleId = requestIdleCallback(mountNext);
      } else {
        timers.push(setTimeout(mountNext, 1000));
      }
    };
    if (typeof requestIdleCallback !== 'undefined') {
      idleId = requestIdleCallback(mountNext);
    } else {
      timers.push(setTimeout(mountNext, 1000));
    }
    return () => {
      cancelled = true;
      if (idleId !== undefined) cancelIdleCallback(idleId);
      for (const timerId of timers) clearTimeout(timerId);
    };
  }, [mountCategory]);

  const toggleCategory = (category: string) => {
    // The scroll trigger just expanded this section, so this click
    // is the expand click the scroll pre-empted: absorb it and
    // leave the section open.
    if (autoExpandedRef.current.has(category)) {
      autoExpandedRef.current.delete(category);
      const timer = autoExpandedTimers.current.get(category);
      if (timer !== undefined) {
        clearTimeout(timer);
        autoExpandedTimers.current.delete(category);
      }
      return;
    }
    setCollapsedCategories((previous) => {
      const next = new Set(previous);
      if (next.has(category)) {
        next.delete(category);
      } else {
        next.add(category);
      }
      return next;
    });
    // Expanding mounts the section. Collapsing leaves a mounted
    // section mounted (the updater below is a no-op for it), so
    // re-expanding renders the cards again.
    if (!mountedRef.current.has(category)) {
      mountedRef.current = new Set(mountedRef.current).add(category);
    }
    setMountedCategories((previous) => {
      if (previous.has(category)) return previous;
      const next = new Set(previous);
      next.add(category);
      return next;
    });
  };

  // Collapse all / expand all (Karl, Dec 8, 2026, modelled on the
  // competitor's control at the right of the search input): one
  // button whose icon and tooltip flip with state. It operates on
  // the full registry set, not the filtered groups, so a search
  // query never changes what the button does or what it shows:
  // search surfaces a matching section's header and badge whether
  // the section is collapsed or expanded, and collapsing all never
  // hides a match.
  const allCollapsed = PREVIEW_CATEGORIES.every((category) =>
    collapsedCategories.has(category),
  );

  const toggleAllCategories = () => {
    if (allCollapsed) {
      // Expanding mounts every section, MUI X included: expanding
      // is opening it, so its lazy chunk loads on first open, the
      // same as expanding it from its own header. The 9.4 idle
      // exclusion is untouched: idle mounting still never opens
      // MUI X on its own.
      mountedRef.current = new Set(PREVIEW_CATEGORIES);
      setMountedCategories(new Set(PREVIEW_CATEGORIES));
      setCollapsedCategories(new Set());
    } else {
      // Collapsing never unmounts, and it must also mark every
      // section mounted: collapsing shrinks the page until every
      // header is in view, and the 9.4 scroll-into-view trigger
      // mounts and expands each unmounted section it sees, while
      // idle mounting does the same for the next deferred one, so
      // a collapse that left sections unmounted would be undone
      // behind the button and its label would never flip. Mounted
      // only gates rendering, which still needs the section
      // expanded, so marking them mounted costs no DOM and fetches
      // no chunk (MUI X included: its grid renders only when the
      // section is expanded).
      mountedRef.current = new Set(PREVIEW_CATEGORIES);
      setMountedCategories(new Set(PREVIEW_CATEGORIES));
      setCollapsedCategories(new Set(PREVIEW_CATEGORIES));
    }
  };

  return (
    <>
      <Box sx={{ alignItems: 'center', display: 'flex', gap: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <SearchBox mode={activeMode} onChange={setQuery} value={query} />
        </Box>
        {/* One button, icon and tooltip flipping with state (Karl,
            Dec 8, 2026, revised the same day): the icon is the
            stacked-carets pair above, showing the state, not the
            action: carets pointing at each other while collapsed,
            away from each other while expanded. Tooltip above the
            button, the shell convention (item 33). No span wrapper:
            the button is never disabled, so hover always lands.
            Shell chrome, so it takes no project token styling;
            32px square to match the search box, padding 0 so the
            26px stacked pair is not squeezed. Its ink is pinned to
            the shell ink (item 61, Karl, Dec 8, 2026): the bare
            IconButton defaulted to MUI action.active grey,
            rgba(0, 0, 0, 0.54) in light mode, while the section
            header carets read the shell ink, so the button read
            grey next to near-black carets. */}
        <Tooltip placement="top" title={allCollapsed ? 'Expand all' : 'Collapse all'}>
          <IconButton
            aria-label={allCollapsed ? 'Expand all' : 'Collapse all'}
            onClick={toggleAllCategories}
            size="small"
            sx={{ color: shellInkForMode(activeMode), height: 32, padding: 0, width: 32 }}
          >
            <StackedCaretsIcon pointingIn={allCollapsed} />
          </IconButton>
        </Tooltip>
      </Box>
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
              mounted={mountedCategories.has(group.category)}
              onHeaderInView={mountCategoryOnScroll}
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
