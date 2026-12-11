---
name: weather-brief
description: Write a short weather brief for one or more cities, as a table with a one-line verdict. Use when the user asks about the weather in several places, or wants to compare cities.
---

# weather-brief

## Steps

1. Call `get_weather` once for each city the user named. With more than two cities, use `eval`
   and `tools.getWeather` to fetch them in parallel.
2. Answer with a markdown table: City · Temperature (°C) · Wind (km/h).
3. Sort the rows from warmest to coldest.
4. End with one line that starts with **Verdict:** and names the warmest city.

## Rules

- Never guess a temperature. If a city can't be found, put "not found" in its row.
- Keep the whole answer under 80 words, table included.
