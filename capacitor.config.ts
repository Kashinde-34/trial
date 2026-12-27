const config = {
  appId: 'com.chronogrid.alarm',
  appName: 'ChronoGrid',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    backgroundColor: '#0B0F14',
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    backgroundColor: '#0B0F14',
    contentInset: 'always',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
