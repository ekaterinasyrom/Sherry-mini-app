import { useState, useEffect } from 'react';
import bridge from '@vkontakte/vk-bridge';
import { router } from '../routes';
import { API_URL } from '../api';


// Данные тестового пользователя
const TEST_USER = {
  id: 123459780,
  first_name: 'А',
  last_name: 'Тест',
  photo_100: '/icons/profile.png',
  city: { title: 'Пермь' },
};

// Список преимуществ на экране входа
const APP_FEATURES = [
  {
    id: 1,
    title: 'Рядом с вами',
    description: 'Нужные вещи у людей по соседству',
  },
  {
    id: 2,
    title: 'Без лишних покупок',
    description: 'Берите на время и платите меньше',
  },
  {
    id: 3,
    title: 'С доверием к людям',
    description: 'VK-профили, рейтинги и отзывы',
  },
];

// Ссылки на официальные документы ВКонтакте
const VK_TERMS_URL = 'https://vk.ru/terms';
const VK_PRIVACY_URL = 'https://vk.ru/privacy';

export const Login = (props) => {
  // Галочка согласия с правилами
  const [isAgreed, setIsAgreed] = useState(false);

  // Открытие официальных правил ВКонтакте во внешнем окне
  function openVkLegalDoc(e, url) {
    e.preventDefault();
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  // Как переключать режимы выделите нужный блок и нажмите Ctrl + / 

  // НАЧАЛО ТЕСТОВОЙ ЧАСТИ (вход без сервера и БД)
  function handleVkLogin() {
    localStorage.setItem('vk_token', 'demo_token');
    localStorage.setItem('user_id', TEST_USER.id);
    localStorage.setItem('user_name', `${TEST_USER.first_name} ${TEST_USER.last_name}`);
    localStorage.setItem('user_avatar', TEST_USER.photo_100);
    localStorage.setItem('user_city', TEST_USER.city.title);
    router.navigate('/catalog');
  }
  // КОНЕЦ ТЕСТОВОЙ ЧАСТИ

  // НАЧАЛО ЧАСТИ ВХОДА ЧЕРЕЗ VK (с сервером и БД)
  // async function handleVkLogin() {
  //   try {
  //     await bridge.send('VKWebAppInit');
  //     const userData = await bridge.send('VKWebAppGetUserInfo');
  //     const userCity = (userData.city && userData.city.title) || 'Пермь';

  //     // Отправляем данные на сервер и получаем реальный JWT-токен
  //     const response = await fetch(`${API_URL}/api/auth/vk`, {
  //       method: 'POST',
  //       headers: {
  //         'Content-Type': 'application/json',
  //       },
  //       body: JSON.stringify({
  //         vk_id: userData.id,
  //         first_name: userData.first_name,
  //         last_name: userData.last_name,
  //         avatar_url: userData.photo_100 || null,
  //         city: userCity,
  //         launch_params: window.location.search || null,
  //       }),
  //     });

  //     if (!response.ok) {
  //       throw new Error('Ошибка авторизации на сервере');
  //     }

  //     const authData = await response.json();

  //     // Сохраняем реальный JWT-токен и данные пользователя в память браузера
  //     localStorage.setItem('vk_token', authData.access_token);
  //     localStorage.setItem('user_id', userData.id);
  //     localStorage.setItem('user_name', `${userData.first_name} ${userData.last_name}`);
  //     localStorage.setItem('user_avatar', userData.photo_100);
  //     localStorage.setItem('user_city', userCity);

  //     router.navigate('/catalog');
  //   } catch (error) {
  //     console.log('Ошибка входа:', error);
  //     alert('Не удалось войти через ВКонтакте');
  //   }
  // }
  // КОНЕЦ ЧАСТИ ВХОДА ЧЕРЕЗ VK

  return (
    <div id={props.id} className="auth-wrapper">
      <div className="auth-container">
        {/* Главная картинка */}
        <div className="hero-image">
          <img src="/hero-image.png" alt="Шерри" />
        </div>

        {/* Заголовок */}
        <h1 className="auth-title">Арендуй вещи у людей</h1>

        {/* Список плюсов сервиса */}
        <div className="features-list">
          {APP_FEATURES.map((feature) => (
            <div key={feature.id} className="feature-item">
              <div className="feature-icon">✓</div>
              <div className="feature-text">
                <strong>{feature.title}</strong>
                <p>{feature.description}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Чекбокс согласия с правилами */}
        <div className="agreement-wrapper">
          <label className="custom-checkbox">
            <input
              type="checkbox"
              id="agreeCheckbox"
              checked={isAgreed}
              onChange={(e) => setIsAgreed(e.target.checked)}
            />
            <span className="checkmark"></span>
          </label>

          <div className="agreement-text">
            Я принимаю{' '}
            <a
              href={VK_TERMS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="agreement-link"
              onClick={(e) => openVkLegalDoc(e, VK_TERMS_URL)}
            >
              условия использования
            </a>{' '}
            и{' '}
            <a
              href={VK_PRIVACY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="agreement-link"
              onClick={(e) => openVkLegalDoc(e, VK_PRIVACY_URL)}
            >
              политику конфиденциальности
            </a>
          </div>
        </div>

        {/* Кнопка входа */}
        <button
          id="vkLoginBtn"
          type="button"
          className="btn-vk-login"
          disabled={!isAgreed}
          onClick={handleVkLogin}
        >
          Войти через VK
        </button>
      </div>
    </div>
  );
};

