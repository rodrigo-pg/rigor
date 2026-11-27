import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { createMMKV, type MMKV } from "react-native-mmkv";

let native: MMKV | undefined;
const local = () => (native ??= createMMKV({ id: "rigor" }));
export const storage = {
  getItem: (key: string) =>
    Platform.OS === "web"
      ? AsyncStorage.getItem(key)
      : (local().getString(key) ?? null),
  setItem: (key: string, value: string) => {
    if (Platform.OS === "web") return AsyncStorage.setItem(key, value);
    local().set(key, value);
  },
  removeItem: (key: string) => {
    if (Platform.OS === "web") return AsyncStorage.removeItem(key);
    local().remove(key);
  },
};
