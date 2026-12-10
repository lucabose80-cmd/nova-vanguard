// Die OTA-Nummer wird beim Build eingesetzt (vite.config.js, __OTA__). Im Test/Dev gibt es sie nicht.
/* global __OTA__ */
export const OTA = typeof __OTA__ !== 'undefined' ? __OTA__ : { id: 'dev', version: '', commit: 'dev', time: '' };
