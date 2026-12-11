import test from 'node:test'
import assert from 'node:assert/strict'
import { lookupConditions } from '../supabase/functions/_shared/marine.ts'
import { combine } from '../supabase/functions/_shared/domain/time.ts'
const start = combine('2026-12-14', '09:30')
test('conditions cover the whole lesson at its own beach, with explicit units and sources', async () => {
  const urls: string[] = []
  const fakeFetch = async (input: string | URL | Request) => {
    const url = String(input)
    urls.push(url)
    const time = [start - 1800000, start + 1800000, start + 5400000].map((t) => t / 1000)
    return Response.json({
      hourly: url.includes('marine-api')
        ? {
            time,
            wave_height: [1, 1.5, 2],
            wave_period: [8, 9, 10],
            wave_direction: [270, 275, 280],
          }
        : {
            time,
            temperature_2m: [14, 15, 16],
            wind_speed_10m: [10, 12, 14],
            wind_gusts_10m: [15, 18, 20],
            wind_direction_10m: [180, 190, 200],
            precipitation_probability: [0, 10, 20],
          },
    })
  }
  const result = await lookupConditions(
    { location: 'Avila Beach – Front St', start, end: start + 7200000 },
    fakeFetch as typeof fetch,
    start - 86400000,
  )
  assert.equal(result.status, 'ok')
  assert.equal(result.location?.name, 'Avila Beach')
  assert.deepEqual(result.waveHeightM, [1, 2])
  assert.deepEqual(result.airTemperatureC, [14, 16])
  assert.equal(result.samples, 3)
  assert.equal(result.sources.length, 2)
  assert.ok(urls.every((url) => url.includes('latitude=35.18')))
})
test('a failed marine lookup never supplies invented wave values while weather remains usable', async () => {
  const fakeFetch = async (input: string | URL | Request) => {
    if (String(input).includes('marine-api')) return new Response('', { status: 503 })
    return Response.json({
      hourly: {
        time: [(start - 1800000) / 1000],
        temperature_2m: [14],
        wind_speed_10m: [10],
        wind_gusts_10m: [15],
        wind_direction_10m: [180],
        precipitation_probability: [0],
      },
    })
  }
  const result = await lookupConditions(
    { location: 'Pismo Beach – Pier (south side)', start, end: start + 1200000 },
    fakeFetch as typeof fetch,
    start - 86400000,
  )
  assert.equal(result.status, 'partial')
  assert.equal(result.waveHeightM, undefined)
  assert.deepEqual(result.airTemperatureC, [14, 14])
})
test('unknown beaches are held as unmapped rather than silently using Pismo', async () => {
  const result = await lookupConditions(
    { location: 'Unknown meeting spot', start, end: start + 7200000 },
    (async () => {
      throw new Error('Must not call a substitute beach')
    }) as typeof fetch,
    start - 86400000,
  )
  assert.equal(result.status, 'unavailable')
  assert.equal(result.sources.length, 0)
})
test('a forecast covering only part of a lesson is not presented as complete', async () => {
  const result = await lookupConditions(
    { location: 'Avila Beach', start, end: start + 7200000 },
    (async () =>
      Response.json({
        hourly: { time: [start / 1000], wave_height: [1], wave_period: [8], wave_direction: [270] },
      })) as typeof fetch,
    start - 86400000,
  )
  assert.equal(result.status, 'unavailable')
  assert.equal(result.waveHeightM, undefined)
})
