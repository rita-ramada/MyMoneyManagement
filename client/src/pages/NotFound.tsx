import { Button } from '@mantine/core';
import { IconMapOff } from '@tabler/icons-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../ui/PageHeader';
import { PageMessage } from '../ui/PageMessage';

export default function NotFound() {
  return (
    <div className="page">
      <PageHeader title="Page not found" />
      <PageMessage icon={IconMapOff} title="There's no page at this address" text="The link may be old, or the address may have a typing mistake.">
        <Button component={Link} to="/" variant="gradient">Go to Home</Button>
      </PageMessage>
    </div>
  );
}
