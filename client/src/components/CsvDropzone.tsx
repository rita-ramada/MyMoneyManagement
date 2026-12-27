import { Group, Text } from '@mantine/core';
import { Dropzone, type FileRejection } from '@mantine/dropzone';
import { IconFileSpreadsheet, IconUpload, IconX } from '@tabler/icons-react';
import { useState } from 'react';

/** The server accepts 5 MB of JSON; base64 makes the file a third larger. */
const MAX_BYTES = 3.5 * 1024 * 1024;
// Windows with Excel installed reports .csv as application/vnd.ms-excel.
const ACCEPT = { 'text/csv': ['.csv'], 'text/plain': ['.csv', '.txt'], 'application/vnd.ms-excel': ['.csv'], 'text/tab-separated-values': ['.tsv'] };

function whyRejected(rejections: FileRejection[]): string {
  const code = rejections[0]?.errors[0]?.code;
  if (code === 'too-many-files') return 'Drop one file at a time.';
  if (code === 'file-too-large') return 'That file is too large. Export a shorter period from your bank.';
  return "That isn't a CSV file. Export the transactions from your bank as CSV.";
}

interface Props { fileName?: string; onFile: (f: File) => Promise<void> }

export function CsvDropzone({ fileName, onFile }: Props) {
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Dropzone
        accept={ACCEPT}
        multiple={false}
        style={{ background: 'var(--mm-body)', borderColor: 'var(--mm-border)' }}
        maxSize={MAX_BYTES}
        role="button"
        aria-label="Choose a CSV file"
        inputProps={{ 'aria-label': 'CSV file' }}
        onDrop={([f]) => {
          setError(null);
          if (f) onFile(f).catch(() => setError('That file could not be read. Check it is still there and try again.'));
        }}
        onReject={(r) => setError(whyRejected(r))}
      >
        <Group justify="center" gap="md" mih={160} style={{ pointerEvents: 'none' }}>
          <Dropzone.Accept><IconUpload size={40} stroke={1.5} /></Dropzone.Accept>
          <Dropzone.Reject><IconX size={40} stroke={1.5} /></Dropzone.Reject>
          <Dropzone.Idle><IconFileSpreadsheet size={40} stroke={1.5} color="var(--mm-accent-text)" /></Dropzone.Idle>
          <div>
            <Text fw={600}>Drag your bank's CSV here, or click to choose a file</Text>
            <Text size="sm" c="dimmed">
              {fileName ? `Current file: ${fileName}` : 'Nothing is saved until you check the preview.'}
            </Text>
          </div>
        </Group>
      </Dropzone>
      {error && <p className="error" role="alert">{error}</p>}
    </>
  );
}
