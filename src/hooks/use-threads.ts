import { useCallback } from 'react';

import { watchMessages, watchThread, watchThreads } from '@/lib/threads';
import type { Message, Thread } from '@/types';

import { useSubscription, type Subscription } from './use-subscription';

const NO_THREADS: Thread[] = [];
const NO_MESSAGES: Message[] = [];

/** Every conversation the user is part of, on either side. */
export function useThreads(uid: string | undefined): Subscription<Thread[]> {
  const subscribe = useCallback(
    (onChange: (threads: Thread[]) => void, onError: (error: Error) => void) =>
      uid ? watchThreads(uid, onChange, onError) : () => {},
    [uid],
  );

  return useSubscription(uid ? subscribe : null, [uid], NO_THREADS);
}

export function useThread(threadId: string | undefined): Subscription<Thread | null> {
  const subscribe = useCallback(
    (onChange: (thread: Thread | null) => void, onError: (error: Error) => void) =>
      threadId ? watchThread(threadId, onChange, onError) : () => {},
    [threadId],
  );

  return useSubscription(threadId ? subscribe : null, [threadId], null);
}

export function useMessages(threadId: string | undefined): Subscription<Message[]> {
  const subscribe = useCallback(
    (onChange: (messages: Message[]) => void, onError: (error: Error) => void) =>
      threadId ? watchMessages(threadId, onChange, onError) : () => {},
    [threadId],
  );

  return useSubscription(threadId ? subscribe : null, [threadId], NO_MESSAGES);
}
