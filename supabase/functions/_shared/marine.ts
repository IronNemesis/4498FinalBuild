export type MarineContext = {
  provider: 'Open-Meteo'
  url: string
  status: 'ok' | 'unavailable'
  queriedAt: string
  forecastTime?: string
  waveHeightM?: number
  wavePeriodS?: number
  note: string
}
export type Conditions = {
  provider: 'Open-Meteo'
  schemaVersion: 2
  status: 'ok' | 'partial' | 'unavailable'
  queriedAt: string
  reviewExpiresAt: string
  location: { name: string; latitude: number; longitude: number } | null
  start: number
  end: number
  samples: number
  waveHeightM?: [number, number]
  wavePeriodS?: [number, number]
  waveDirectionDeg?: [number, number]
  airTemperatureC?: [number, number]
  windKmh?: [number, number]
  gustKmh?: [number, number]
  windDirectionDeg?: [number, number]
  precipitationProbabilityPct?: [number, number]
  sources: { kind: 'marine' | 'weather'; url: string; status: 'ok' | 'unavailable'; note: string }[]
  limitations: string[]
}
const beaches = [
  { name: 'Pismo Beach', latitude: 35.14, longitude: -120.65 },
  { name: 'Avila Beach', latitude: 35.18, longitude: -120.73 },
  { name: 'Grover Beach', latitude: 35.12, longitude: -120.63 },
  { name: 'Oceano', latitude: 35.1, longitude: -120.63 },
  { name: 'Port San Luis', latitude: 35.17, longitude: -120.76 },
]
export function beachFor(location: string) {
  return beaches.find((b) => location.toLowerCase().startsWith(b.name.toLowerCase())) || null
}
/** Regional planning evidence. No eligibility, safety classification, or cancellation is inferred. */
export async function lookupConditions(
  lesson: { location: string; start: number; end: number },
  fetcher: typeof fetch = fetch,
  now = Date.now(),
): Promise<Conditions> {
  const location = beachFor(lesson.location)
  const result: Conditions = {
    provider: 'Open-Meteo',
    schemaVersion: 2,
    status: 'unavailable',
    queriedAt: new Date(now).toISOString(),
    reviewExpiresAt: new Date(now + 3 * 3600000).toISOString(),
    location,
    start: lesson.start,
    end: lesson.end,
    samples: 0,
    sources: [],
    limitations: [
      'reviewExpiresAt is the freshness deadline for approving this proposal, not the end of the forecast horizon. The start/end fields describe the future lesson window.',
      'Regional model forecasts are not measurements of breaking surf at the teaching spot.',
      'No tide, rip-current, beach-hazard, water-quality or water-temperature assessment is included. The manager confirms local conditions and any change to the lesson.',
    ],
  }
  if (!location) {
    result.limitations.unshift('Meeting location is not mapped. No substitute beach was used.')
    return result
  }
  const query = `latitude=${location.latitude}&longitude=${location.longitude}&timeformat=unixtime&forecast_days=7`
  const sources = [
    {
      kind: 'marine' as const,
      url: `https://marine-api.open-meteo.com/v1/marine?${query}&hourly=wave_height,wave_period,wave_direction`,
    },
    {
      kind: 'weather' as const,
      url: `https://api.open-meteo.com/v1/forecast?${query}&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,precipitation_probability&wind_speed_unit=kmh&temperature_unit=celsius`,
    },
  ]
  const results = await Promise.all(
    sources.map(async (source) => {
      try {
        const response = await fetcher(source.url, { signal: AbortSignal.timeout(8000) })
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        const data = await response.json()
        const hourly = data.hourly as Record<string, unknown[]>
        if (!hourly || !Array.isArray(hourly.time))
          throw new Error('Forecast is missing hourly data')
        const floor = Math.floor(lesson.start / 3600000) * 3600000
        const expected = Math.ceil((lesson.end - floor) / 3600000)
        const indices = hourly.time
          .map((t, i) => ({ t: Number(t) * 1000, i }))
          .filter((x) => x.t >= floor && x.t < lesson.end)
        if (
          !expected ||
          indices.length !== expected ||
          indices.some((v, i) => v.t !== floor + i * 3600000)
        )
          throw new Error('Lesson window is outside the returned forecast or has missing hours')
        const range = (key: string): [number, number] => {
          const values = indices.map((x) => hourly[key]?.[x.i])
          if (values.some((v) => typeof v !== 'number' || !Number.isFinite(v)))
            throw new Error('Required forecast values are missing')
          return [Math.min(...(values as number[])), Math.max(...(values as number[]))]
        }
        const fields =
          source.kind === 'marine'
            ? {
                waveHeightM: range('wave_height'),
                wavePeriodS: range('wave_period'),
                waveDirectionDeg: range('wave_direction'),
              }
            : {
                airTemperatureC: range('temperature_2m'),
                windKmh: range('wind_speed_10m'),
                gustKmh: range('wind_gusts_10m'),
                windDirectionDeg: range('wind_direction_10m'),
                precipitationProbabilityPct: range('precipitation_probability'),
              }
        return {
          source: {
            ...source,
            status: 'ok' as const,
            note: `${expected} hourly sample(s) cover the lesson window.`,
          },
          fields,
          samples: expected,
        }
      } catch (error) {
        return {
          source: {
            ...source,
            status: 'unavailable' as const,
            note: error instanceof Error ? error.message : 'Lookup failed',
          },
          fields: {},
          samples: 0,
        }
      }
    }),
  )
  for (const r of results) {
    result.sources.push(r.source)
    Object.assign(result, r.fields)
    result.samples = Math.max(result.samples, r.samples)
  }
  const count = result.sources.filter((s) => s.status === 'ok').length
  result.status = count === 2 ? 'ok' : count === 1 ? 'partial' : 'unavailable'
  if (count < 2)
    result.limitations.unshift(
      'Some forecast data is unavailable. Missing conditions must not be assumed.',
    )
  return result
}
/** Compatibility evidence for earlier evaluation artifacts. */
export function marineEvidence(c: Conditions): MarineContext {
  const source = c.sources.find((s) => s.kind === 'marine')
  return {
    provider: 'Open-Meteo',
    url: source?.url || '',
    status: source?.status || 'unavailable',
    queriedAt: c.queriedAt,
    forecastTime: new Date(c.start).toISOString(),
    waveHeightM: c.waveHeightM?.[1],
    wavePeriodS: c.wavePeriodS?.[1],
    note: c.limitations.join(' '),
  }
}
