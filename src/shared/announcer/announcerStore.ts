import { create } from 'zustand';

interface AnnouncerState {
  message: string;
  /** Bumped on every announcement so an identical message is announced again. */
  id: number;
  announce: (message: string) => void;
  reset: () => void;
}

/** UI state only: the text read out by the layout's live region. */
export const useAnnouncerStore = create<AnnouncerState>((set) => ({
  message: '',
  id: 0,
  announce: (message) => set((state) => ({ message, id: state.id + 1 })),
  reset: () => set({ message: '', id: 0 }),
}));
