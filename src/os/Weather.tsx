import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  fetchWeatherBundle,
  getWeatherSourcePref,
  setWeatherSourcePref,
  weatherIconUrl,
  type ForecastDay,
  type WeatherSnapshot,
  type WeatherSource,
} from './weatherApi'

type Status = 'loading' | 'ready' | 'error' | 'nokey'

type WeatherApi = {
  source: WeatherSource
  status: Status
  data: WeatherSnapshot | null
  forecast: ForecastDay[]
  error: string | null
  load: (next: WeatherSource) => Promise<void>
}

const WeatherContext = createContext<WeatherApi | null>(null)

function friendlyError(err: unknown, source: WeatherSource): string {
  const raw = err instanceof Error ? err.message : 'Weather unavailable'
  const lower = raw.toLowerCase()
  if (
    source === 'local' &&
    (lower.includes('denied') ||
      lower.includes('permission') ||
      lower.includes('user denied'))
  ) {
    return 'Location permission denied — allow location for this site, or stick with Parrish.'
  }
  if (source === 'local' && lower.includes('not available')) {
    return 'This browser can’t share location. Use Parrish instead.'
  }
  if (source === 'local' && (lower.includes('timeout') || lower.includes('unavailable'))) {
    return 'Couldn’t get your location in time. Try again, or use Parrish.'
  }
  return raw
}

export function WeatherProvider({ children }: { children: ReactNode }) {
  const [source, setSource] = useState<WeatherSource>(() => getWeatherSourcePref())
  const [status, setStatus] = useState<Status>('loading')
  const [data, setData] = useState<WeatherSnapshot | null>(null)
  const [forecast, setForecast] = useState<ForecastDay[]>([])
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (next: WeatherSource) => {
    if (!import.meta.env.VITE_OPENWEATHER_API_KEY) {
      setStatus('nokey')
      return
    }

    setSource(next)
    setStatus('loading')
    setError(null)

    try {
      const bundle = await fetchWeatherBundle(next)
      setData(bundle.data)
      setForecast(bundle.forecast)
      setWeatherSourcePref(next)
      setStatus('ready')
    } catch (e) {
      setError(friendlyError(e, next))
      setStatus('error')
      // Don't persist a failed "local" preference
      if (next === 'local') {
        setWeatherSourcePref('parrish')
      }
    }
  }, [])

  useEffect(() => {
    const initial = getWeatherSourcePref()
    // Prefer Parrish on first paint; only auto-local if user chose it before
    void load(initial === 'local' ? 'local' : 'parrish')
    const id = window.setInterval(() => {
      const pref = getWeatherSourcePref()
      void load(pref)
    }, 10 * 60 * 1000)
    return () => clearInterval(id)
  }, [load])

  const api = useMemo(
    () => ({ source, status, data, forecast, error, load }),
    [source, status, data, forecast, error, load],
  )

  return (
    <WeatherContext.Provider value={api}>{children}</WeatherContext.Provider>
  )
}

function useWeather() {
  const ctx = useContext(WeatherContext)
  if (!ctx) throw new Error('useWeather outside WeatherProvider')
  return ctx
}

function moodFromIcon(icon: string): string {
  const code = icon.slice(0, 2)
  if (code === '01') return 'clear'
  if (code === '02') return 'partly'
  if (code === '03' || code === '04') return 'cloud'
  if (code === '09' || code === '10') return 'rain'
  if (code === '11') return 'storm'
  if (code === '13') return 'snow'
  if (code === '50') return 'mist'
  return 'cloud'
}

function formatClockDate(d = new Date()) {
  return {
    day: d.toLocaleDateString([], { weekday: 'long' }),
    date: d.toLocaleDateString([], { month: 'short', day: 'numeric' }),
  }
}

function MetricIcon({ kind }: { kind: 'feels' | 'humidity' | 'wind' | 'range' }) {
  const common = {
    width: 14,
    height: 14,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
  }
  if (kind === 'feels') {
    return (
      <svg {...common}>
        <path d="M12 3v11.5" />
        <circle cx="12" cy="18" r="3" />
        <path d="M9 8h3" />
      </svg>
    )
  }
  if (kind === 'humidity') {
    return (
      <svg {...common}>
        <path d="M12 3c0 0-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z" />
      </svg>
    )
  }
  if (kind === 'wind') {
    return (
      <svg {...common}>
        <path d="M3 10h11a2.5 2.5 0 1 0-2.5-2.5" />
        <path d="M3 14h14a2.5 2.5 0 1 1-2.5 2.5" />
      </svg>
    )
  }
  return (
    <svg {...common}>
      <path d="M8 17l4-12 4 12" />
      <path d="M9.5 13h5" />
    </svg>
  )
}

export function WeatherCard() {
  const { source, status, data, forecast, error, load } = useWeather()
  const { day, date } = formatClockDate()
  const mood = data ? moodFromIcon(data.icon) : 'cloud'
  const place =
    status === 'loading' && source === 'local'
      ? 'Locating…'
      : (data?.placeLabel ?? (source === 'parrish' ? 'Parrish' : 'Near me'))

  return (
    <div className={`sys-card weather-card mood-${mood}`}>
      <div className="sys-card-head">
        <span>Weather</span>
        <strong className="live">{place}</strong>
      </div>

      <div className="weather-switch" role="group" aria-label="Weather location">
        <button
          type="button"
          className={source === 'parrish' ? 'is-on' : ''}
          onClick={() => void load('parrish')}
          disabled={status === 'loading'}
        >
          Parrish
        </button>
        <button
          type="button"
          className={source === 'local' ? 'is-on' : ''}
          onClick={() => void load('local')}
          disabled={status === 'loading'}
        >
          Near me
        </button>
      </div>

      {status === 'loading' && (
        <p className="weather-muted">
          {source === 'local'
            ? 'Getting your location… (browser may ask permission)'
            : 'Pulling Parrish…'}
        </p>
      )}

      {status === 'nokey' && (
        <p className="weather-muted">
          Add <code>VITE_OPENWEATHER_API_KEY</code> to enable.
        </p>
      )}

      {status === 'error' && (
        <div className="weather-muted">
          <p>{error}</p>
          <p className="weather-hint">
            {source === 'local'
              ? 'Click Parrish to go back to the default.'
              : 'If this persists, check the OpenWeather API key.'}
          </p>
          {source === 'local' && (
            <button
              type="button"
              className="weather-expand"
              onClick={() => void load('parrish')}
            >
              Back to Parrish
            </button>
          )}
        </div>
      )}

      {status === 'ready' && data && (
        <div className="weather-body">
          <div className="weather-hero">
            <div className="weather-when">
              <span className="weather-day">{day}</span>
              <span className="weather-date">{date}</span>
            </div>
            <p className="weather-locale">{data.placeSubtitle}</p>

            <div className="weather-main">
              <div className="weather-temp-block">
                <div className="weather-temp">
                  {data.temp}
                  <span className="weather-deg">°</span>
                </div>
                <div className="weather-desc">{data.description}</div>
              </div>
              <img
                className="weather-hero-icon"
                src={weatherIconUrl(data.icon)}
                alt=""
                width={84}
                height={84}
                decoding="async"
              />
            </div>
          </div>

          <ul className="weather-metrics">
            <li>
              <MetricIcon kind="feels" />
              <div>
                <em>Feels</em>
                <span>{data.feelsLike}°</span>
              </div>
            </li>
            <li>
              <MetricIcon kind="humidity" />
              <div>
                <em>Humidity</em>
                <span>{data.humidity}%</span>
              </div>
            </li>
            <li>
              <MetricIcon kind="wind" />
              <div>
                <em>Wind</em>
                <span>{data.wind} mph</span>
              </div>
            </li>
            <li>
              <MetricIcon kind="range" />
              <div>
                <em>Hi / Lo</em>
                <span>
                  {(forecast[0]?.high ?? data.high) ?? '—'}° /{' '}
                  {(forecast[0]?.low ?? data.low) ?? '—'}°
                </span>
              </div>
            </li>
          </ul>

          {forecast.length > 0 && (
            <div className="weather-forecast-pane">
              <p className="weather-forecast-label">5-day</p>
              <ul className="weather-forecast">
                {forecast.map((d) => (
                  <li key={d.date} title={d.description}>
                    <span className="wf-day">{d.label}</span>
                    <img
                      src={weatherIconUrl(d.icon)}
                      alt=""
                      width={48}
                      height={48}
                      decoding="async"
                    />
                    <span className="wf-temps">
                      <b>{d.high}°</b>
                      <em>{d.low}°</em>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export function WeatherMenubarChip() {
  const { status, data } = useWeather()
  if (status !== 'ready' || !data) return null
  return (
    <span
      className="status-chip weather-chip"
      title={`${data.placeLabel} · ${data.placeSubtitle}`}
    >
      <i className="wx" />
      {data.temp}° {data.placeLabel}
    </span>
  )
}
