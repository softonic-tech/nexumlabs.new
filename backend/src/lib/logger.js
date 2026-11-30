export const logger = {
  info: (meta, msg) => console.log(typeof meta === 'string' ? meta : msg || '', meta && typeof meta === 'object' ? meta : ''),
  warn: (meta, msg) => console.warn(typeof meta === 'string' ? meta : msg || '', meta && typeof meta === 'object' ? meta : ''),
  error: (meta, msg) => console.error(typeof meta === 'string' ? meta : msg || '', meta && typeof meta === 'object' ? meta : ''),
  debug: (meta, msg) => {
    if (process.env.NODE_ENV === 'production') return
    console.debug(typeof meta === 'string' ? meta : msg || '', meta && typeof meta === 'object' ? meta : '')
  },
}
