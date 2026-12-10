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
/** Read-only external tool. Regional context never determines beach safety or instructor eligibility. */
export async function lookupMarineContext(start: number): Promise<MarineContext> {
  const url =
    'https://marine-api.open-meteo.com/v1/marine?latitude=35.14&longitude=-120.67&hourly=wave_height,wave_period&timeformat=unixtime&forecast_days=7'
  const base = { provider: 'Open-Meteo' as const, url, queriedAt: new Date().toISOString() }
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = await response.json()
    const times = data.hourly?.time as number[] | undefined
    if (!times?.length) throw new Error('No forecast returned')
    const index = times.findIndex((t) => Math.abs(t * 1000 - start) < 1800001)
    if (index < 0)
      return {
        ...base,
        status: 'unavailable',
        note: 'Lesson is outside the available forecast window. No conditions were inferred.',
      }
    const height = data.hourly.wave_height[index],
      period = data.hourly.wave_period[index]
    if (typeof height !== 'number' || typeof period !== 'number')
      throw new Error('Forecast fields missing')
    return {
      ...base,
      status: 'ok',
      forecastTime: new Date(times[index] * 1000).toISOString(),
      waveHeightM: height,
      wavePeriodS: period,
      note: 'Regional marine forecast near Pismo Beach. Context only; the manager assesses local conditions. Source: Open-Meteo, CC BY 4.0.',
    }
  } catch (e) {
    return {
      ...base,
      status: 'unavailable',
      note: `External lookup unavailable (${e instanceof Error ? e.message : 'network error'}). Continue using verified staffing facts; no weather assumptions.`,
    }
  }
}
