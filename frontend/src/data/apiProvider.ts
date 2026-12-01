import type { DataProvider, ReadProvider, WriteProvider } from "./types";
import { api, downloadExport } from "../api/client";

/**
 * Local admin provider. Every read and write goes through the Express API on
 * localhost; this provider is only constructed in admin mode.
 */
export class ApiDataProvider implements DataProvider {
  readonly mode = "admin" as const;

  readonly reads: ReadProvider = {
    listNarrators: () => api.listNarrators(),
    getNarrator: (id) => api.getNarrator(id),
    listChapters: () => api.listChapters(),
    getChapter: (id) => api.getChapter(id),
    listHadiths: () => api.listHadiths(),
    getHadith: (id) => api.getHadith(id),
    getStatistics: () => api.getStatistics(),
    getNarratorStatistics: (id) => api.getNarratorStatistics(id),
    getDuplicateNarrators: () => api.getDuplicateNarrators(),
  };

  readonly writes: WriteProvider = {
    createNarrator: (input) => api.createNarrator(input),
    updateNarrator: (id, input) => api.updateNarrator(id, input),
    deleteNarrator: (id) => api.deleteNarrator(id),

    createChapter: (input) => api.createChapter(input),
    updateChapter: (id, input) => api.updateChapter(id, input),
    deleteChapter: (id) => api.deleteChapter(id),

    createHadith: (input) => api.createHadith(input),
    updateHadith: (id, input) => api.updateHadith(id, input),
    deleteHadith: (id) => api.deleteHadith(id),

    validateImport: (dataset) => api.validateImport(dataset),
    importDataset: (dataset) => api.importDataset(dataset),

    createBackup: () => api.createBackup(),
    listBackups: () => api.listBackups(),
    restoreBackup: (file) => api.restoreBackup(file),
    exportData: (target) => downloadExport(target),
  };
}
