import { useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { open as openFolderPicker, save as saveFilePicker } from '@tauri-apps/plugin-dialog'
import { disable, enable, isEnabled } from '@tauri-apps/plugin-autostart'
import { openUrl } from '@tauri-apps/plugin-opener'
import { ExternalLink, FolderOpen } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { buildBackupJson, buildIcs, importEvents, parseBackupJson, parseIcs } from '@/features/calendar/backup'
import { readAllEvents } from '@/features/calendar/event-storage'
import { fill, useTexts } from '@/i18n'
import { dataStore } from '@/lib/data-store'
import { cn } from '@/lib/utils'

import { useSettings, useUpdateSettings } from './settings'

const GITHUB_URL = 'https://github.com/KimMinchan95/calendar-widget'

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

const Segmented = <T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly (readonly [T, string])[]
  value: T
  onChange: (value: T) => void
}) => (
  <div className="flex rounded-lg border p-0.5">
    {options.map(([option, label]) => (
      <button
        key={option}
        type="button"
        onClick={() => onChange(option)}
        className={cn(
          'rounded-md px-3 py-1 text-xs transition-colors duration-150',
          value === option ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
        )}
      >
        {label}
      </button>
    ))}
  </div>
)

const SettingsBody = () => {
  const settings = useSettings()
  const texts = useTexts()
  const { mutate: updateSettings } = useUpdateSettings()
  const queryClient = useQueryClient()
  const [dataDir, setDataDir] = useState('')
  const [autostart, setAutostart] = useState(false)
  const [backupStatus, setBackupStatus] = useState('')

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

  const exportBackup = async (kind: 'json' | 'ics') => {
    try {
      const events = await readAllEvents()
      const path = await saveFilePicker({
        defaultPath: kind === 'json' ? 'calendar-widget-backup.json' : 'calendar-widget.ics',
        filters: [{ name: kind === 'json' ? 'JSON' : 'iCalendar', extensions: [kind] }],
      })
      if (typeof path !== 'string') return
      await dataStore.exportFile(path, kind === 'json' ? buildBackupJson(events) : buildIcs(events))
      setBackupStatus(texts.exported)
    } catch {
      setBackupStatus(texts.exportFailed)
    }
  }

  const importBackup = async () => {
    try {
      const selected = await openFolderPicker({
        filters: [{ name: texts.backupFile, extensions: ['json', 'ics'] }],
      })
      if (typeof selected !== 'string') return
      const raw = await dataStore.importFile(selected)
      const events = selected.toLowerCase().endsWith('.ics') ? parseIcs(raw) : parseBackupJson(raw)
      const { imported, failed } = await importEvents(events)
      await queryClient.invalidateQueries()
      setBackupStatus(
        failed > 0
          ? fill(texts.importedWithFailed, { imported, failed })
          : fill(texts.imported, { imported }),
      )
    } catch {
      setBackupStatus(texts.importFailed)
    }
  }

  return (
    <div className="divide-y">
      <Row label={texts.language}>
        <Segmented
          options={[
            ['ko', '한국어'],
            ['en', 'English'],
          ]}
          value={settings.language}
          onChange={(language) => updateSettings({ language })}
        />
      </Row>
      <Row label={texts.theme}>
        <Segmented
          options={[
            ['dark', texts.dark],
            ['light', texts.light],
          ]}
          value={settings.theme}
          onChange={(theme) => updateSettings({ theme })}
        />
      </Row>
      <Row label={texts.textSize}>
        <Segmented
          options={[
            ['normal', texts.textSizeNormal],
            ['large', texts.textSizeLarge],
          ]}
          value={settings.textSize}
          onChange={(textSize) => updateSettings({ textSize })}
        />
      </Row>
      <Row label={texts.opacity}>
        <input
          type="range"
          min={0.3}
          max={1}
          step={0.05}
          value={settings.opacity}
          aria-label={texts.opacity}
          onChange={(event) => updateSettings({ opacity: Number(event.target.value) })}
          className="w-32 accent-primary"
        />
      </Row>
      <Row label={texts.keepOnDesktop}>
        <Switch
          checked={settings.pinned}
          onChange={(pinned) => updateSettings({ pinned })}
          label={texts.keepOnDesktop}
        />
      </Row>
      <Row label={texts.launchAtStartup}>
        <Switch checked={autostart} onChange={toggleAutostart} label={texts.launchAtStartup} />
      </Row>
      <div className="py-2">
        <p className="pb-1 text-sm">{texts.dataFolder}</p>
        <p className="pb-2 text-xs break-all text-muted-foreground select-text">{dataDir}</p>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={changeFolder}>
            {texts.changeFolder}
          </Button>
          <Button size="sm" variant="outline" onClick={() => dataStore.reveal()}>
            <FolderOpen className="size-3.5" />
            {texts.open}
          </Button>
        </div>
      </div>
      <div className="py-2">
        <p className="pb-1 text-sm">{texts.backup}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={() => exportBackup('json')}>
            {texts.exportJson}
          </Button>
          <Button size="sm" variant="outline" onClick={() => exportBackup('ics')}>
            {texts.exportIcs}
          </Button>
          <Button size="sm" variant="outline" onClick={importBackup}>
            {texts.import}
          </Button>
        </div>
        {backupStatus && <p className="pt-2 text-xs text-muted-foreground">{backupStatus}</p>}
      </div>
      <div className="py-2">
        <p className="pb-1 text-sm">{texts.githubRepository}</p>
        <button
          type="button"
          onClick={() => void openUrl(GITHUB_URL)}
          className="inline-flex max-w-full items-center gap-1 text-xs break-all text-primary underline-offset-2 transition-colors hover:underline"
        >
          <ExternalLink className="size-3 shrink-0" />
          {GITHUB_URL}
        </button>
      </div>
    </div>
  )
}

export const SettingsDialog = ({ open, onOpenChange }: SettingsDialogProps) => {
  const texts = useTexts()
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle className="mb-2">{texts.settings}</DialogTitle>
        <DialogDescription className="sr-only">{texts.settingsDescription}</DialogDescription>
        <SettingsBody />
      </DialogContent>
    </Dialog>
  )
}
