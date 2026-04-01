const express = require('express');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

app.get('/api/geocode', async (req, res) => {
  const { city } = req.query;
  if (!city) return res.status(400).json({ error: 'City name is required' });

  const API_KEY = process.env.OPENWEATHER_API_KEY || 'YOUR_API_KEY_HERE';

  try {
    // Step 1: Geocode city → lat/lon
    const geoResponse = await axios.get(
      'http://api.openweathermap.org/geo/1.0/direct',
      { params: { q: city, limit: 1, appid: API_KEY } }
    );

    if (!geoResponse.data || geoResponse.data.length === 0) {
      return res.status(404).json({ error: 'City not found. Please try a different name.' });
    }

    const { lat, lon, name, country, state } = geoResponse.data[0];

    // Step 2: Free 5-day / 3-hour forecast API (no subscription needed)
    const forecastResponse = await axios.get(
      'https://api.openweathermap.org/data/2.5/forecast',
      {
        params: { lat, lon, appid: API_KEY, units: 'metric' }
      }
    );

    const forecastList = forecastResponse.data.list;

    // Get tomorrow's date string
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0]; // "YYYY-MM-DD"

    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    // Filter forecast entries for tomorrow
    const tomorrowEntries = forecastList.filter(entry =>
      entry.dt_txt.startsWith(tomorrowStr)
    );
    const todayEntries = forecastList.filter(entry =>
      entry.dt_txt.startsWith(todayStr)
    );

    if (tomorrowEntries.length === 0) {
      return res.status(500).json({ error: 'Could not get tomorrow\'s forecast.' });
    }

    // Calculate tomorrow's stats from all entries
    const temps = tomorrowEntries.map(e => e.main.temp);
    const pops  = tomorrowEntries.map(e => e.pop || 0);
    const rains = tomorrowEntries.map(e => e.rain ? e.rain['3h'] || 0 : 0);
    const maxPop = Math.round(Math.max(...pops) * 100);
    const totalRain = rains.reduce((a, b) => a + b, 0);
    const midEntry = tomorrowEntries[Math.floor(tomorrowEntries.length / 2)];

    // Today's stats
    const todayTemps = todayEntries.length > 0 ? todayEntries.map(e => e.main.temp) : [forecastList[0].main.temp];
    const todayPops  = todayEntries.length > 0 ? todayEntries.map(e => e.pop || 0) : [0];
    const todayMid   = todayEntries.length > 0 ? todayEntries[0] : forecastList[0];

    res.json({
      location: { name, country, state: state || null, lat, lon },
      today: {
        temp: {
          min: Math.round(Math.min(...todayTemps)),
          max: Math.round(Math.max(...todayTemps))
        },
        weather: todayMid.weather[0],
        rain: 0,
        pop: Math.round(Math.max(...todayPops) * 100),
        humidity: todayMid.main.humidity,
        wind_speed: todayMid.wind.speed,
      },
      tomorrow: {
        summary: '',
        temp: {
          min: Math.round(Math.min(...temps)),
          max: Math.round(Math.max(...temps))
        },
        weather: midEntry.weather[0],
        rain: Math.round(totalRain * 10) / 10,
        pop: maxPop,
        humidity: midEntry.main.humidity,
        wind_speed: midEntry.wind.speed,
        uvi: null,
      },
      willRainTomorrow: maxPop >= 30 || totalRain > 0,
      currentTemp: Math.round(forecastList[0].main.temp),
      currentCondition: forecastList[0].weather[0],
    });

  } catch (error) {
    console.error('API Error:', error.response?.data || error.message);
    if (error.response?.status === 401)
      return res.status(401).json({ error: 'Invalid API key. Check your key at openweathermap.org' });
    res.status(500).json({ error: 'Failed to fetch weather data. Please try again.' });
  }
});

app.listen(PORT, () => {
  console.log(`\n☂  RainCheck running at http://localhost:${PORT}`);
  console.log(`   Usage: OPENWEATHER_API_KEY=your_key node server.js\n`);
});