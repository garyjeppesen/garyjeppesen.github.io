import { OsProvider } from './os/OsContext'
import { PrefsProvider } from './os/PrefsContext'
import { Desktop } from './os/Desktop'
import './os/prefs'
import './os/os.css'
import { ContactPage } from './contact/ContactPage'

export default function App() {
  if (/^\/contact\/?$/.test(window.location.pathname)) return <ContactPage />
  return (
    <PrefsProvider>
      <OsProvider>
        <Desktop />
      </OsProvider>
    </PrefsProvider>
  )
}
