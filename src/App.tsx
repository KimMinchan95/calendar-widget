import { CalendarWidget } from '@/features/calendar/calendar-widget'
import { useApplySettings, useSettings } from '@/features/settings/settings'

const App = () => {
  useApplySettings(useSettings())
  return <CalendarWidget />
}

export default App
