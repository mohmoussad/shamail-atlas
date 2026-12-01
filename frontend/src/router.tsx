import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "./AppLayout";
import { DashboardPage } from "./pages/DashboardPage";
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

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "narrators", element: <NarratorsPage /> },
      { path: "narrators/new", element: <NarratorFormPage /> },
      { path: "narrators/:id", element: <NarratorDetailsPage /> },
      { path: "narrators/:id/edit", element: <NarratorFormPage /> },
      { path: "chapters", element: <ChaptersPage /> },
      { path: "hadiths", element: <HadithsPage /> },
      { path: "hadiths/new", element: <HadithFormPage /> },
      { path: "hadiths/:id", element: <HadithDetailPage /> },
      { path: "hadiths/:id/edit", element: <HadithFormPage /> },
      { path: "data", element: <DataPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
