import { OsProvider } from './os/OsContext'
import { PrefsProvider } from './os/PrefsContext'
import { Desktop } from './os/Desktop'
import './os/prefs'
import './os/os.css'

export default function App() {
  return (
    <PrefsProvider>
      <OsProvider>
        <Desktop />
      </OsProvider>
    </PrefsProvider>
  )
}
