import { useState, useEffect } from 'react';
import bridge from '@vkontakte/vk-bridge';
import { useActiveVkuiLocation } from '@vkontakte/vk-mini-apps-router';

import {
  Login, Catalog, Filters, Map, Item, Profile, Booking, NewItem, Favorites, Notifications,
} from './panels';
import { DEFAULT_VIEW_PANELS, router } from './routes';

export const App = () => {
  const { panel } = useActiveVkuiLocation();
  const activePanel = panel || DEFAULT_VIEW_PANELS.LOGIN;

  useEffect(() => {
    const savedToken = localStorage.getItem('vk_token');
    if (savedToken && savedToken !== 'demo_token' && activePanel === DEFAULT_VIEW_PANELS.LOGIN) {
      router.navigate('/catalog');
    }
  }, [activePanel]);


  const [fetchedUser, setUser] = useState(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setUser(null);
    }, 5000);

    async function fetchData() {
      try {
        const user = await bridge.send('VKWebAppGetUserInfo');
        setUser(user);
      } catch (e) {
        setUser(null);
      } finally {
        clearTimeout(timeout);
      }
    }
    fetchData();
  }, []);

  return (
    <div>
      {activePanel === DEFAULT_VIEW_PANELS.LOGIN && <Login id={DEFAULT_VIEW_PANELS.LOGIN} />}
      {activePanel === DEFAULT_VIEW_PANELS.CATALOG && <Catalog id={DEFAULT_VIEW_PANELS.CATALOG} fetchedUser={fetchedUser} />}
      {activePanel === DEFAULT_VIEW_PANELS.FILTERS && <Filters id={DEFAULT_VIEW_PANELS.FILTERS} />}
      {activePanel === DEFAULT_VIEW_PANELS.MAP && <Map id={DEFAULT_VIEW_PANELS.MAP} />}
      {activePanel === DEFAULT_VIEW_PANELS.ITEM && <Item id={DEFAULT_VIEW_PANELS.ITEM} />}
      {activePanel === DEFAULT_VIEW_PANELS.PROFILE && <Profile id={DEFAULT_VIEW_PANELS.PROFILE} fetchedUser={fetchedUser} />}
      {activePanel === DEFAULT_VIEW_PANELS.BOOKING && <Booking id={DEFAULT_VIEW_PANELS.BOOKING} />}
      {activePanel === DEFAULT_VIEW_PANELS.NEW_ITEM && <NewItem id={DEFAULT_VIEW_PANELS.NEW_ITEM} />}
      {activePanel === DEFAULT_VIEW_PANELS.FAVORITES && <Favorites id={DEFAULT_VIEW_PANELS.FAVORITES} />}
      {activePanel === DEFAULT_VIEW_PANELS.NOTIFICATIONS && <Notifications id={DEFAULT_VIEW_PANELS.NOTIFICATIONS} />}
    </div>
  );
};
