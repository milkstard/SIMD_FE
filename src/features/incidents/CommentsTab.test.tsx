import type { InfiniteData } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import type { components } from '@/api/generated/schema';
import { incidentKeys, meKeys } from '@/api/keys';
import { registerHandlers } from '@/realtime/handlers';
import { ToastHost } from '@/shared/toast/ToastHost';
import { createFakeConnection } from '@/test/fakeConnection';
import {
  cleanAttachment,
  currentUser,
  incidentDetail,
  internalComment,
  pendingAttachment,
  publicComment,
} from '@/test/msw/fixtures';
import { server } from '@/test/msw/server';
import { renderAtIncidentDetail } from '@/test/renderAtIncidentDetail';
import { mockAuth } from '@/test/renderWithProviders';
import { CommentsTab } from './CommentsTab';

type CommentDto = components['schemas']['CommentDto'];
type CommentPage = components['schemas']['CommentDtoPaged'];

vi.setConfig({ testTimeout: 20_000 });

const TIMEOUT = { timeout: 20_000 };
const INCIDENT_ID = incidentDetail.id ?? '';
const commentId = (n: number) => `c0aa0000-0000-4000-8000-${String(100 + n).padStart(12, '0')}`;
const INTERNAL_TOGGLE = /internal comment/i;

beforeEach(() => mockAuth());
afterEach(() => vi.restoreAllMocks());

function renderTab(incidentId = incidentDetail.id) {
  const view = renderAtIncidentDetail(
    <>
      <CommentsTab incidentId={incidentId} />
      <ToastHost />
    </>,
  );
  // Roles gate the UI, so wait for /me before asserting anything that depends on them.
  const meLoaded = () =>
    waitFor(() => expect(view.queryClient.getQueryData(meKeys.current())).toBeDefined(), TIMEOUT);
  return { ...view, meLoaded };
}

function serveRoles(roles: string[]) {
  server.use(http.get('*/me', () => HttpResponse.json({ ...currentUser, roles })));
}

const cached = (queryClient: ReturnType<typeof renderTab>['queryClient']) =>
  queryClient.getQueryData<InfiniteData<CommentPage>>(incidentKeys.comments(INCIDENT_ID));

const newComment = (over: CommentDto = {}): CommentDto => ({
  ...publicComment,
  id: 'c0aa0000-0000-4000-8000-0000000000aa',
  body: '<p>Fresh comment</p>',
  ...over,
});

describe('CommentsTab list', () => {
  it('shows a skeleton, then the comments oldest first with author, time and rich body', async () => {
    renderTab();
    expect(screen.getByRole('status', { name: /loading comments/i })).toBeInTheDocument();

    expect(
      await screen.findByText('Still failing for', { exact: false }, TIMEOUT),
    ).toBeInTheDocument();
    expect(screen.getByText('card').tagName).toBe('STRONG');
    expect(screen.getByText('Rita Reporter')).toBeInTheDocument();
    const items = screen.getAllByRole('listitem');
    expect(within(items[0]).getByText('Rita Reporter')).toBeInTheDocument();
    expect(within(items[1]).getByText('Ada Responder')).toBeInTheDocument();
  });

  it('shows an empty state when there are no comments', async () => {
    server.use(
      http.get('*/incidents/:id/comments', () =>
        HttpResponse.json({ items: [], nextCursor: null, totalCount: null }),
      ),
    );
    renderTab();
    expect(await screen.findByText('No comments yet', undefined, TIMEOUT)).toBeInTheDocument();
  });

  it('shows an inline retry when loading fails, and recovers', async () => {
    let fail = true;
    server.use(
      http.get('*/incidents/:id/comments', () =>
        fail
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json({ items: [publicComment], nextCursor: null, totalCount: null }),
      ),
    );
    renderTab();
    expect(
      await screen.findByText('The comments could not be loaded.', undefined, TIMEOUT),
    ).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Rita Reporter', undefined, TIMEOUT)).toBeInTheDocument();
  });

  it('loads further pages on demand and retries a failed next page', async () => {
    let failNext = true;
    server.use(
      http.get('*/incidents/:id/comments', ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        if (!cursor)
          return HttpResponse.json({ items: [publicComment], nextCursor: 'p2', totalCount: null });
        if (failNext) return new HttpResponse(null, { status: 500 });
        return HttpResponse.json({ items: [internalComment], nextCursor: null, totalCount: null });
      }),
    );
    renderTab();
    const loadMore = await screen.findByRole('button', { name: 'Load more comments' }, TIMEOUT);
    expect(screen.queryByText('Gateway timeout suspected, do not share.')).not.toBeInTheDocument();

    await userEvent.click(loadMore);
    expect(
      await screen.findByText('The next comments could not be loaded.', undefined, TIMEOUT),
    ).toBeInTheDocument();

    failNext = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByText('Gateway timeout suspected, do not share.', undefined, TIMEOUT),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /load more/i })).not.toBeInTheDocument();
  });

  it('renders hostile HTML inertly', async () => {
    server.use(
      http.get('*/incidents/:id/comments', () =>
        HttpResponse.json({
          items: [
            newComment({
              body: '<p>safe</p><script>window.__pwned = true</script><img src="x" onerror="window.__pwned = true">',
            }),
          ],
          nextCursor: null,
          totalCount: null,
        }),
      ),
    );
    const { container } = renderTab();
    await screen.findByText('safe', undefined, TIMEOUT);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('[onerror]')).toBeNull();
    expect((window as unknown as { __pwned?: boolean }).__pwned).toBeUndefined();
  });

  it('marks an edited comment', async () => {
    server.use(
      http.get('*/incidents/:id/comments', () =>
        HttpResponse.json({
          items: [newComment({ editedAt: '2026-10-18T09:55:00Z' })],
          nextCursor: null,
          totalCount: null,
        }),
      ),
    );
    renderTab();
    expect(await screen.findByText(/\(edited/, undefined, TIMEOUT)).toBeInTheDocument();
  });
});

describe('a failed refresh', () => {
  it('shows an inline retry above the cached comments, which stay visible', async () => {
    const { queryClient } = renderTab();
    await screen.findByText('Rita Reporter', undefined, TIMEOUT);
    let fail = true;
    server.use(
      http.get('*/incidents/:id/comments', () =>
        fail
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json({ items: [publicComment], nextCursor: null, totalCount: null }),
      ),
    );

    await act(() =>
      queryClient.invalidateQueries({ queryKey: incidentKeys.comments(INCIDENT_ID) }),
    );

    expect(
      await screen.findByText('The comments could not be loaded.', undefined, TIMEOUT),
    ).toBeInTheDocument();
    expect(screen.getByText('Rita Reporter')).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(
      () => expect(screen.queryByText('The comments could not be loaded.')).not.toBeInTheDocument(),
      TIMEOUT,
    );
  });
});

describe('roles', () => {
  it.each([['Responder'], ['TeamLead'], ['Admin']])(
    'shows the internal toggle and the Internal badge to %s',
    async (role) => {
      serveRoles([role]);
      const { meLoaded } = renderTab();
      await meLoaded();
      expect(await screen.findByLabelText(INTERNAL_TOGGLE, undefined, TIMEOUT)).toBeInTheDocument();
      expect(
        await screen.findByText('Internal', { selector: 'span' }, TIMEOUT),
      ).toBeInTheDocument();
      expect(screen.getByText('Gateway timeout suspected, do not share.')).toBeInTheDocument();
    },
  );

  it('hides the internal toggle from a Reporter', async () => {
    serveRoles(['Reporter']);
    const { meLoaded } = renderTab();
    await meLoaded();
    await screen.findByText('Rita Reporter', undefined, TIMEOUT);
    expect(screen.getByRole('textbox', { name: 'Add a comment' })).toBeInTheDocument();
    expect(screen.queryByLabelText(INTERNAL_TOGGLE)).not.toBeInTheDocument();
  });

  it('hides the internal toggle while /me has not answered', async () => {
    server.use(http.get('*/me', () => HttpResponse.json({}, { status: 500 })));
    renderTab();
    await screen.findByText('Rita Reporter', undefined, TIMEOUT);
    expect(screen.queryByLabelText(INTERNAL_TOGGLE)).not.toBeInTheDocument();
  });

  it('never renders an internal comment for a Reporter, even when the cache or an event delivers one', async () => {
    serveRoles(['Reporter']);
    const { queryClient, meLoaded } = renderTab();
    await meLoaded();
    await screen.findByText('Rita Reporter', undefined, TIMEOUT);
    // The API already filters, so the fixture list holds the internal comment only for the responders' view: serve it hostile.
    const { connection, emit } = createFakeConnection();
    registerHandlers(connection, queryClient);

    act(() => {
      emit('CommentAdded', {
        incidentId: incidentDetail.id,
        comment: newComment({
          id: 'c0aa0000-0000-4000-8000-0000000000bb',
          body: '<p>Leaked secret</p>',
          isInternal: true,
        }),
      });
    });
    act(() => {
      queryClient.setQueryData<InfiniteData<CommentPage>>(
        incidentKeys.comments(INCIDENT_ID),
        (data) =>
          data
            ? {
                ...data,
                pages: data.pages.map((page) => ({
                  ...page,
                  items: [...(page.items ?? []), internalComment],
                })),
              }
            : data,
      );
    });

    expect(cached(queryClient)?.pages.flatMap((page) => page.items).length).toBeGreaterThan(2);
    expect(screen.queryByText('Leaked secret')).not.toBeInTheDocument();
    expect(screen.queryByText('Gateway timeout suspected, do not share.')).not.toBeInTheDocument();
    expect(screen.queryByText('Internal', { selector: 'span' })).not.toBeInTheDocument();
  });
});

describe('adding a comment', () => {
  function recordPosts() {
    const posts: { headers: Headers; body: { body?: string; isInternal?: boolean } }[] = [];
    server.use(
      http.post('*/incidents/:id/comments', async ({ request }) => {
        posts.push({
          headers: request.headers,
          body: (await request.json()) as { body?: string; isInternal?: boolean },
        });
        return HttpResponse.json(newComment({ id: commentId(posts.length) }), { status: 201 });
      }),
    );
    return posts;
  }

  async function post(text: string) {
    const box = await screen.findByRole('textbox', { name: 'Add a comment' }, TIMEOUT);
    await userEvent.clear(box);
    await userEvent.click(box);
    await userEvent.paste(text);
    await userEvent.click(screen.getByRole('button', { name: 'Post comment' }));
  }

  it('posts, shows the comment from the 201 and clears the box', async () => {
    const posts = recordPosts();
    const { queryClient } = renderTab();
    await screen.findByText('Rita Reporter', undefined, TIMEOUT);
    queryClient.setQueryData(incidentKeys.detail('INC-1042'), {
      ...incidentDetail,
      commentCount: 1,
    });

    await post('Fresh comment');

    expect(await screen.findByText('Fresh comment', undefined, TIMEOUT)).toBeInTheDocument();
    expect(posts[0].body).toEqual({ body: 'Fresh comment', isInternal: false });
    expect(posts[0].headers.get('Idempotency-Key')).toBeTruthy();
    expect(screen.getByRole('textbox', { name: 'Add a comment' })).toHaveValue('');
    expect(
      queryClient.getQueryData<{ commentCount: number }>(incidentKeys.detail('INC-1042'))
        ?.commentCount,
    ).toBe(2);
  });

  it('shows the comment once when the CommentAdded event follows the 201, and counts it once', async () => {
    recordPosts();
    const { queryClient } = renderTab();
    await screen.findByText('Rita Reporter', undefined, TIMEOUT);
    queryClient.setQueryData(incidentKeys.detail('INC-1042'), {
      ...incidentDetail,
      commentCount: 1,
    });
    const { connection, emit } = createFakeConnection();
    registerHandlers(connection, queryClient);

    await post('Fresh comment');
    await screen.findByText('Fresh comment', undefined, TIMEOUT);
    act(() =>
      emit('CommentAdded', {
        incidentId: incidentDetail.id,
        comment: newComment({ id: commentId(1) }),
      }),
    );

    expect(screen.getAllByText('Fresh comment')).toHaveLength(1);
    expect(
      queryClient.getQueryData<{ commentCount: number }>(incidentKeys.detail('INC-1042'))
        ?.commentCount,
    ).toBe(2);
  });

  it('shows a comment from another user live, exactly once', async () => {
    const { queryClient } = renderTab();
    await screen.findByText('Rita Reporter', undefined, TIMEOUT);
    const { connection, emit } = createFakeConnection();
    registerHandlers(connection, queryClient);
    const incoming = newComment({ body: '<p>From a colleague</p>' });

    act(() => emit('CommentAdded', { incidentId: incidentDetail.id, comment: incoming }));
    act(() => emit('CommentAdded', { incidentId: incidentDetail.id, comment: incoming }));

    expect(await screen.findAllByText('From a colleague')).toHaveLength(1);
  });

  it('works on a closed incident (no status gate)', async () => {
    server.use(
      http.get('*/incidents/INC-1042', () =>
        HttpResponse.json({ ...incidentDetail, status: 'Closed' }),
      ),
    );
    const posts = recordPosts();
    renderTab();
    await post('After close');
    await waitFor(() => expect(posts).toHaveLength(1), TIMEOUT);
  });

  it('sends isInternal true for a responder who switched it on, and false for a Reporter', async () => {
    const posts = recordPosts();
    const responder = renderTab();
    await responder.meLoaded();
    await userEvent.click(await screen.findByLabelText(INTERNAL_TOGGLE, undefined, TIMEOUT));
    await post('Responder note');
    await waitFor(() => expect(posts).toHaveLength(1), TIMEOUT);
    expect(posts[0].body).toEqual({ body: 'Responder note', isInternal: true });
    responder.unmount();

    serveRoles(['Reporter']);
    const reporter = renderTab();
    await reporter.meLoaded();
    await post('Reporter note');
    await waitFor(() => expect(posts).toHaveLength(2), TIMEOUT);
    expect(posts[1].body).toEqual({ body: 'Reporter note', isInternal: false });
  });

  it('keeps the internal switch on after posting, and clears only the text', async () => {
    recordPosts();
    const { meLoaded } = renderTab();
    await meLoaded();
    const toggle = await screen.findByLabelText(INTERNAL_TOGGLE, undefined, TIMEOUT);
    await userEvent.click(toggle);
    await post('First internal note');
    await waitFor(
      () => expect(screen.getByRole('textbox', { name: 'Add a comment' })).toHaveValue(''),
      TIMEOUT,
    );
    expect(toggle).toBeChecked();
  });

  it('never shows an internal comment that the 201 of a Reporter delivers, and does not count it', async () => {
    serveRoles(['Reporter']);
    server.use(
      http.post('*/incidents/:id/comments', () =>
        HttpResponse.json(
          newComment({ id: commentId(9), body: '<p>Leaked via 201</p>', isInternal: true }),
          { status: 201 },
        ),
      ),
    );
    const { queryClient, meLoaded } = renderTab();
    await meLoaded();
    await screen.findByText('Rita Reporter', undefined, TIMEOUT);
    queryClient.setQueryData(incidentKeys.detail('INC-1042'), {
      ...incidentDetail,
      commentCount: 1,
    });

    await post('Hello');

    await waitFor(() => expect(cached(queryClient)?.pages[0].items).toHaveLength(3), TIMEOUT);
    expect(screen.queryByText('Leaked via 201')).not.toBeInTheDocument();
    expect(
      queryClient.getQueryData<{ commentCount: number }>(incidentKeys.detail('INC-1042'))
        ?.commentCount,
    ).toBe(1);
  });

  it.each([
    [429, 'Too many requests. Wait a moment and try again.'],
    [500, 'The comment could not be posted. Try again.'],
  ])('toasts fixed copy for a %i and keeps the draft', async (status, message) => {
    server.use(http.post('*/incidents/:id/comments', () => new HttpResponse(null, { status })));
    renderTab();
    await post('Keep me');
    expect(await screen.findByText(message, undefined, TIMEOUT)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Add a comment' })).toHaveValue('Keep me');
  });

  it('requires a body before sending', async () => {
    const posts = recordPosts();
    renderTab();
    await screen.findByText('Rita Reporter', undefined, TIMEOUT);
    await userEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    expect(await screen.findByText('Write a comment before posting.')).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it('maps a 422 onto the form', async () => {
    server.use(
      http.post('*/incidents/:id/comments', () =>
        HttpResponse.json(
          {
            title: 'Validation failed',
            status: 422,
            errors: { body: ['Nothing is left after sanitizing.'] },
          },
          { status: 422, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    renderTab();
    await post('<script></script>');
    expect(
      await screen.findByText('Nothing is left after sanitizing.', undefined, TIMEOUT),
    ).toBeInTheDocument();
  });

  it('toasts a 403 on an internal comment and switches the toggle off', async () => {
    server.use(
      http.post('*/incidents/:id/comments', () =>
        HttpResponse.json(
          { title: 'Internal comment not permitted', status: 403 },
          { status: 403, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    const { meLoaded } = renderTab();
    await meLoaded();
    const toggle = await screen.findByLabelText(INTERNAL_TOGGLE, undefined, TIMEOUT);
    await userEvent.click(toggle);
    expect(toggle).toBeChecked();

    await post('Secret');

    expect(
      await screen.findByText('You cannot post internal comments.', undefined, TIMEOUT),
    ).toBeInTheDocument();
    expect(toggle).not.toBeChecked();
    const warning = /would make this comment and any attached files public/;
    expect(screen.getByText(warning)).toBeInTheDocument();

    await userEvent.click(toggle);
    expect(screen.queryByText(warning)).not.toBeInTheDocument();
  });

  it('shows a generic toast for a 413', async () => {
    server.use(
      http.post('*/incidents/:id/comments', () => new HttpResponse(null, { status: 413 })),
    );
    renderTab();
    await post('Huge');
    expect(
      await screen.findByText('The comment is too large to send.', undefined, TIMEOUT),
    ).toBeInTheDocument();
  });

  it('keeps the Idempotency-Key for a retry of the same text and uses a new one for the next comment', async () => {
    let attempt = 0;
    const keys: (string | null)[] = [];
    server.use(
      http.post('*/incidents/:id/comments', ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'));
        attempt += 1;
        return attempt === 1
          ? new HttpResponse(null, { status: 500 })
          : HttpResponse.json(newComment({ id: commentId(attempt) }), { status: 201 });
      }),
    );
    renderTab();
    await post('Same text');
    await screen.findByText('The comment could not be posted. Try again.', undefined, TIMEOUT);
    await userEvent.click(screen.getByRole('button', { name: 'Post comment' }));
    await waitFor(() => expect(keys).toHaveLength(2), TIMEOUT);
    expect(keys[1]).toBe(keys[0]);

    await waitFor(
      () => expect(screen.getByRole('textbox', { name: 'Add a comment' })).toHaveValue(''),
      TIMEOUT,
    );
    await post('Another one');
    await waitFor(() => expect(keys).toHaveLength(3), TIMEOUT);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it('sends one request on a double click', async () => {
    const posts = recordPosts();
    renderTab();
    const box = await screen.findByRole('textbox', { name: 'Add a comment' }, TIMEOUT);
    await userEvent.click(box);
    await userEvent.paste('Once');
    await userEvent.dblClick(screen.getByRole('button', { name: 'Post comment' }));
    await screen.findByText('Fresh comment', undefined, TIMEOUT);
    expect(posts).toHaveLength(1);
  });
});

describe('comment attachments', () => {
  const fileInput = () => screen.getByLabelText('Attachment files');
  const png = (name = 'shot.png') => new File(['x'], name, { type: 'image/png' });
  const anyFile = () => userEvent.setup({ applyAccept: false });

  function countUploads() {
    const counter = { count: 0 };
    server.use(
      http.post('*/attachments', () => {
        counter.count++;
        return HttpResponse.json(pendingAttachment, { status: 201 });
      }),
    );
    return counter;
  }

  function recordPosts() {
    const posts: { key: string | null; body: { attachmentIds?: string[] } }[] = [];
    server.use(
      http.post('*/incidents/:id/comments', async ({ request }) => {
        const body = (await request.json()) as { attachmentIds?: string[] };
        posts.push({ key: request.headers.get('Idempotency-Key'), body });
        return HttpResponse.json(
          newComment({ id: commentId(posts.length), attachments: [pendingAttachment] }),
          { status: 201 },
        );
      }),
    );
    return posts;
  }

  async function write(text: string) {
    const box = await screen.findByRole('textbox', { name: 'Add a comment' }, TIMEOUT);
    await userEvent.click(box);
    await userEvent.paste(text);
  }
  const send = () => userEvent.click(screen.getByRole('button', { name: 'Post comment' }));

  it('uploads a file, sends its id, shows it on the comment and clears the dropzone', async () => {
    const posts = recordPosts();
    renderTab();
    await write('With a file');
    await anyFile().upload(fileInput(), png('screenshot.png'));
    await screen.findByRole('list', { name: 'Selected files' }, TIMEOUT);
    await screen.findByText('Pending', undefined, TIMEOUT);

    await send();

    const attached = await screen.findByRole('list', { name: 'Comment attachments' }, TIMEOUT);
    expect(within(attached).getByText('screenshot.png')).toBeInTheDocument();
    expect(posts[0].body.attachmentIds).toEqual([pendingAttachment.id]);
    await waitFor(
      () =>
        expect(screen.queryByRole('list', { name: 'Selected files' })).not.toBeInTheDocument(),
      TIMEOUT,
    );

    // The next comment starts without the previous files.
    await write('No file');
    await send();
    await waitFor(() => expect(posts).toHaveLength(2), TIMEOUT);
    expect(posts[1].body).not.toHaveProperty('attachmentIds');
  });

  it('rejects oversized and disallowed files before any request', async () => {
    const uploads = countUploads();
    renderTab();
    await screen.findByRole('textbox', { name: 'Add a comment' }, TIMEOUT);
    const big = png('big.png');
    Object.defineProperty(big, 'size', { value: 26 * 1024 * 1024 });

    await anyFile().upload(fileInput(), [
      big,
      new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' }),
    ]);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('big.png: The file is larger than 25 MB.');
    expect(alert).toHaveTextContent('logo.svg: SVG files are not allowed.');
    expect(uploads.count).toBe(0);
  });

  it('limits a comment to ten files', async () => {
    const uploads = countUploads();
    renderTab();
    await screen.findByRole('textbox', { name: 'Add a comment' }, TIMEOUT);

    await anyFile().upload(
      fileInput(),
      Array.from({ length: 11 }, (_, i) => png(`f${i}.png`)),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'f10.png: At most 10 files per comment.',
    );
    await waitFor(() => expect(uploads.count).toBe(10), TIMEOUT);
  });

  it('waits for uploads before posting', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.post('*/attachments', async () => {
        await gate;
        return HttpResponse.json(pendingAttachment, { status: 201 });
      }),
    );
    const posts = recordPosts();
    renderTab();
    await write('Too early');
    await anyFile().upload(fileInput(), png());

    await send();

    expect(await screen.findByText('Wait for the uploads to finish.')).toBeInTheDocument();
    expect(posts).toHaveLength(0);

    release();
    await waitFor(
      () => expect(screen.queryByText('Wait for the uploads to finish.')).not.toBeInTheDocument(),
      TIMEOUT,
    );
    await send();
    await waitFor(() => expect(posts).toHaveLength(1), TIMEOUT);
  });

  it('shows a 422 on attachmentIds at the dropzone, keeps the files and retries with a new key', async () => {
    const keys: (string | null)[] = [];
    const message = 'One or more attachments are unknown, already linked or not available.';
    server.use(
      http.post('*/incidents/:id/comments', ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'));
        return HttpResponse.json(
          { status: 422, errors: { attachmentIds: [message] } },
          { status: 422, headers: { 'Content-Type': 'application/problem+json' } },
        );
      }),
    );
    renderTab();
    await write('Linked twice');
    await anyFile().upload(fileInput(), png());
    await screen.findByText('Pending', undefined, TIMEOUT);

    await send();

    expect(await screen.findByText(message, undefined, TIMEOUT)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Add a comment' })).toHaveValue('Linked twice');

    await userEvent.click(screen.getByRole('button', { name: 'Remove shot.png' }));
    await send();
    await waitFor(() => expect(keys).toHaveLength(2), TIMEOUT);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('shows the files of a comment delivered by CommentAdded', async () => {
    const { queryClient } = renderTab();
    await screen.findByText('Rita Reporter', undefined, TIMEOUT);
    const { connection, emit } = createFakeConnection();
    registerHandlers(connection, queryClient);

    act(() =>
      emit('CommentAdded', {
        incidentId: incidentDetail.id,
        comment: newComment({ attachments: [cleanAttachment] }),
      }),
    );

    expect(
      await screen.findByRole('link', { name: 'Download server.log' }, TIMEOUT),
    ).toHaveAttribute('href', `/api/v1/attachments/${cleanAttachment.id}/download`);
  });

  it('locks the text and files while the comment is posting', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.post('*/incidents/:id/comments', async () => {
        await gate;
        return HttpResponse.json(newComment(), { status: 201 });
      }),
    );
    const uploads = countUploads();
    renderTab();
    await write('Slow post');
    await anyFile().upload(fileInput(), png());
    await screen.findByText('Pending', undefined, TIMEOUT);

    await send();

    const choose = screen.getByRole('button', { name: 'Choose files' });
    await waitFor(() => expect(choose).toBeDisabled(), TIMEOUT);
    expect(screen.getByRole('button', { name: 'Remove shot.png' })).toBeDisabled();
    expect(screen.getByRole('textbox', { name: 'Add a comment' })).toHaveAttribute('readonly');
    fireEvent.drop(choose, { dataTransfer: { files: [png('late.png')] } });
    expect(screen.queryByText('late.png')).not.toBeInTheDocument();
    expect(uploads.count).toBe(1);

    release();
    // The dropzone is remounted after a post, so query the button again.
    await waitFor(
      () => expect(screen.getByRole('button', { name: 'Choose files' })).toBeEnabled(),
      TIMEOUT,
    );
  });

  it('locks Retry on a failed upload while the comment is posting', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.post('*/attachments', () => new HttpResponse(null, { status: 500 })),
      http.post('*/incidents/:id/comments', async () => {
        await gate;
        return HttpResponse.json(newComment(), { status: 201 });
      }),
    );
    renderTab();
    await write('Slow post');
    await anyFile().upload(fileInput(), png());
    const retry = await screen.findByRole('button', { name: 'Retry' }, TIMEOUT);

    await send();

    await waitFor(() => expect(retry).toBeDisabled(), TIMEOUT);
    release();
  });

  it('does not carry the draft or its files over to another incident', async () => {
    const otherId = 'c0aa0000-0000-4000-8000-0000000000ff';
    function Switcher() {
      const [id, setId] = useState(INCIDENT_ID);
      return (
        <>
          <button type="button" onClick={() => setId(otherId)}>
            Other incident
          </button>
          <CommentsTab incidentId={id} />
        </>
      );
    }
    const posts = recordPosts();
    renderAtIncidentDetail(<Switcher />);
    await write('Meant for the first one');
    await anyFile().upload(fileInput(), png());
    await screen.findByText('Pending', undefined, TIMEOUT);

    await userEvent.click(screen.getByRole('button', { name: 'Other incident' }));

    expect(screen.getByRole('textbox', { name: 'Add a comment' })).toHaveValue('');
    expect(screen.queryByRole('list', { name: 'Selected files' })).not.toBeInTheDocument();
    await write('For the second one');
    await send();
    await waitFor(() => expect(posts).toHaveLength(1), TIMEOUT);
    expect(posts[0].body).not.toHaveProperty('attachmentIds');
  });

  describe('on an internal comment', () => {
    const internalWithFile = { ...internalComment, attachments: [cleanAttachment] };
    const serve = (items: CommentDto[]) =>
      server.use(
        http.get('*/incidents/:id/comments', () =>
          HttpResponse.json({ items, nextCursor: null, totalCount: null }),
        ),
      );

    it('shows the files to a responder', async () => {
      serve([publicComment, internalWithFile]);
      renderTab();

      expect(
        await screen.findByRole('link', { name: 'Download server.log' }, TIMEOUT),
      ).toBeInTheDocument();
    });

    it('shows a Reporter neither the comment nor its files', async () => {
      serveRoles(['Reporter']);
      // Even if the API were to leak it, the hidden comment takes its files with it.
      serve([publicComment, internalWithFile]);
      const { meLoaded } = renderTab();
      await meLoaded();
      await screen.findByText('Rita Reporter', undefined, TIMEOUT);

      expect(screen.queryByText('server.log')).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: /download/i })).not.toBeInTheDocument();
    });
  });
});
