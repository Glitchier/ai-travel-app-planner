"""Open-Meteo daily forecast (free, no key). Only covers the next 16 days."""

from datetime import date, timedelta

import httpx

FORECAST_DAYS = 16
URL = "https://api.open-meteo.com/v1/forecast"


async def forecast(lat: float, lng: float, start: date, end: date) -> dict:
    today = date.today()
    last = today + timedelta(days=FORECAST_DAYS - 1)
    if start > last or end < today:
        return {"available": False, "reason": "out_of_range"}
    params = {
        "latitude": lat,
        "longitude": lng,
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code",
        "timezone": "auto",
        "start_date": max(start, today).isoformat(),
        "end_date": min(end, last).isoformat(),
    }
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            r = await client.get(URL, params=params)
            r.raise_for_status()
            d = r.json()["daily"]
    except (httpx.HTTPError, KeyError, ValueError):
        return {"available": False, "reason": "unavailable"}
    days = [
        {"date": t, "t_max": hi, "t_min": lo, "precip_mm": p or 0, "code": c or 0}
        for t, hi, lo, p, c in zip(
            d["time"],
            d["temperature_2m_max"],
            d["temperature_2m_min"],
            d["precipitation_sum"],
            d["weather_code"],
            strict=True,
        )
        if hi is not None and lo is not None
    ]
    return {"available": True, "days": days}
