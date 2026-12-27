import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Rigor",
  slug: "rigor",
  owner: "rodrigo_rodrigues",
  extra: {
    eas: { projectId: "f3255cdb-e1a8-4682-91d0-514820938ffa" },
  },
  scheme: "rigor",
  version: "0.1.0",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  ios: {
    bundleIdentifier: "app.rigor.mobile",
    supportsTablet: false,
    usesAppleSignIn: true,
    // Only HTTPS/OS crypto: answers App Store export compliance up front.
    config: { usesNonExemptEncryption: false },
  },
  android: { package: "app.rigor.mobile" },
  plugins: [
    ["expo-router", { asyncRoutes: false }],
    "expo-font",
    "expo-apple-authentication",
    ...(process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME
      ? [
          [
            "@react-native-google-signin/google-signin",
            { iosUrlScheme: process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME },
          ] as [string, { iosUrlScheme: string }],
        ]
      : []),
    "expo-sharing",
    [
      "expo-location",
      {
        locationWhenInUsePermission:
          "O Rigor usa sua localização aproximada só quando você pede, para lembrar onde fica cada academia e sugerir a certa.",
        isIosBackgroundLocationEnabled: false,
        isAndroidBackgroundLocationEnabled: false,
      },
    ],
    ...(process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
      ? [
          [
            "@sentry/react-native",
            {
              organization: process.env.SENTRY_ORG,
              project: process.env.SENTRY_PROJECT,
            },
          ] as [string, { organization: string; project: string }],
        ]
      : []),
    [
      "react-native-share",
      {
        ios: ["instagram-stories", "instagram"],
        android: ["com.instagram.android"],
      },
    ],
    [
      "expo-camera",
      {
        cameraPermission:
          "Use a câmera para fotografar refeições ou equipamentos e ler códigos de barras.",
        recordAudioAndroid: false,
        microphonePermission: false,
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission:
          "Escolha fotos para o diário, seu progresso, equipamentos ou cards de treino.",
        cameraPermission:
          "Use a câmera para fotografar refeições, equipamentos e seu progresso.",
        microphonePermission: false,
      },
    ],
    "expo-localization",
    "expo-secure-store",
    "expo-notifications",
  ],
  experiments: { typedRoutes: true },
  web: { bundler: "metro", favicon: "./assets/icon.png" },
};
export default config;
