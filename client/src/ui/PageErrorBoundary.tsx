import { Button, Card, Text } from '@mantine/core';
import { Component, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Card role="alert">
        <Text fw={700} mb="xs">This page couldn't be shown</Text>
        <Text size="sm" c="dimmed" mb="md">
          The app may have been updated or stopped. Check that the start.bat window is still open, then reload. An import you haven't saved stays in the Import page until you reload.
        </Text>
        <Button variant="default" onClick={() => window.location.reload()}>Reload</Button>
      </Card>
    );
  }
}

/** Keeps the menu, and an import in progress, when a page fails or can't be loaded. Another page gets a fresh try. */
export function PageErrorBoundary({ children }: { children: ReactNode }) {
  return <Boundary key={useLocation().pathname}>{children}</Boundary>;
}
