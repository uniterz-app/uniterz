const fs = require("fs");
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const metroResolve = require("metro-resolver").resolve;

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// GLB をアセットとして扱う（source 扱いだと .ios.ts 等を付け足して解決失敗する）
const { assetExts, sourceExts } = config.resolver;
if (!assetExts.includes("glb")) {
  config.resolver.assetExts = [...assetExts, "glb"];
}
config.resolver.sourceExts = sourceExts.filter((ext) => ext !== "glb");

// monorepo の共有ソースだけ監視する（ルート全体だと複製ファイルや uniterz-native で起動が止まる）
config.watchFolders = [
  path.resolve(workspaceRoot, "packages"),
  path.resolve(workspaceRoot, "lib"),
  path.resolve(workspaceRoot, "app"),
  path.resolve(workspaceRoot, "hooks"),
  path.resolve(workspaceRoot, "messages"),
  path.resolve(workspaceRoot, "type"),
  path.resolve(workspaceRoot, "types"),
];
// iCloud の「foo 2.tsx」類と別コピーをクロールしない
config.resolver.blockList = [
  /(^|[/\\])[^/\\]+ \d+\.[^/\\]+$/,
  /[/\\]uniterz-native[/\\].*/,
];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];
// 同一ネイティブモジュールの二重解決を防ぐ
// idb は Firebase の間接依存で、monorepo だとルートにだけ入り Metro が誤パスを開くことがある
function resolvePackageDir(name) {
  const inProject = path.join(projectRoot, "node_modules", name);
  if (fs.existsSync(path.join(inProject, "package.json"))) return inProject;
  const inWorkspace = path.join(workspaceRoot, "node_modules", name);
  if (fs.existsSync(path.join(inWorkspace, "package.json"))) return inWorkspace;
  return inProject;
}
config.resolver.extraNodeModules = {
  "@uniterz/shared": path.resolve(workspaceRoot, "packages/shared/src"),
  "react-native-svg": path.resolve(projectRoot, "node_modules/react-native-svg"),
  idb: resolvePackageDir("idb"),
  // monorepo で JS だけルート側に寄るとネイティブとズレるのを防ぐ
  "@react-native-async-storage/async-storage": path.join(
    projectRoot,
    "node_modules",
    "@react-native-async-storage",
    "async-storage"
  ),
  // Reanimated の Babel プラグインとランタイムを同一パッケージに固定（バージョン不一致防止）
  "react-native-worklets": path.join(projectRoot, "node_modules", "react-native-worklets"),
};
config.resolver.disableHierarchicalLookup = true;

// Next.js の tsconfig paths（@/*）と同じ解決。共有 lib / app を @/ から import できるようにする
const SRC_EXTENSIONS = [".ts", ".tsx", ".js", ".jsx", ".json", ".mjs", ".cjs"];

function resolveSourceFile(basePathWithoutExt) {
  for (const ext of SRC_EXTENSIONS) {
    const withExt = basePathWithoutExt + ext;
    if (fs.existsSync(withExt) && fs.statSync(withExt).isFile()) return withExt;
  }
  for (const ext of SRC_EXTENSIONS) {
    const indexPath = path.join(basePathWithoutExt, `index${ext}`);
    if (fs.existsSync(indexPath) && fs.statSync(indexPath).isFile()) return indexPath;
  }
  return null;
}

const FONT_SCALE_CAP_SHIM = path.join(
  projectRoot,
  "src/shims/reactNativeFontScaleCap.js"
);
const NODE_MODULES_SEGMENT = `${path.sep}node_modules${path.sep}`;
const NAV_COMPACT_SCROLL_VIEW_SHIM = path.join(
  projectRoot,
  "src/shims/navBarCompactScrollView.tsx"
);
const RN_SCROLL_VIEW_SUFFIX = path.join(
  "react-native",
  "Libraries",
  "Components",
  "ScrollView",
  "ScrollView.js"
);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // 共有コードの Web 用 Firebase 初期化を、開発時のみ Native の接続に揃える。
  if (
    /(^|\/)firebase(?:\.ts)?$/.test(moduleName) &&
    (platform === "ios" || platform === "android") &&
    (context.dev || process.env.APP_VARIANT === "preview" || process.env.EXPO_PUBLIC_LOCAL_ONLY === "1")
  ) {
    const name = moduleName.replace(/\.ts$/, "");
    const shared = ["@/lib/firebase", "./lib/firebase", "lib/firebase"].includes(name) ||
      path.resolve(path.dirname(context.originModulePath), name) === path.join(workspaceRoot, "lib/firebase");
    if (shared) return { type: "sourceFile", filePath: path.join(projectRoot, "src/lib/firebase.ts") };
  }

  // アプリ側の Text / TextInput だけ文字拡大なしに差し替える（node_modules とシム自身は本物）
  if (
    moduleName === "react-native" &&
    context.originModulePath !== FONT_SCALE_CAP_SHIM &&
    !context.originModulePath.includes(NODE_MODULES_SEGMENT)
  ) {
    return { type: "sourceFile", filePath: FONT_SCALE_CAP_SHIM };
  }
  if (typeof moduleName === "string" && moduleName.startsWith("@uniterz/shared")) {
    const sub = moduleName === "@uniterz/shared" ? "index" : moduleName.slice("@uniterz/shared/".length);
    const absoluteBase = path.join(workspaceRoot, "packages/shared/src", sub);
    const filePath = resolveSourceFile(absoluteBase);
    if (filePath) {
      return { type: "sourceFile", filePath };
    }
  }
  if (typeof moduleName === "string" && moduleName.startsWith("@/")) {
    const sub = moduleName.slice(2);
    const absoluteBase =
      sub.startsWith("shared/") || sub === "shared"
        ? path.join(workspaceRoot, "app", sub)
        : path.join(workspaceRoot, sub);
    const filePath = resolveSourceFile(absoluteBase);
    if (filePath) {
      return { type: "sourceFile", filePath };
    }
  }
  // Expo が @/ を apps/native 相対の ./lib/... に書き換えたあとのフォールバック
  if (
    typeof moduleName === "string" &&
    (moduleName === "./lib" ||
      moduleName.startsWith("./lib/") ||
      moduleName.startsWith("lib/"))
  ) {
    const sub = moduleName.replace(/^\.\//, "");
    const filePath = resolveSourceFile(path.join(workspaceRoot, sub));
    if (filePath) {
      return { type: "sourceFile", filePath };
    }
  }
  // カスタム resolveRequest からビルトインへ渡す（無限再帰を避ける）
  const resolved = metroResolve(
    { ...context, resolveRequest: metroResolve },
    moduleName,
    platform
  );
  // RN の ScrollView 本体を下部タブ縮小つきに差し替える（シム自身は本物を読む）
  if (
    resolved.type === "sourceFile" &&
    resolved.filePath.endsWith(RN_SCROLL_VIEW_SUFFIX) &&
    context.originModulePath !== NAV_COMPACT_SCROLL_VIEW_SHIM
  ) {
    return { type: "sourceFile", filePath: NAV_COMPACT_SCROLL_VIEW_SHIM };
  }
  return resolved;
};

module.exports = config;
