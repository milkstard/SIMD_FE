import { Box, Button, FormHelperText, Stack, Typography } from '@mui/material';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react';
import { AttachmentRow } from './AttachmentRow';
import { ACCEPT, ATTACHMENTS_MAX, partitionFiles, type RejectedFile } from './attachmentRules';

interface Entry {
  key: string;
  file: File;
}

interface AttachmentDropzoneProps {
  /** The ids of the usable uploads (uploaded and not infected), in the order they finished. */
  onIdsChange: (ids: string[]) => void;
  /** True while at least one file is still uploading. */
  onPendingChange: (pending: boolean) => void;
  /** Error for the whole list, e.g. a 422 on `attachmentIds`. */
  error?: string;
  /** Shown for each file over the count limit. */
  limitMessage: string;
  /** Blocks adding and removing files, e.g. while they are being submitted. */
  disabled?: boolean;
}

/**
 * Uploads files as they are added and reports the usable ids. It starts empty; remount it (`key`) to clear it.
 */
export function AttachmentDropzone({
  onIdsChange,
  onPendingChange,
  error,
  limitMessage,
  disabled = false,
}: AttachmentDropzoneProps) {
  const headingId = useId();
  // Held in a ref so rows get stable callbacks: an inline `onIdsChange` must not re-run their effects.
  const onChange = useRef(onIdsChange);
  useLayoutEffect(() => {
    onChange.current = onIdsChange;
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [rejected, setRejected] = useState<RejectedFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [pendingKeys, setPendingKeys] = useState<ReadonlySet<string>>(new Set());

  // Rows add ids in the same commit, so the latest list is tracked synchronously instead of in state.
  const ids = useRef<string[]>([]);
  const addId = useCallback((id: string) => {
    if (ids.current.includes(id)) return;
    ids.current = [...ids.current, id];
    onChange.current(ids.current);
  }, []);
  const removeId = useCallback((id: string) => {
    ids.current = ids.current.filter((existing) => existing !== id);
    onChange.current(ids.current);
  }, []);

  const setPending = useCallback((key: string, pending: boolean) => {
    setPendingKeys((current) => {
      if (current.has(key) === pending) return current;
      const next = new Set(current);
      if (pending) next.add(key);
      else next.delete(key);
      return next;
    });
  }, []);

  const uploading = pendingKeys.size > 0;
  useEffect(() => onPendingChange(uploading), [uploading, onPendingChange]);

  const removeEntry = useCallback((key: string) => {
    setEntries((current) => current.filter((entry) => entry.key !== key));
  }, []);

  function addFiles(files: File[]) {
    if (disabled) return;
    const { accepted, rejected: refused } = partitionFiles(
      files,
      ATTACHMENTS_MAX - entries.length,
      limitMessage,
    );
    setRejected(refused);
    if (accepted.length > 0) {
      setEntries((current) => [...current, ...accepted.map((file) => ({ key: crypto.randomUUID(), file }))]);
    }
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.target.files ?? []));
    event.target.value = ''; // allow choosing the same file again after removing it
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setDragging(false);
    addFiles(Array.from(event.dataTransfer.files));
  }

  return (
    <Box component="section" aria-labelledby={headingId}>
      <Typography id={headingId} variant="body1" sx={{ fontWeight: 600 }} gutterBottom>
        Attachments
      </Typography>
      <Stack
        spacing={2}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(!disabled);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        sx={{
          alignItems: 'flex-start',
          p: 4,
          border: 2,
          borderStyle: 'dashed',
          borderColor: dragging ? 'primary.main' : 'lineStrong',
          borderRadius: 2,
          bgcolor: dragging ? 'brandTint' : 'transparent',
        }}
      >
        <Typography variant="body2" color="text.secondary">
          Drag files here, or choose them. Images (PNG, JPG, GIF, WebP) and text, log or JSON files, up to 25 MB
          each, {ATTACHMENTS_MAX} files at most.
        </Typography>
        <Button variant="outlined" disabled={disabled} onClick={() => inputRef.current?.click()}>
          Choose files
        </Button>
        <input
          ref={inputRef}
          type="file"
          multiple
          disabled={disabled}
          accept={ACCEPT}
          aria-label="Attachment files"
          aria-hidden
          tabIndex={-1}
          onChange={handleChange}
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
        />
      </Stack>
      {rejected.length > 0 && (
        <Box role="alert" sx={{ mt: 2 }}>
          <Stack component="ul" sx={{ m: 0, pl: 4 }}>
            {rejected.map(({ name, reason }, index) => (
              <Typography key={`${name}-${index}`} component="li" variant="body2" color="error">
                {name}: {reason}
              </Typography>
            ))}
          </Stack>
        </Box>
      )}
      {error && <FormHelperText error>{error}</FormHelperText>}
      {entries.length > 0 && (
        <Stack component="ul" aria-label="Selected files" sx={{ m: 0, mt: 2, p: 0 }}>
          {entries.map(({ key, file }) => (
            <AttachmentRow
              key={key}
              entryKey={key}
              file={file}
              disabled={disabled}
              onRemove={removeEntry}
              onUsable={addId}
              onUnusable={removeId}
              onPendingChange={setPending}
            />
          ))}
        </Stack>
      )}
    </Box>
  );
}
