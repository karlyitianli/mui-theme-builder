import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';

// The reset confirm for the v2 shell (Phase 4). Shown by
// useProjectReset's callers when a reset or preset change would bury
// edits; see use-project-reset.ts. The copy names the preset being
// restored (the active preset for a reset, the chosen preset for a
// switch), because a reset now stays on the active preset instead of
// always returning to MUI defaults (Karl's Dec 4, 2026 video).
interface ResetProjectDialogProps {
  onCancel: () => void;
  onConfirm: () => void;
  open: boolean;
  presetName: string;
}

export function ResetProjectDialog({
  onCancel,
  onConfirm,
  open,
  presetName,
}: ResetProjectDialogProps) {
  return (
    <Dialog onClose={onCancel} open={open}>
      <DialogTitle>Reset the entire theme?</DialogTitle>
      <DialogContent>
        <DialogContentText>
          This returns both color schemes and every component to the {presetName} preset's
          defaults. You can undo the reset afterward.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button color="error" onClick={onConfirm}>
          Reset theme
        </Button>
      </DialogActions>
    </Dialog>
  );
}
