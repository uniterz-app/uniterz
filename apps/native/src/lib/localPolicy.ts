// 本番用の .env が残っていても開発時の接続先には使わない。
export function localTarget(dev: boolean, preview: boolean, id: string | null, android: boolean) {
  if (!dev && !preview && id === "com.uniterz.app") return null;
  const host = android ? "10.0.2.2" : "127.0.0.1";
  return {
    host, api: `http://${host}:13000`,
    authPort: 19099, firestorePort: 18080, storagePort: 19199,
    firebase: {
      projectId: "demo-uniterz", apiKey: "demo-only",
      storageBucket: "demo-uniterz.appspot.com", authDomain: host,
    },
  };
}

export function allowedLocalRequest(target: NonNullable<ReturnType<typeof localTarget>>, url: string) {
  return [13000, target.authPort, target.firestorePort, target.storagePort].some(
    port => url.startsWith(`http://${target.host}:${port}/`)
  );
}
