import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { listen } from '@tauri-apps/api/event'

const DEBOUNCE_MS = 150

export const useDataSync = () => {
  const queryClient = useQueryClient()

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const unlisten = listen('data-changed', () => {
      clearTimeout(timer)
      timer = setTimeout(() => queryClient.invalidateQueries(), DEBOUNCE_MS)
    })

    return () => {
      clearTimeout(timer)
      unlisten.then((dispose) => dispose())
    }
  }, [queryClient])
}
