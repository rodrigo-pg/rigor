import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "Rigor",
  slug: "rigor",
  scheme: "rigor",
  version: "0.1.0",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  ios: {
    bundleIdentifier: "app.rigor.mobile",
    supportsTablet: true,
    usesAppleSignIn: true,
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
      "expo-camera",
      {
        cameraPermission:
          "Use a câmera para ler o código de barras da embalagem.",
        recordAudioAndroid: false,
        microphonePermission: false,
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission: "Selecione uma foto para usar no card do seu treino.",
        cameraPermission: false,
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
