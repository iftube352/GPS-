export interface CapacitorConfig {
  appId: string;
  appName: string;
  webDir: string;
  bundledWebRuntime?: boolean;
  server?: {
    androidScheme?: 'http' | 'https';
    cleartext?: boolean;
    allowNavigation?: string[];
  };
  android?: {
    path?: string;
    allowMixedContent?: boolean;
    captureInput?: boolean;
    webContentsDebuggingEnabled?: boolean;
    backgroundColor?: string;
    buildOptions?: {
      keystorePath?: string;
      keystoreAlias?: string;
      releaseType?: 'AAB' | 'APK';
      signingType?: 'apksigner' | 'jarsigner';
    };
  };
  plugins?: Record<string, Record<string, unknown>>;
}

const config: CapacitorConfig = {
  appId: 'pk.edu.gpschambai.schoolapp',
  appName: 'GPS Chambai',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    cleartext: true,
    allowNavigation: ['*'],
  },
  android: {
    path: 'android_project',
    allowMixedContent: true,
    captureInput: true,
    webContentsDebuggingEnabled: true,
    backgroundColor: '#046C4E',
    buildOptions: {
      releaseType: 'APK',
      signingType: 'apksigner',
    },
  },
  plugins: {
    CapacitorHttp: {
      enabled: true,
    },
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#046C4E',
      showSpinner: false,
    },
  },
};

export default config;
