import AsyncStorage from "@react-native-async-storage/async-storage";

function storageKey(uid: string, slotKey: string): string {
  return `rank-climb-seen:v1:${uid}:${slotKey}`;
}

export async function hasSeenRankClimbNative(
  uid: string,
  slotKey: string
): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(storageKey(uid, slotKey))) === "1";
  } catch {
    return false;
  }
}

export async function markRankClimbSeenNative(
  uid: string,
  slotKey: string
): Promise<void> {
  try {
    await AsyncStorage.setItem(storageKey(uid, slotKey), "1");
  } catch {
    /* ignore */
  }
}
