// app.json'u olduğu gibi kullanır. Yalnızca web sürümü GitHub Pages gibi bir alt
// klasörde yayınlanacaksa WEB_BASE_URL ile adres öneki verilir (npm run build:pages).
module.exports = ({ config }) => ({
  ...config,
  experiments: { ...config.experiments, ...(process.env.WEB_BASE_URL ? { baseUrl: process.env.WEB_BASE_URL } : {}) },
});
