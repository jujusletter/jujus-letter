import { defineConfig } from "@apps-in-toss/web-framework/config";

// appName은 앱인토스 콘솔에 등록한 이름과 똑같아야 올라간다. 등록한 뒤에는 바꿀 수 없다.
export default defineConfig({
  appName: "jujus-letter",
  permissions: [],
  navigationBar: { withBackButton: true, withHomeButton: true, withTitle: true, theme: "light" },
  webView: { bounces: false, overScrollMode: "never" },
  webBundleDir: "dist",
});
