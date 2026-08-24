import { usePrefs } from './PrefsContext'
import type { DeskTheme } from './prefs'

export function SettingsSurface() {
  const { prefs, setPref } = usePrefs()

  function setTheme(theme: DeskTheme) {
    setPref('theme', theme)
  }

  return (
    <div className="surface settings">
      <p className="surface-kicker">JeppOS</p>
      <h2>Settings</h2>
      <p className="surface-lead">
        Desktop look and performance. Effects stay off by default so everyday
        machines stay smooth.
      </p>

      <ul className="settings-list">
        <li className="settings-row-theme">
          <div className="settings-copy">
            <strong>Theme</strong>
            <span>Desk is the default light desktop. Night darkens the wash.</span>
          </div>
          <div className="settings-segment" role="group" aria-label="Theme">
            <button
              type="button"
              className={prefs.theme === 'desk' ? 'is-on' : ''}
              aria-pressed={prefs.theme === 'desk'}
              onClick={() => setTheme('desk')}
            >
              Desk
            </button>
            <button
              type="button"
              className={prefs.theme === 'night' ? 'is-on' : ''}
              aria-pressed={prefs.theme === 'night'}
              onClick={() => setTheme('night')}
            >
              Night
            </button>
          </div>
        </li>
        <li>
          <div className="settings-copy">
            <strong>Neural field</strong>
            <span>Animated particle backdrop behind the desktop.</span>
          </div>
          <button
            type="button"
            className={`settings-toggle ${prefs.neuralField ? 'is-on' : ''}`}
            role="switch"
            aria-checked={prefs.neuralField}
            onClick={() => setPref('neuralField', !prefs.neuralField)}
          >
            <i />
            <em>{prefs.neuralField ? 'On' : 'Off'}</em>
          </button>
        </li>
        <li>
          <div className="settings-copy">
            <strong>Glass blur</strong>
            <span>Frosted blur on the menubar, dock, windows, and cards.</span>
          </div>
          <button
            type="button"
            className={`settings-toggle ${prefs.glassBlur ? 'is-on' : ''}`}
            role="switch"
            aria-checked={prefs.glassBlur}
            onClick={() => setPref('glassBlur', !prefs.glassBlur)}
          >
            <i />
            <em>{prefs.glassBlur ? 'On' : 'Off'}</em>
          </button>
        </li>
      </ul>

      <p className="settings-note">
        Choices are saved in this browser. Turn effects on if you want the fuller
        look and your machine can handle it.
      </p>
    </div>
  )
}
