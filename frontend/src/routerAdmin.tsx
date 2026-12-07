import { createBrowserRouter } from "react-router-dom";
import { lazy, Suspense } from "react";
const GraphPage = lazy(() =>
  import("./pages/GraphPage").then((m) => ({ default: m.GraphPage })),
);
const NarratorAnalyticsPage = lazy(() =>
  import("./pages/NarratorAnalyticsPage").then((m) => ({
    default: m.NarratorAnalyticsPage,
  })),
);
import { AppLayout } from "./AppLayout";
import { DashboardPage } from "./pages/DashboardPage";
import { HomePage } from "./pages/HomePage";
import { MethodologyPage } from "./pages/MethodologyPage";
import { NarratorsPage } from "./pages/NarratorsPage";
import { NarratorFormPage } from "./pages/NarratorFormPage";
import { NarratorDetailsPage } from "./pages/NarratorDetailsPage";
import { ChaptersPage } from "./pages/ChaptersPage";
import { HadithsPage } from "./pages/HadithsPage";
import { HadithDetailPage } from "./pages/HadithDetailPage";
import { HadithFormPage } from "./pages/HadithFormPage";
import { DataPage } from "./pages/DataPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { RouteErrorPage } from "./pages/RouteErrorPage";

/**
 * Local admin router. Browser history is appropriate because the Express
 * server serves index.html for all SPA routes on localhost.
 */
export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "dashboard", element: <DashboardPage /> },
      { path: "methodology", element: <MethodologyPage /> },
      { path: "narrators", element: <NarratorsPage /> },
      { path: "narrators/new", element: <NarratorFormPage /> },
      { path: "narrators/:id", element: <NarratorDetailsPage /> },
      { path: "narrators/:id/edit", element: <NarratorFormPage /> },
      { path: "chapters", element: <ChaptersPage /> },
      { path: "hadiths", element: <HadithsPage /> },
      { path: "hadiths/new", element: <HadithFormPage /> },
      { path: "hadiths/:id", element: <HadithDetailPage /> },
      {
        path: "graph",
        element: (
          <Suspense fallback="جار التحميل…">
            <GraphPage />
          </Suspense>
        ),
      },
      {
        path: "analytics/narrators",
        element: (
          <Suspense fallback="جار التحميل…">
            <NarratorAnalyticsPage />
          </Suspense>
        ),
      },
      { path: "hadiths/:id/edit", element: <HadithFormPage /> },
      { path: "data", element: <DataPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);

export const ADMIN_ROUTE_PATHS = [
  "/",
  "dashboard",
  "methodology",
  "narrators",
  "narrators/new",
  "narrators/:id",
  "narrators/:id/edit",
  "chapters",
  "hadiths",
  "hadiths/new",
  "hadiths/:id",
  "graph",
  "analytics/narrators",
  "hadiths/:id/edit",
  "data",
] as const;

/** Routes that must never exist in the public deployment. */
export const ADMIN_ONLY_ROUTE_PATHS = [
  "narrators/new",
  "narrators/:id/edit",
  "hadiths/new",
  "hadiths/:id/edit",
  "data",
] as const;
