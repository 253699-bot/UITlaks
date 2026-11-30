import { Layout } from '@strapi/icons';

const config = {
  auth: {
    logo: '/favicon.svg',
  },
  locales: ['es'],
  // Panel simplificado: sin tutoriales ni avisos de nuevas versiones.
  tutorials: false,
  notifications: { releases: false },
  menu: {
    logo: '/favicon.svg',
  },
  theme: {
    light: {
      colors: {
        alternative100: '#F3ECE4',
        alternative200: '#E8D8C7',
        alternative500: '#795548',
        alternative600: '#684539',
        alternative700: '#4E342E',
        buttonNeutral0: '#FFFDF9',
        buttonPrimary500: '#795548',
        buttonPrimary600: '#4E342E',
        neutral0: '#FFFDF9',
        neutral100: '#F7F2EA',
        neutral150: '#F1E8DD',
        neutral200: '#E8D8C7',
        neutral300: '#D7C2AD',
        neutral400: '#B8A18D',
        neutral500: '#8D7767',
        neutral600: '#735B4C',
        neutral700: '#5E493D',
        neutral800: '#4E342E',
        neutral900: '#3A2923',
        neutral1000: '#241814',
        primary100: '#E8D8C7',
        primary200: '#D6BFA7',
        primary500: '#795548',
        primary600: '#684539',
        primary700: '#4E342E',
      },
    },
  },
};

export default {
  config,
  register(app) {
    app.widgets.register({
      id: 'uitalks-admin-dashboard',
      // Strapi 5 exige un icono en cada widget; sin él el panel no arranca (pantalla en blanco).
      icon: Layout,
      title: {
        id: 'uitalks.admin.dashboard.title',
        defaultMessage: 'Administrar UI Talks',
      },
      component: async () => {
        const component = await import('./extensions/UiTalksDashboard.jsx');
        return component.default;
      },
    });
  },
};
