import bridge from '@vkontakte/vk-bridge';
import { API_URL } from '../api';

export async function detectAndSaveUserDistrict() {
  try {
    const geo = await bridge.send('VKWebAppGetGeodata');
    if (!geo || !geo.available || !geo.lat || !geo.long) return null;

    const lat = Number(geo.lat);
    const lng = Number(geo.long);
    const userCity = localStorage.getItem('user_city') || 'Пермь';

    const res = await fetch(`${API_URL}/api/districts?city=${encodeURIComponent(userCity)}`);
    if (!res.ok) return null;

    const districts = await res.json();
    let nearest = null;
    let minDist = Infinity;

    for (const d of districts) {
      if (d.lat != null && d.lng != null) {
        const dist = Math.hypot(d.lat - lat, d.lng - lng);
        if (dist < minDist) {
          minDist = dist;
          nearest = d.name;
        }
      }
    }

    if (nearest) {
      localStorage.setItem('user_district', nearest);
      localStorage.setItem('user_coords', JSON.stringify([lat, lng]));
      return { district: nearest, coords: [lat, lng] };
    }
  } catch (e) {
    console.log('Геопозиция ВК недоступна или отклонена пользователем:', e);
  }
  return null;
}

