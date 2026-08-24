const PARRISH = {
  id: 'parrish' as const,
  label: 'Parrish',
  subtitle: 'West Central Florida · Manatee County',
  lat: 27.5875,
  lon: -82.4251,
}

const CACHE_MS = 10 * 60 * 1000
const PREF_KEY = 'jeppos-weather-source'

export type WeatherSource = 'parrish' | 'local'

export type WeatherSnapshot = {
  source: WeatherSource
  placeLabel: string
  placeSubtitle: string
  temp: number
  feelsLike: number
  humidity: number
  wind: number
  description: string
  icon: string
  high?: number
  low?: number
  fetchedAt: number
}

export type ForecastDay = {
  date: string
  label: string
  high: number
  low: number
  icon: string
  description: string
}

type CacheShape = { at: number; data: WeatherSnapshot; forecast: ForecastDay[] }

function cacheKey(source: WeatherSource, lat: number, lon: number) {
  return `jeppos-wx-${source}-${lat.toFixed(2)}-${lon.toFixed(2)}`
}

function fromCache(key: string): { data: WeatherSnapshot; forecast: ForecastDay[] } | null {
  try {
    const raw = sessionStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CacheShape
    if (Date.now() - parsed.at > CACHE_MS) return null
    return { data: parsed.data, forecast: parsed.forecast }
  } catch {
    return null
  }
}

function toCache(
  key: string,
  data: WeatherSnapshot,
  forecast: ForecastDay[],
) {
  try {
    sessionStorage.setItem(
      key,
      JSON.stringify({ at: Date.now(), data, forecast } satisfies CacheShape),
    )
  } catch {
    /* ignore */
  }
}

export function weatherIconUrl(code: string) {
  return `https://openweathermap.org/img/wn/${code}@2x.png`
}

export function getWeatherSourcePref(): WeatherSource {
  try {
    const v = localStorage.getItem(PREF_KEY)
    return v === 'local' ? 'local' : 'parrish'
  } catch {
    return 'parrish'
  }
}

export function setWeatherSourcePref(source: WeatherSource) {
  try {
    localStorage.setItem(PREF_KEY, source)
  } catch {
    /* ignore */
  }
}

function requireKey() {
  const key = import.meta.env.VITE_OPENWEATHER_API_KEY as string | undefined
  if (!key) throw new Error('Missing VITE_OPENWEATHER_API_KEY')
  return key
}

async function owGet<T>(pathAndQuery: string): Promise<T> {
  const key = requireKey()
  const url = `https://api.openweathermap.org${pathAndQuery}&appid=${encodeURIComponent(key)}`
  const res = await fetch(url)
  if (!res.ok) {
    let detail = `OpenWeather ${res.status}`
    try {
      const err = (await res.json()) as { message?: string }
      if (err.message) detail = err.message
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }
  return (await res.json()) as T
}

function readCoords(): Promise<{ lat: number; lon: number }> {
  return new Promise((resolve, reject) => {
    if (!window.isSecureContext) {
      reject(
        new Error(
          'Location needs a secure context (localhost or https). Use Parrish for now.',
        ),
      )
      return
    }
    if (!navigator.geolocation) {
      reject(new Error('Geolocation not available in this browser'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('User denied Geolocation'))
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Location timeout'))
        } else {
          reject(new Error(err.message || 'Location unavailable'))
        }
      },
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 10 * 60 * 1000 },
    )
  })
}

async function reverseLabel(lat: number, lon: number): Promise<{ label: string; subtitle: string }> {
  try {
    const rows = await owGet<
      { name: string; state?: string; country: string }[]
    >(`/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1`)
    const hit = rows[0]
    if (!hit) {
      return { label: 'Your location', subtitle: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°` }
    }
    const label = hit.name
    const subtitle = [hit.state, hit.country].filter(Boolean).join(' · ')
    return { label, subtitle }
  } catch {
    return { label: 'Your location', subtitle: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°` }
  }
}

type CurrentJson = {
  main: {
    temp: number
    feels_like: number
    humidity: number
    temp_min: number
    temp_max: number
  }
  wind: { speed: number }
  weather: { description: string; icon: string }[]
  name?: string
}

type ForecastJson = {
  list: {
    dt: number
    main: { temp_min: number; temp_max: number }
    weather: { description: string; icon: string }[]
  }[]
}

function buildForecast(list: ForecastJson['list']): ForecastDay[] {
  const byDay = new Map<
    string,
    { highs: number[]; lows: number[]; icon: string; description: string; dt: number }
  >()

  for (const row of list) {
    const d = new Date(row.dt * 1000)
    const key = d.toISOString().slice(0, 10)
    const bucket = byDay.get(key) ?? {
      highs: [],
      lows: [],
      icon: row.weather[0]?.icon ?? '01d',
      description: row.weather[0]?.description ?? '',
      dt: row.dt,
    }
    bucket.highs.push(row.main.temp_max)
    bucket.lows.push(row.main.temp_min)
    // Prefer midday-ish icon when possible (around 12–15)
    const hour = d.getHours()
    if (hour >= 11 && hour <= 15) {
      bucket.icon = row.weather[0]?.icon ?? bucket.icon
      bucket.description = row.weather[0]?.description ?? bucket.description
    }
    byDay.set(key, bucket)
  }

  return [...byDay.entries()]
    .slice(0, 5)
    .map(([date, b]) => {
      const d = new Date(b.dt * 1000)
      const label = d.toLocaleDateString([], { weekday: 'short' })
      return {
        date,
        label,
        high: Math.round(Math.max(...b.highs)),
        low: Math.round(Math.min(...b.lows)),
        icon: b.icon,
        description: b.description,
      }
    })
}

export async function fetchWeatherBundle(source: WeatherSource): Promise<{
  data: WeatherSnapshot
  forecast: ForecastDay[]
}> {
  let lat = PARRISH.lat
  let lon = PARRISH.lon
  let placeLabel = PARRISH.label
  let placeSubtitle = PARRISH.subtitle

  if (source === 'local') {
    const coords = await readCoords()
    lat = coords.lat
    lon = coords.lon
    const place = await reverseLabel(lat, lon)
    placeLabel = place.label
    placeSubtitle = place.subtitle
  }

  const key = cacheKey(source, lat, lon)
  const cached = fromCache(key)
  if (cached) return cached

  const [current, forecastRaw] = await Promise.all([
    owGet<CurrentJson>(
      `/data/2.5/weather?lat=${lat}&lon=${lon}&units=imperial`,
    ),
    owGet<ForecastJson>(
      `/data/2.5/forecast?lat=${lat}&lon=${lon}&units=imperial`,
    ),
  ])

  const data: WeatherSnapshot = {
    source,
    placeLabel: source === 'parrish' ? PARRISH.label : placeLabel,
    placeSubtitle: source === 'parrish' ? PARRISH.subtitle : placeSubtitle,
    temp: Math.round(current.main.temp),
    feelsLike: Math.round(current.main.feels_like),
    humidity: current.main.humidity,
    wind: Math.round(current.wind.speed),
    description: current.weather[0]?.description ?? '—',
    icon: current.weather[0]?.icon ?? '01d',
    high: Math.round(current.main.temp_max),
    low: Math.round(current.main.temp_min),
    fetchedAt: Date.now(),
  }

  const forecast = buildForecast(forecastRaw.list)
  toCache(key, data, forecast)
  return { data, forecast }
}

/** @deprecated use fetchWeatherBundle('parrish') */
export async function fetchParrishWeather(): Promise<WeatherSnapshot> {
  const { data } = await fetchWeatherBundle('parrish')
  return data
}
