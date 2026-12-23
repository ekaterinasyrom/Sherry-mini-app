import {
  createHashRouter,
  createPanel,
  createRoot,
  createView,
  RoutesConfig,
} from '@vkontakte/vk-mini-apps-router';

export const DEFAULT_ROOT = 'default_root';
export const DEFAULT_VIEW = 'default_view';

export const DEFAULT_VIEW_PANELS = {
  LOGIN: 'login',
  CATALOG: 'catalog',
  FILTERS: 'filters',
  MAP: 'map',
  ITEM: 'item',
  PROFILE: 'profile',
  BOOKING: 'booking',
  NEW_ITEM: 'new_item',
  NOTIFICATIONS: 'notifications',
  FAVORITES: 'favorites',
};

export const routes = RoutesConfig.create([
  createRoot(DEFAULT_ROOT, [
    createView(DEFAULT_VIEW, [
      createPanel(DEFAULT_VIEW_PANELS.LOGIN, '/', []),
      createPanel(DEFAULT_VIEW_PANELS.CATALOG, '/catalog', []),
      createPanel(DEFAULT_VIEW_PANELS.FILTERS, '/filters', []),
      createPanel(DEFAULT_VIEW_PANELS.MAP, '/map', []),
      createPanel(DEFAULT_VIEW_PANELS.ITEM, '/item', []),
      createPanel(DEFAULT_VIEW_PANELS.PROFILE, '/profile', []),
      createPanel(DEFAULT_VIEW_PANELS.BOOKING, '/booking', []),
      createPanel(DEFAULT_VIEW_PANELS.NEW_ITEM, '/new-item', []),
      createPanel(DEFAULT_VIEW_PANELS.NOTIFICATIONS, '/notifications', []),
      createPanel(DEFAULT_VIEW_PANELS.FAVORITES, '/favorites', []),
    ]),
  ]),
]);

export const router = createHashRouter(routes.getRoutes());