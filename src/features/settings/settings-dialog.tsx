import { useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { open as openFolderPicker } from '@tauri-apps/plugin-dialog'
import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart'
import { FolderOpen } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { dataStore } from '@/lib/data-store'
import { cn } from '@/lib/utils'

import { useSettings, useUpdateSettings } from './settings'

interface SettingsDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex items-center justify-between gap-3 py-2">
    <span className="text-sm">{label}</span>
    {children}
  </div>
)

const SettingsBody = () => {
  const settings = useSettings()
  const { mutate: updateSettings } = useUpdateSettings()
  const queryClient = useQueryClient()
  const [dataDir, setDataDir] = useState('')
  const [autostart, setAutostart] = useState(false)

  useEffect(() => {
    dataStore.getDir().then(setDataDir).catch(() => undefined)
    isEnabled().then(setAutostart).catch(() => undefined)
  }, [])

  const changeFolder = async () => {
    const selected = await openFolderPicker({ directory: true, defaultPath: dataDir || undefined })
    if (typeof selected !== 'string') return
    setDataDir(await dataStore.setDir(selected))
    await queryClient.invalidateQueries()
  }

  const toggleAutostart = async (next: boolean) => {
    await (next ? enable() : disable())
    setAutostart(await isEnabled())
  }

  return (
    <div className="divide-y">
      <Row label="테마">
        <div className="flex rounded-lg border p-0.5">
          {(['dark', 'light'] as const).map((theme) => (
            <button
              key={theme}
              type="button"
              onClick={() => updateSettings({ theme })}
              className={cn(
                'rounded-md px-3 py-1 text-xs transition-colors duration-150',
                settings.theme === theme ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
              )}
            >
              {theme === 'dark' ? '다크' : '라이트'}
            </button>
          ))}
        </div>
      </Row>
      <Row label="투명도">
        <input
          type="range"
          min={0.3}
          max={1}
          step={0.05}
          value={settings.opacity}
          aria-label="투명도"
          onChange={(event) => updateSettings({ opacity: Number(event.target.value) })}
          className="w-32 accent-primary"
        />
      </Row>
      <Row label="바탕화면에 고정">
        <Switch checked={settings.pinned} onChange={(pinned) => updateSettings({ pinned })} label="바탕화면에 고정" />
      </Row>
      <Row label="시작 시 자동 실행">
        <Switch checked={autostart} onChange={toggleAutostart} label="시작 시 자동 실행" />
      </Row>
      <div className="py-2">
        <p className="pb-1 text-sm">일정 저장 폴더</p>
        <p className="pb-2 text-xs break-all text-muted-foreground select-text">{dataDir}</p>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={changeFolder}>
            폴더 변경
          </Button>
          <Button size="sm" variant="outline" onClick={() => dataStore.reveal()}>
            <FolderOpen className="size-3.5" />
            열기
          </Button>
        </div>
      </div>
    </div>
  )
}

export const SettingsDialog = ({ open, onOpenChange }: SettingsDialogProps) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogTitle className="mb-2">설정</DialogTitle>
      <DialogDescription className="sr-only">위젯 설정</DialogDescription>
      <SettingsBody />
    </DialogContent>
  </Dialog>
)
