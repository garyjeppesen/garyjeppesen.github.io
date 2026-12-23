import { usePrefs } from './PrefsContext'
import type { DeskTheme } from './prefs'
import { EFFECT_LABELS, SEASONS, seasonFor, type SeasonalPref } from './seasons'

export function SettingsSurface() {
  const { prefs, setPref } = usePrefs()

  const now = seasonFor()
  const nowText = now ? `Now: ${EFFECT_LABELS[now.effect].toLowerCase()} for ${now.label}.` : 'Nothing is scheduled right now.'
  const upcoming = SEASONS.map((s) => s.label).join(', ')

  function setTheme(theme: DeskTheme) {
    setPref('theme', theme)
  }

  return (
    <div className="surface settings">
      <p className="surface-kicker">JeppOS</p>
      <h2>Settings</h2>
      <p className="surface-lead">
        Desktop look and effects. Seasonal effects follow the calendar; the
        heavier effects stay off unless you turn them on.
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
            <strong>Seasonal effects</strong>
            <span>
              Changes with the calendar: {upcoming}. {nowText} Pick one to preview it, or turn
              them off.
            </span>
          </div>
          <select
            className="settings-select"
            aria-label="Seasonal effects"
            value={prefs.seasonal}
            onChange={(e) => setPref('seasonal', e.target.value as SeasonalPref)}
          >
            <option value="auto">Auto (by date)</option>
            <option value="off">Off</option>
            {Object.entries(EFFECT_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </li>
        <li>
          <div className="settings-copy">
            <strong>Neural field</strong>
            <span>Animated particle backdrop, shown when no seasonal effect is on.</span>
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
