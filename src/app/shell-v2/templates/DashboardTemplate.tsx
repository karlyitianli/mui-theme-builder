import { Card, Typography } from '@mui/material';

import { useEditorState } from '../../../state/editor-hooks';
import { shellBorderForMode } from '../shell-border';

// Placeholder for the MUI Dashboard template port (task 2.3). The
// template registry points the Dashboard entry here until the port
// lands; the port replaces this component's body without touching the
// registry or the Templates tab wiring. It renders inside the
// Templates view's PreviewProvider, so the card's surface, radius,
// and elevation come from the project theme, like the component
// cards. The hairline edge and the fixed 16px padding follow the
// card rule from PreviewArea: the dark defaults make the paper and
// page colors identical, so the edge would vanish without the shell
// border, and spacing units inside the provider would resolve
// against the project's spacing scale.
export function DashboardTemplate() {
  const { activeMode } = useEditorState();

  return (
    <Card sx={{ border: shellBorderForMode(activeMode), p: '16px' }}>
      <Typography sx={{ fontSize: 14, fontWeight: 600, lineHeight: '20px' }}>
        Dashboard
      </Typography>
      <Typography
        color="text.secondary"
        sx={{ fontSize: 14, lineHeight: '20px', mt: '16px' }}
      >
        The Dashboard template port is in progress.
      </Typography>
    </Card>
  );
}
