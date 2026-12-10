import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DocumentPanel } from './DocumentPanel';

const respond = (status: number, body: unknown = {}) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe('DocumentPanel', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('adds the document and reports how many paragraphs were stored', async () => {
    const fetchMock = respond(201, { documentId: 'handbook', chunkCount: 2 });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<DocumentPanel />);

    await user.type(screen.getByLabelText('Name (optional)'), 'handbook');
    await user.type(screen.getByLabelText('Text'), 'Refunds take 30 days.');
    await user.click(screen.getByRole('button', { name: 'Add document' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Added 2 paragraphs as “handbook”.',
    );
    expect(screen.getByLabelText('Text')).toHaveValue('');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      text: 'Refunds take 30 days.',
      documentId: 'handbook',
    });
  });

  it('shows the error and keeps the text when adding fails', async () => {
    vi.stubGlobal('fetch', respond(400));
    const user = userEvent.setup();
    render(<DocumentPanel />);

    await user.type(screen.getByLabelText('Text'), 'Some text.');
    await user.click(screen.getByRole('button', { name: 'Add document' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not add the document (HTTP 400).',
    );
    expect(screen.getByLabelText('Text')).toHaveValue('Some text.');
  });

  it('disables the button until there is text', () => {
    render(<DocumentPanel />);

    expect(screen.getByRole('button', { name: 'Add document' })).toBeDisabled();
  });
});
