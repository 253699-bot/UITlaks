const allowedMediaTypes = [
  'image/*',
  'video/*',
  'audio/*',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.*',
  'text/plain',
  'text/csv',
];

const deniedTypes = [
  'image/svg+xml',
  'application/vnd.microsoft.portable-executable',
  'application/x-msdownload',
  'application/x-msdos-program',
  'application/x-executable',
  'application/x-dosexec',
  'application/x-sh',
  'text/x-shellscript',
  'application/x-mach-binary',
];

module.exports = ({ env }) => ({
  // Panel simplificado: se apagan funciones que este proyecto no usa.
  // El sitio lee el contenido con API tokens, así que no hace falta el plugin de usuarios públicos.
  'users-permissions': { enabled: false },
  // Todo el contenido está en español: sin selector de idiomas.
  i18n: { enabled: false },
  // Despliegue en Render, no en Strapi Cloud.
  'strapi-cloud': { enabled: false },
  upload: {
    config: {
      // En producción las imágenes se guardan en Cloudinary (el disco de Render se borra
      // en cada reinicio). En local, sin CLOUDINARY_NAME, se usa la carpeta public/uploads.
      ...(env('CLOUDINARY_NAME')
        ? {
            provider: 'cloudinary',
            providerOptions: {
              cloud_name: env('CLOUDINARY_NAME'),
              api_key: env('CLOUDINARY_KEY'),
              api_secret: env('CLOUDINARY_SECRET'),
            },
            actionOptions: {
              upload: { folder: 'uitalks' },
              uploadStream: { folder: 'uitalks' },
              delete: {},
            },
          }
        : {}),
      security: {
        allowedTypes: allowedMediaTypes,
        deniedTypes,
      },
    },
  },
});
