import { createHashRouter } from "react-router-dom";
import { lazy, Suspense } from "react";
const GraphPage = lazy(() => import("./pages/GraphPage").then((m) => ({ default: m.GraphPage })));
const NarratorAnalyticsPage = lazy(() => import("./pages/NarratorAnalyticsPage").then((m) => ({ default: m.NarratorAnalyticsPage })));
import { AppLayout } from "./AppLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { NarratorsPage } from "./pages/NarratorsPage";
import { NarratorDetailsPage } from "./pages/NarratorDetailsPage";
import { ChaptersPage } from "./pages/ChaptersPage";
import { HadithsPage } from "./pages/HadithsPage";
import { HadithDetailPage } from "./pages/HadithDetailPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RouteErrorPage } from "./pages/RouteErrorPage";

/**
 * Public router: hash-based so every supported route works on GitHub Pages
 * without a server-side rewrite rule. Only read-only pages are registered.
 */
export const router = createHashRouter([
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "narrators", element: <NarratorsPage /> },
      { path: "narrators/:id", element: <NarratorDetailsPage /> },
      { path: "chapters", element: <ChaptersPage /> },
      { path: "hadiths", element: <HadithsPage /> },
      { path: "hadiths/:id", element: <HadithDetailPage /> },
      { path: "graph", element: <Suspense fallback="جار التحميل…"><GraphPage /></Suspense> },
      { path: "analytics/narrators", element: <Suspense fallback="جار التحميل…"><NarratorAnalyticsPage /></Suspense> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

export const PUBLIC_ROUTE_PATHS = [
  "/",
  "narrators",
  "narrators/:id",
  "chapters",
  "hadiths",
  "hadiths/:id",
  "graph",
  "analytics/narrators",
] as const;
