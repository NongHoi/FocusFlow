import React, { useCallback, useEffect, useState } from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  MapPin,
  Moon,
  Navigation,
  RotateCw,
  Search,
  Snowflake,
  Sun,
  Wind,
  X,
} from 'lucide-react';

const SAVED_LOCATION_KEY = 'focusflow_weather_location_v1';
const WEATHER_CACHE_KEY = 'focusflow_weather_cache_v1';
const CACHE_TTL_MS = 15 * 60 * 1000;
const AUTO_REFRESH_MS = 20 * 60 * 1000;

function readStorageJson(key, fallback = null) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorageJson(key, value) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage errors
  }
}

function describeWmoCode(code, isDay = 1) {
  const day = Boolean(isDay);
  if (code === 0) {
    return {
      label: day ? 'Trời quang' : 'Đêm quang mây',
      Icon: day ? Sun : Moon,
      iconClass: day ? 'text-amber-500' : 'text-indigo-300',
      badgeBg: day ? 'bg-amber-500/15' : 'bg-indigo-500/15',
    };
  }
  if (code === 1 || code === 2) {
    return {
      label: code === 1 ? 'Ít mây' : 'Mây rải rác',
      Icon: day ? CloudSun : Cloud,
      iconClass: day ? 'text-amber-400' : 'text-slate-300',
      badgeBg: day ? 'bg-amber-500/12' : 'bg-slate-500/15',
    };
  }
  if (code === 3) {
    return {
      label: 'Nhiều mây',
      Icon: Cloud,
      iconClass: 'text-slate-500 dark:text-slate-300',
      badgeBg: 'bg-slate-500/15',
    };
  }
  if (code === 45 || code === 48) {
    return {
      label: 'Sương mù',
      Icon: CloudFog,
      iconClass: 'text-slate-400 dark:text-slate-300',
      badgeBg: 'bg-slate-500/15',
    };
  }
  if (code >= 51 && code <= 57) {
    return {
      label: code >= 55 ? 'Mưa phùn dày' : 'Mưa phùn nhẹ',
      Icon: CloudDrizzle,
      iconClass: 'text-sky-500',
      badgeBg: 'bg-sky-500/15',
    };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    const heavy = code === 65 || code === 82;
    const moderate = code === 63 || code === 81;
    return {
      label: heavy ? 'Mưa to' : moderate ? 'Mưa vừa' : code >= 80 ? 'Mưa rào nhẹ' : 'Mưa nhẹ',
      Icon: CloudRain,
      iconClass: 'text-sky-600 dark:text-sky-400',
      badgeBg: 'bg-sky-500/15',
    };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      label: 'Có tuyết',
      Icon: Snowflake,
      iconClass: 'text-cyan-400',
      badgeBg: 'bg-cyan-500/15',
    };
  }
  if (code >= 95) {
    return {
      label: code >= 96 ? 'Dông & mưa đá' : 'Có dông',
      Icon: CloudLightning,
      iconClass: 'text-amber-500',
      badgeBg: 'bg-amber-500/15',
    };
  }
  return {
    label: 'Ổn định',
    Icon: day ? CloudSun : Cloud,
    iconClass: 'text-sky-500',
    badgeBg: 'bg-sky-500/15',
  };
}

function getBrowserPosition(timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation unavailable'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
      (err) => reject(err),
      { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 10 * 60 * 1000 }
    );
  });
}

async function reverseGeocodeName(lat, lon) {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=vi`
    );
    if (res.ok) {
      const data = await res.json();
      const parts = [data.locality, data.city, data.principalSubdivision]
        .map((s) => String(s || '').trim())
        .filter(Boolean);
      const unique = [...new Set(parts)];
      if (unique.length > 0) {
        return unique.slice(0, 2).join(', ');
      }
    }
  } catch {
    // Fallback below
  }
  return 'Vị trí hiện tại';
}

async function resolveIpLocation() {
  try {
    const res = await fetch('https://ipwho.is/');
    if (res.ok) {
      const d = await res.json();
      if (d?.success !== false && typeof d.latitude === 'number' && typeof d.longitude === 'number') {
        const label = [d.city, d.region].filter(Boolean).slice(0, 2).join(', ') || d.country || 'Vị trí theo IP';
        return { latitude: d.latitude, longitude: d.longitude, name: label, source: 'ip' };
      }
    }
  } catch {
    // Try secondary IP provider
  }
  const res2 = await fetch('https://get.geojs.io/v1/ip/geo.json');
  if (res2.ok) {
    const d = await res2.json();
    const lat = Number(d?.latitude);
    const lon = Number(d?.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      const label = [d.city, d.region].filter(Boolean).slice(0, 2).join(', ') || d.country || 'Vị trí theo IP';
      return { latitude: lat, longitude: lon, name: label, source: 'ip' };
    }
  }
  throw new Error('Không xác định được vị trí tự động');
}

async function resolveAutoLocation() {
  try {
    const coords = await getBrowserPosition();
    const name = await reverseGeocodeName(coords.latitude, coords.longitude);
    return { ...coords, name, source: 'gps' };
  } catch {
    return resolveIpLocation();
  }
}

async function fetchOpenMeteoToday(lat, lon) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&timezone=auto&forecast_days=1';
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Lỗi tải thời tiết (${res.status})`);
  }
  const data = await res.json();
  if (!data?.current) {
    throw new Error('Dữ liệu thời tiết không đầy đủ');
  }
  return {
    temp: Math.round(data.current.temperature_2m),
    feelsLike: Math.round(data.current.apparent_temperature),
    humidity: Math.round(data.current.relative_humidity_2m),
    windSpeed: Math.round(data.current.wind_speed_10m),
    weatherCode: Number(data.current.weather_code ?? 0),
    isDay: Number(data.current.is_day ?? 1),
    tempMax:
      typeof data.daily?.temperature_2m_max?.[0] === 'number'
        ? Math.round(data.daily.temperature_2m_max[0])
        : null,
    tempMin:
      typeof data.daily?.temperature_2m_min?.[0] === 'number'
        ? Math.round(data.daily.temperature_2m_min[0])
        : null,
    rainChance:
      typeof data.daily?.precipitation_probability_max?.[0] === 'number'
        ? Math.round(data.daily.precipitation_probability_max[0])
        : null,
    fetchedAt: Date.now(),
  };
}

export default function WeatherWidget({
  collapsed = false,
  onExpandSidebar,
}) {
  const [savedLocation, setSavedLocation] = useState(() =>
    readStorageJson(SAVED_LOCATION_KEY, null)
  );
  const [weather, setWeather] = useState(() => {
    const cached = readStorageJson(WEATHER_CACHE_KEY, null);
    if (cached && cached.data && Date.now() - (cached.data.fetchedAt || 0) < CACHE_TTL_MS * 2) {
      return cached;
    }
    return null;
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState([]);
  const [searchingCity, setSearchingCity] = useState(false);

  const loadWeather = useCallback(
    async ({ force = false, locationOverride } = {}) => {
      const targetLoc = locationOverride !== undefined ? locationOverride : savedLocation;
      if (!force) {
        const cached = readStorageJson(WEATHER_CACHE_KEY, null);
        if (
          cached?.data &&
          cached?.location &&
          Date.now() - (cached.data.fetchedAt || 0) < CACHE_TTL_MS &&
          (!targetLoc || targetLoc.name === cached.location.name)
        ) {
          setWeather(cached);
          return;
        }
      }

      setLoading(true);
      setErrorMsg('');
      try {
        const loc = targetLoc || (await resolveAutoLocation());
        const data = await fetchOpenMeteoToday(loc.latitude, loc.longitude);
        const entry = { location: loc, data };
        setWeather(entry);
        writeStorageJson(WEATHER_CACHE_KEY, entry);
      } catch (err) {
        setErrorMsg(err?.message || 'Không tải được dữ liệu thời tiết');
      } finally {
        setLoading(false);
      }
    },
    [savedLocation]
  );

  useEffect(() => {
    loadWeather();
    const timer = setInterval(() => {
      loadWeather({ force: true });
    }, AUTO_REFRESH_MS);
    return () => clearInterval(timer);
  }, [loadWeather]);

  const handleCitySearch = async (e) => {
    e.preventDefault();
    const q = cityQuery.trim();
    if (!q) return;
    setSearchingCity(true);
    try {
      const res = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=vi&format=json`
      );
      if (res.ok) {
        const data = await res.json();
        setCityResults(Array.isArray(data?.results) ? data.results : []);
      } else {
        setCityResults([]);
      }
    } catch {
      setCityResults([]);
    } finally {
      setSearchingCity(false);
    }
  };

  const selectManualCity = (item) => {
    const labelParts = [item.name, item.admin1 || item.country].filter(Boolean);
    const loc = {
      name: [...new Set(labelParts)].slice(0, 2).join(', '),
      latitude: item.latitude,
      longitude: item.longitude,
      source: 'manual',
    };
    setSavedLocation(loc);
    writeStorageJson(SAVED_LOCATION_KEY, loc);
    setPickerOpen(false);
    setCityQuery('');
    setCityResults([]);
    loadWeather({ force: true, locationOverride: loc });
  };

  const resetToAutoLocation = () => {
    setSavedLocation(null);
    writeStorageJson(SAVED_LOCATION_KEY, null);
    setPickerOpen(false);
    setCityQuery('');
    setCityResults([]);
    loadWeather({ force: true, locationOverride: null });
  };

  const wData = weather?.data;
  const wLoc = weather?.location;
  const desc = describeWmoCode(wData?.weatherCode ?? 0, wData?.isDay ?? 1);
  const WeatherIcon = desc.Icon;

  if (collapsed) {
    const tooltipText = wData
      ? `${wLoc?.name || 'Thời tiết'} · ${wData.temp}°C · ${desc.label} · Độ ẩm ${wData.humidity}%`
      : 'Thời tiết hôm nay';
    return (
      <button
        type="button"
        onClick={() => {
          if (onExpandSidebar) onExpandSidebar();
          else loadWeather({ force: true });
        }}
        title={tooltipText}
        className="w-full py-2.5 px-1 rounded-2xl bg-white/55 hover:bg-white/75 dark:bg-white/10 dark:hover:bg-white/15 border border-white/70 dark:border-white/20 text-slate-800 dark:text-slate-100 flex flex-col items-center gap-0.5 cursor-pointer shadow-sm transition-colors"
      >
        <WeatherIcon className={`w-4 h-4 ${desc.iconClass}`} />
        <span className="text-[11px] font-mono-timer font-bold leading-tight">
          {wData ? `${wData.temp}°` : '--°'}
        </span>
      </button>
    );
  }

  return (
    <div className="rounded-2xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.75),0_8px_24px_rgba(0,0,0,0.06)] p-3 flex flex-col gap-2 min-w-0 w-full overflow-hidden">
      {/* Header vị trí + điều khiển */}
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <button
          type="button"
          onClick={() => setPickerOpen((o) => !o)}
          title="Đổi vị trí thời tiết"
          className="flex items-center gap-1 min-w-0 text-left group cursor-pointer"
        >
          <MapPin className="w-3 h-3 text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 truncate transition-colors">
            {wLoc?.name || 'Thời tiết hôm nay'}
          </span>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setPickerOpen((o) => !o)}
            title="Chọn thành phố khác"
            aria-label="Chọn thành phố thời tiết"
            className={`p-1 rounded-lg transition-colors cursor-pointer ${
              pickerOpen
                ? 'bg-indigo-600 text-white'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {pickerOpen ? <X className="w-3 h-3" /> : <Search className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={() => loadWeather({ force: true })}
            title="Cập nhật thời tiết"
            aria-label="Cập nhật thời tiết"
            className="p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
          >
            <RotateCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {pickerOpen ? (
        <div className="flex flex-col gap-2 min-w-0 animate-apple-sheet">
          <button
            type="button"
            onClick={resetToAutoLocation}
            className="w-full py-1.5 px-2.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/35 text-sky-700 dark:text-sky-200 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Navigation className="w-3 h-3 shrink-0" />
            <span>Tự động theo vị trí hiện tại</span>
          </button>

          <form onSubmit={handleCitySearch} className="flex items-center gap-1 min-w-0">
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="Nhập tên thành phố..."
              aria-label="Tìm thành phố"
              className="w-0 flex-1 min-w-0 px-2.5 py-1.5 rounded-xl bg-white/80 dark:bg-white/10 border border-white/75 dark:border-white/20 text-[11px] text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-xl bg-[#0071E3] ff-accent-bg text-white text-[11px] font-semibold cursor-pointer shrink-0"
            >
              {searchingCity ? '...' : 'Tìm'}
            </button>
          </form>

          {cityResults.length > 0 && (
            <div className="flex flex-col gap-1 max-h-28 overflow-y-auto liquid-scroll">
              {cityResults.map((c) => (
                <button
                  key={`${c.id || c.name}-${c.latitude}-${c.longitude}`}
                  type="button"
                  onClick={() => selectManualCity(c)}
                  className="w-full text-left px-2 py-1.5 rounded-lg bg-white/65 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-[11px] font-medium text-slate-800 dark:text-slate-100 truncate cursor-pointer transition-colors"
                >
                  {c.name}
                  {c.admin1 ? `, ${c.admin1}` : ''}
                  {c.country ? ` (${c.country})` : ''}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : errorMsg && !wData ? (
        <div className="flex flex-col gap-1.5 py-1">
          <p className="text-[11px] text-rose-600 dark:text-rose-300 leading-snug">
            {errorMsg}
          </p>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => loadWeather({ force: true })}
              className="flex-1 py-1.5 px-2.5 rounded-full bg-white/75 hover:bg-white dark:bg-white/15 text-[11px] font-semibold text-slate-800 dark:text-white cursor-pointer"
            >
              Thử lại
            </button>
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="py-1.5 px-2.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-200 text-[11px] font-semibold cursor-pointer"
            >
              Chọn nơi
            </button>
          </div>
        </div>
      ) : !wData ? (
        <div className="py-3 flex items-center gap-2.5 animate-pulse">
          <div className="w-9 h-9 rounded-xl bg-white/60 dark:bg-white/15 shrink-0" />
          <div className="flex-1 flex flex-col gap-1.5">
            <div className="h-4 w-16 rounded bg-white/60 dark:bg-white/15" />
            <div className="h-2.5 w-24 rounded bg-white/50 dark:bg-white/10" />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2 min-w-0">
          {/* Nhiệt độ + icon + mô tả */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl ${desc.badgeBg} flex items-center justify-center shrink-0`}
              >
                <WeatherIcon className={`w-5 h-5 ${desc.iconClass}`} />
              </div>
              <div className="min-w-0">
                <div className="flex items-baseline gap-1">
                  <span className="font-mono-timer text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                    {wData.temp}°
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    C
                  </span>
                </div>
                <div className="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate mt-0.5">
                  {desc.label}
                </div>
              </div>
            </div>

            {wData.tempMin !== null && wData.tempMax !== null && (
              <div className="text-right shrink-0 text-[10.5px] font-semibold leading-tight text-slate-600 dark:text-slate-300">
                <div>C: {wData.tempMax}°</div>
                <div className="text-slate-500 dark:text-slate-400">T: {wData.tempMin}°</div>
              </div>
            )}
          </div>

          {/* Chi tiết phụ: Cảm giác, Độ ẩm, Mưa/Gió */}
          <div className="grid grid-cols-3 gap-1 pt-1.5 border-t border-white/55 dark:border-white/10 text-[10px] font-medium text-slate-600 dark:text-slate-300">
            <div className="flex flex-col items-center rounded-lg bg-white/45 dark:bg-white/[0.05] py-1 px-1">
              <span className="text-slate-500 dark:text-slate-400 text-[9.5px]">Cảm giác</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {wData.feelsLike}°C
              </span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-white/45 dark:bg-white/[0.05] py-1 px-1">
              <span className="inline-flex items-center gap-0.5 text-slate-500 dark:text-slate-400 text-[9.5px]">
                <Droplets className="w-2.5 h-2.5 text-sky-500" />
                Ẩm
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {wData.humidity}%
              </span>
            </div>
            <div className="flex flex-col items-center rounded-lg bg-white/45 dark:bg-white/[0.05] py-1 px-1">
              <span className="inline-flex items-center gap-0.5 text-slate-500 dark:text-slate-400 text-[9.5px]">
                <Wind className="w-2.5 h-2.5 text-teal-500" />
                {wData.rainChance !== null ? 'Mưa' : 'Gió'}
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {wData.rainChance !== null ? `${wData.rainChance}%` : `${wData.windSpeed}km/h`}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

