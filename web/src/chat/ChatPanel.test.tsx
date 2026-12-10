import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeEventSource } from '../test/fakeEventSource';
import { ChatPanel } from './ChatPanel';

async function askQuestion(question: string) {
  const user = userEvent.setup();
  render(<ChatPanel />);
  await user.type(screen.getByLabelText('Question'), question);
  await user.click(screen.getByRole('button', { name: 'Send' }));
  return { user, source: FakeEventSource.latest() };
}

describe('ChatPanel', () => {
  beforeEach(() => {
    FakeEventSource.instances = [];
    vi.stubGlobal('EventSource', FakeEventSource);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('shows the question, then the answer as it streams in', async () => {
    const { source } = await askQuestion('How long do refunds take?');

    expect(screen.getByText('How long do refunds take?')).toBeInTheDocument();
    expect(screen.getByText('Thinking…')).toBeInTheDocument();
    expect(screen.getByLabelText('Question')).toHaveValue('');

    act(() => source.emit('token', { text: 'Refunds take' }));
    expect(screen.getByText('Refunds take')).toBeInTheDocument();

    act(() => source.emit('token', { text: ' 30 days.' }));
    expect(screen.getByText('Refunds take 30 days.')).toBeInTheDocument();
  });

  it('offers Stop while streaming and Send again when the answer is done', async () => {
    const { source } = await askQuestion('q');

    expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Send' }),
    ).not.toBeInTheDocument();

    act(() => source.emit('done', {}));

    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  it('closes the stream and marks the answer stopped on Stop', async () => {
    const { user, source } = await askQuestion('q');
    act(() => source.emit('token', { text: 'Partial' }));

    await user.click(screen.getByRole('button', { name: 'Stop' }));

    expect(source.closed).toBe(true);
    expect(screen.getByText('(stopped)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  it('shows the error when answering fails', async () => {
    const { source } = await askQuestion('q');

    act(() =>
      source.emit('failed', {
        message: 'Something went wrong while answering.',
      }),
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something went wrong while answering.',
    );
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  it('does not send a blank question', async () => {
    const user = userEvent.setup();
    render(<ChatPanel />);

    await user.type(screen.getByLabelText('Question'), '   ');

    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
    expect(FakeEventSource.instances).toHaveLength(0);
  });

  it('closes an open stream when it unmounts', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ChatPanel />);
    await user.type(screen.getByLabelText('Question'), 'q');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    unmount();

    expect(FakeEventSource.latest().closed).toBe(true);
  });
});
