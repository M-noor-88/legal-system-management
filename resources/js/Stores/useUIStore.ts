import { create } from 'zustand'

interface UIState {
    sidebarOpen: boolean
    activeModal: string | null
    toggleSidebar: () => void
    setSidebarOpen: (open: boolean) => void
    openModal: (name: string) => void
    closeModal: () => void
}

export const useUIStore = create<UIState>((set) => ({
    sidebarOpen: true,
    activeModal: null,

    toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
    setSidebarOpen: (open) => set({ sidebarOpen: open }),
    openModal: (name) => set({ activeModal: name }),
    closeModal: () => set({ activeModal: null }),
}))
