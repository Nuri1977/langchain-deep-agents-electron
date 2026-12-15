import { tool } from 'langchain'
import { z } from 'zod'

// A real tool: look up a city, then read its current weather from Open-Meteo (no API key needed).
export const getWeather = tool(
  async ({ city }) => {
    const geo = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`
    ).then((r) => r.json())
    const place = geo.results?.[0]
    if (!place) return `I could not find a city called ${city}.`

    const { current } = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,wind_speed_10m`
    ).then((r) => r.json())

    return `${place.name}, ${place.country}: ${current.temperature_2m}°C, wind ${current.wind_speed_10m} km/h.`
  },
  {
    name: 'get_weather',
    description: 'Get the current temperature and wind for a city.',
    schema: z.object({
      city: z.string().describe('City name, for example "Tokyo"')
    })
  }
)
