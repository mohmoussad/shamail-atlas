import React from "react";
import ReactDOM from "react-dom/client";
import { CacheProvider } from "@emotion/react";
import createCache from "@emotion/cache";
import rtlPlugin from "stylis-plugin-rtl";
import { prefixer } from "stylis";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { RouterProvider } from "react-router-dom";
import "@fontsource-variable/noto-sans-arabic/index.css";
import { theme } from "./theme";
import { AppDataProvider } from "./data/context";
import type { DataProvider } from "./data/types";

const rtlCache = createCache({
  key: "muirtl",
  stylisPlugins: [prefixer, rtlPlugin],
});

document.documentElement.setAttribute("dir", "rtl");
document.documentElement.setAttribute("lang", "ar");

function renderApp(
  provider: DataProvider,
  router: React.ComponentProps<typeof RouterProvider>["router"],
): void {
  ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
    <React.StrictMode>
      <CacheProvider value={rtlCache}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          <AppDataProvider provider={provider}>
            <RouterProvider router={router} />
          </AppDataProvider>
        </ThemeProvider>
      </CacheProvider>
    </React.StrictMode>,
  );
}

async function bootstrap(): Promise<void> {
  // __APP_MODE__ is replaced with a string literal at build time. Keeping the
  // branches explicit lets the public build drop every admin-only module.
  if (__APP_MODE__ === "public") {
    const [{ StaticDataProvider }, { router }] = await Promise.all([
      import("./data/staticProvider"),
      import("./routerPublic"),
    ]);
    renderApp(new StaticDataProvider(), router);
    return;
  }

  const [{ ApiDataProvider }, { router }] = await Promise.all([
    import("./data/apiProvider"),
    import("./routerAdmin"),
  ]);
  renderApp(new ApiDataProvider(), router);
}

bootstrap().catch((error: unknown) => {
  console.error(error);
  const root = document.getElementById("root");
  if (!root) return;
  const message = error instanceof Error ? error.message : String(error);
  root.textContent = `تعذر تهيئة التطبيق: ${message}`;
  root.setAttribute("dir", "rtl");
  root.style.padding = "2rem";
  root.style.fontFamily = '"Noto Sans Arabic Variable", sans-serif';
});
