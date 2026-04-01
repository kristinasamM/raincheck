const cityInput = document.getElementById('cityInput');

// Enter key support
cityInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') fetchWeather();
});

// Rain animation
function spawnRain() {
  const overlay = document.getElementById('rainOverlay');
  overlay.innerHTML = '';
  for (let i = 0; i < 60; i++) {
    const drop = document.createElement('div');
    drop.className = 'rain-drop';
    drop.style.left = Math.random() * 100 + 'vw';
    drop.style.height = (20 + Math.random() * 40) + 'px';
    drop.style.animationDuration = (0.5 + Math.random() * 0.8) + 's';
    drop.style.animationDelay = (Math.random() * 2) + 's';
    drop.style.opacity = 0.2 + Math.random() * 0.4;
    overlay.appendChild(drop);
  }
  overlay.classList.add('active');
}
function stopRain() {
  document.getElementById('rainOverlay').classList.remove('active');
}

// State machine
function setState(state) {
  document.getElementById('loadingState').classList.add('hidden');
  document.getElementById('errorState').classList.add('hidden');
  document.getElementById('results').classList.add('hidden');
  if (state === 'loading') document.getElementById('loadingState').classList.remove('hidden');
  if (state === 'error')   document.getElementById('errorState').classList.remove('hidden');
  if (state === 'results') document.getElementById('results').classList.remove('hidden');
}
function resetState() { setState(''); stopRain(); cityInput.focus(); }

// Weather ID → emoji
function getWeatherEmoji(id) {
  if (!id) return '🌡';
  if (id >= 200 && id < 300) return '⛈';
  if (id >= 300 && id < 400) return '🌦';
  if (id >= 500 && id < 600) return '🌧';
  if (id >= 600 && id < 700) return '❄️';
  if (id >= 700 && id < 800) return '🌫';
  if (id === 800)             return '☀️';
  if (id === 801)             return '🌤';
  if (id >= 802)              return '☁️';
  return '🌡';
}

function uvLabel(uvi) {
  if (uvi == null) return '—';
  if (uvi <= 2)  return `${uvi.toFixed(1)} Low`;
  if (uvi <= 5)  return `${uvi.toFixed(1)} Moderate`;
  if (uvi <= 7)  return `${uvi.toFixed(1)} High`;
  if (uvi <= 10) return `${uvi.toFixed(1)} Very High`;
  return `${uvi.toFixed(1)} Extreme`;
}

function animateBar(pop) {
  const fill = document.getElementById('popFill');
  fill.style.width = '0%';
  fill.className = 'pop-fill';
  if (pop >= 50)      fill.classList.add('rain-likely');
  else if (pop >= 30) fill.classList.add('rain-maybe');
  else                fill.classList.add('rain-unlikely');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    fill.style.width = Math.min(pop, 100) + '%';
  }));
}

// ---- Main fetch ----
async function fetchWeather() {
  const city = cityInput.value.trim();
  if (!city) { cityInput.focus(); return; }

  setState('loading');
  stopRain();

  try {
    // Calls our Express backend, which uses Axios internally to hit OpenWeatherMap
    const res = await fetch(`/api/geocode?city=${encodeURIComponent(city)}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch weather.');
    renderResults(data);
  } catch (err) {
    document.getElementById('errorMsg').textContent = err.message;
    setState('error');
  }
}

// ---- Render ----
function renderResults(data) {
  const { location, today, tomorrow, currentTemp } = data;

  // Location + current temp
  const parts = [location.name, location.state, location.country].filter(Boolean);
  document.getElementById('locationName').textContent = parts.join(', ');
  document.getElementById('currentTemp').textContent = currentTemp;

  // Verdict
  const card = document.getElementById('answerCard');
  card.classList.remove('verdict-rain', 'verdict-clear', 'verdict-maybe');
  const pop = tomorrow.pop;
  let verdict, subtext, icon;

  if (pop >= 70) {
    verdict = 'Yes, very likely.';
    subtext = `${pop}% chance of rain tomorrow in ${location.name}. Grab your umbrella!`;
    icon = '🌧';
    card.classList.add('verdict-rain');
    spawnRain();
  } else if (pop >= 40) {
    verdict = 'Possibly, be prepared.';
    subtext = `${pop}% chance of rain tomorrow. Might be wise to carry an umbrella.`;
    icon = '🌦';
    card.classList.add('verdict-maybe');
    stopRain();
  } else if (pop >= 20) {
    verdict = 'Unlikely, but possible.';
    subtext = `Only ${pop}% chance of rain tomorrow. Probably safe without an umbrella.`;
    icon = '⛅';
    card.classList.add('verdict-clear');
    stopRain();
  } else {
    verdict = 'No, skies look clear!';
    subtext = `Just ${pop}% chance of rain. Leave the umbrella at home!`;
    icon = getWeatherEmoji(tomorrow.weather.id);
    card.classList.add('verdict-clear');
    stopRain();
  }

  document.getElementById('answerVerdict').textContent = verdict;
  document.getElementById('answerSubtext').textContent = subtext;
  document.getElementById('rainMainIcon').textContent = icon;
  document.getElementById('popValue').textContent = `${pop}%`;
  animateBar(pop);

  // Stats
  document.getElementById('tempRange').textContent  = `${tomorrow.temp.min}° – ${tomorrow.temp.max}°C`;
  document.getElementById('humidity').textContent   = `${tomorrow.humidity}%`;
  document.getElementById('windSpeed').textContent  = `${tomorrow.wind_speed} m/s`;
  document.getElementById('uvIndex').textContent    = uvLabel(tomorrow.uvi);
  document.getElementById('rainVolume').textContent = tomorrow.rain > 0 ? `${tomorrow.rain} mm` : '0 mm';
  document.getElementById('condition').textContent  = tomorrow.weather.main;

  // Today vs Tomorrow
  document.getElementById('todayIcon').textContent    = getWeatherEmoji(today.weather.id);
  document.getElementById('todayTemp').textContent    = `${today.temp.min}°–${today.temp.max}°C`;
  document.getElementById('todayDesc').textContent    = today.weather.description;
  document.getElementById('todayPop').textContent     = `${today.pop}% rain`;
  document.getElementById('tomorrowIcon').textContent = getWeatherEmoji(tomorrow.weather.id);
  document.getElementById('tomorrowTemp').textContent = `${tomorrow.temp.min}°–${tomorrow.temp.max}°C`;
  document.getElementById('tomorrowDesc').textContent = tomorrow.weather.description;
  document.getElementById('tomorrowPop').textContent  = `${tomorrow.pop}% rain`;

  // Summary
  document.getElementById('summaryText').textContent = tomorrow.summary ||
    `Tomorrow in ${location.name}: ${tomorrow.weather.description}, ${tomorrow.temp.min}°–${tomorrow.temp.max}°C, ${pop}% chance of rain.`;

  setState('results');
}