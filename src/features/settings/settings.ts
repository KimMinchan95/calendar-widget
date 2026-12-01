import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { invoke } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { z } from 'zod'

import { dataStore } from '@/lib/data-store'

const SETTINGS_PATH = 'settings.json'
const SETTINGS_KEY = ['settings'] as const

export const settingsSchema = z.object({
  theme: z.enum(['dark', 'light']).catch('dark'),
  opacity: z.number().min(0.3).max(1).catch(0.92),
  pinned: z.boolean().catch(true),
  desktopEmbed: z.boolean().catch(false),
})

export type Settings = z.infer<typeof settingsSchema>

export const DEFAULT_SETTINGS: Settings = settingsSchema.parse({})

export const isWindows = navigator.userAgent.includes('Windows')

export const useSettings = () => {
  const { data } = useQuery({
    queryKey: SETTINGS_KEY,
    queryFn: async () => settingsSchema.parse((await dataStore.read<unknown>(SETTINGS_PATH)) ?? {}),
  })
  return data ?? DEFAULT_SETTINGS
}

export const useUpdateSettings = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (patch: Partial<Settings>) => {
      const current = settingsSchema.parse((await dataStore.read<unknown>(SETTINGS_PATH)) ?? {})
      const next = settingsSchema.parse({ ...current, ...patch })
      await dataStore.write(SETTINGS_PATH, next)
      return next
    },
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: SETTINGS_KEY })
      const previous = queryClient.getQueryData<Settings>(SETTINGS_KEY)
      queryClient.setQueryData<Settings>(SETTINGS_KEY, (old) => ({ ...(old ?? DEFAULT_SETTINGS), ...patch }))
      return { previous }
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(SETTINGS_KEY, context.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: SETTINGS_KEY }),
  })
}

export const useApplySettings = (settings: Settings) => {
  useEffect(() => {
    document.documentElement.classList.toggle('dark', settings.theme === 'dark')
    document.documentElement.style.setProperty('--widget-opacity', String(settings.opacity))
  }, [settings.theme, settings.opacity])

  useEffect(() => {
    getCurrentWindow().setAlwaysOnBottom(settings.pinned).catch(() => undefined)
  }, [settings.pinned])

  useEffect(() => {
    if (!isWindows) return
    invoke('set_desktop_embedded', { enabled: settings.pinned && settings.desktopEmbed }).catch(() => undefined)
  }, [settings.pinned, settings.desktopEmbed])
}
