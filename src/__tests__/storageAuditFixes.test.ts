import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { validateAndSanitizeImportedData } from '../utils/excelValidator';
import { getClearDataSummaries } from '../utils/dataReset';
import {
  saveImageToDB,
  loadImageFromDB,
  deleteImageFromDB,
  resetImageDBConnection,
} from '../utils/imageDB';
import { useCocurricularStore } from '../stores/useCocurricularStore';
import { useStudentsStore } from '../stores/useStudentsStore';
import { useNilaiStore } from '../stores/useNilaiStore';
import { useFormativeStore } from '../stores/useFormativeStore';
import { useExtracurricularStore } from '../stores/useExtracurricularStore';
import { useAttendanceStore } from '../stores/useAttendanceStore';
import { useNotesStore } from '../stores/useNotesStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { useCurriculumStore } from '../stores/useCurriculumStore';
import { useUiStore } from '../stores/useUiStore';
import { initialSettings, defaultSubjects } from '../constants';

describe('Storage Audit Fixes', () => {
  describe('1. Excel restore preserves manualHighest / manualLowest flags', () => {
    it('restores original manualHighest and manualLowest flags without forcing manual status on automatic descriptions', () => {
      const sampleSubjects = [
        { id: 'MTK', label: 'MTK', fullName: 'Matematika', active: true },
      ];

      const importedPayload = {
        settings: {
          ...initialSettings,
          nama_kelas: '6A',
          semester: 'Ganjil',
        },
        subjects: sampleSubjects,
        extracurriculars: [],
        students: [
          { id: 's1', namaLengkap: 'Siswa Otomatis' },
          { id: 's2', namaLengkap: 'Siswa Campuran' },
          { id: 's3', namaLengkap: 'Siswa Kosong Manual' },
        ],
        grades: [
          {
            studentId: 's1',
            detailedGrades: {
              MTK: {
                slm: [{ id: 'slm1', name: 'Bilangan', scores: [80, 95] }],
                sts: 85,
                sas: 90,
                descriptions: {
                  highest: 'Auto tertinggi',
                  lowest: 'Auto terendah',
                  manualHighest: false,
                  manualLowest: false,
                },
              },
            },
            finalGrades: { MTK: 88 },
          },
          {
            studentId: 's2',
            detailedGrades: {
              MTK: {
                slm: [{ id: 'slm1', name: 'Bilangan', scores: [75, 92] }],
                sts: 80,
                sas: 88,
                descriptions: {
                  highest: 'Diedit guru manual',
                  lowest: 'Auto terendah',
                  manualHighest: true,
                  manualLowest: false,
                },
              },
            },
            finalGrades: { MTK: 84 },
          },
          {
            studentId: 's3',
            detailedGrades: {
              MTK: {
                slm: [{ id: 'slm1', name: 'Bilangan', scores: [82, 89] }],
                sts: 84,
                sas: 86,
                descriptions: {
                  highest: '',
                  lowest: '',
                  manualHighest: true,
                  manualLowest: false,
                },
              },
            },
            finalGrades: { MTK: 85 },
          },
        ],
        attendance: [],
        notes: {},
        cocurricularData: {},
        studentExtracurriculars: [],
        formativeJournal: {},
        learningObjectives: {},
      };

      const { sanitized } = validateAndSanitizeImportedData(importedPayload, sampleSubjects);

      const g1 = sanitized.grades.find((g: any) => g.studentId === 's1')?.detailedGrades?.MTK?.descriptions;
      expect(g1).toEqual({
        highest: 'Auto tertinggi',
        lowest: 'Auto terendah',
        manualHighest: false,
        manualLowest: false,
      });

      const g2 = sanitized.grades.find((g: any) => g.studentId === 's2')?.detailedGrades?.MTK?.descriptions;
      expect(g2).toEqual({
        highest: 'Diedit guru manual',
        lowest: 'Auto terendah',
        manualHighest: true,
        manualLowest: false,
      });

      const g3 = sanitized.grades.find((g: any) => g.studentId === 's3')?.detailedGrades?.MTK?.descriptions;
      expect(g3).toEqual({
        highest: '',
        lowest: '',
        manualHighest: true,
        manualLowest: false,
      });
    });
  });

  describe('2. Class name pending flush & global confirmation wiring', () => {
    it('wires Settings class name flush on unmount, tab switch, and Export/Exit without wiping grades before confirmation', () => {
      const settingsLogicText = readFileSync(
        resolve(process.cwd(), 'src/components/Settings/useSettingsPageLogic.ts'),
        'utf-8'
      );
      expect(settingsLogicText).toContain("registerPendingFlush('settings:nama_kelas'");
      expect(settingsLogicText).toContain('flushPendingClassNameRef.current()');
      expect(settingsLogicText).toContain('setPendingClassLevelChange');

      const appText = readFileSync(resolve(process.cwd(), 'src/App.tsx'), 'utf-8');
      expect(appText).toContain('ClassChangeConfirmationModal');
      expect(appText).toContain('pendingClassLevelChange');
      expect(appText).toContain('if (useUiStore.getState().pendingClassLevelChange)');

      useUiStore.getState().setPendingClassLevelChange({
        newClassName: '5A',
        oldClassName: '6A',
        oldGradeNumber: 6,
        newGradeNumber: 5,
      });
      expect(useUiStore.getState().pendingClassLevelChange?.newGradeNumber).toBe(5);
      useUiStore.getState().setPendingClassLevelChange(null);
      expect(useUiStore.getState().pendingClassLevelChange).toBeNull();
    });
  });

  describe('3. imageDB singleton lifecycle & transaction.oncomplete durability', () => {
    const originalIndexedDB = (globalThis as any).indexedDB;

    afterEach(async () => {
      await resetImageDBConnection();
      (globalThis as any).indexedDB = originalIndexedDB;
    });

    it('reuses a single DB connection, awaits transaction.oncomplete on writes/deletes, and resets on versionchange', async () => {
      let openCount = 0;
      const storeMap = new Map<string, Blob>();
      const activeDbs: any[] = [];
      let deferWriteCommit: (() => void) | null = null;

      const fakeIndexedDB = {
        open: () => {
          openCount++;
          const dbObj: any = {
            closed: false,
            objectStoreNames: { contains: () => true },
            onversionchange: null,
            onclose: null,
            close: () => {
              dbObj.closed = true;
              if (dbObj.onclose) dbObj.onclose();
            },
            transaction: (_stores: string[], mode: IDBTransactionMode) => {
              if (dbObj.closed) {
                throw new Error('InvalidStateError: connection is closing');
              }
              const tx: any = {
                error: null,
                oncomplete: null,
                onerror: null,
                onabort: null,
                objectStore: () => ({
                  put: (blob: Blob, key: string) => {
                    const req: any = { error: null, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      storeMap.set(key, blob);
                      if (req.onsuccess) req.onsuccess();
                      if (deferWriteCommit) {
                        const trigger = deferWriteCommit;
                        // Defer tx.oncomplete until test explicitly triggers commit
                        deferWriteCommit = () => {
                          deferWriteCommit = null;
                          if (tx.oncomplete) tx.oncomplete();
                        };
                        trigger();
                      } else if (tx.oncomplete) {
                        tx.oncomplete();
                      }
                    });
                    return req;
                  },
                  get: (key: string) => {
                    const req: any = { result: undefined, error: null, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      req.result = storeMap.get(key);
                      if (req.onsuccess) req.onsuccess();
                      if (tx.oncomplete) tx.oncomplete();
                    });
                    return req;
                  },
                  delete: (key: string) => {
                    const req: any = { error: null, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      storeMap.delete(key);
                      if (req.onsuccess) req.onsuccess();
                      if (tx.oncomplete) tx.oncomplete();
                    });
                    return req;
                  },
                  getAllKeys: () => {
                    const req: any = { result: [], error: null, onsuccess: null, onerror: null };
                    queueMicrotask(() => {
                      req.result = Array.from(storeMap.keys());
                      if (req.onsuccess) req.onsuccess();
                      if (tx.oncomplete) tx.oncomplete();
                    });
                    return req;
                  },
                }),
              };
              void mode;
              return tx;
            },
          };
          activeDbs.push(dbObj);

          const openReq: any = {
            result: dbObj,
            error: null,
            onerror: null,
            onblocked: null,
            onsuccess: null,
            onupgradeneeded: null,
          };
          queueMicrotask(() => {
            if (openReq.onsuccess) openReq.onsuccess();
          });
          return openReq;
        },
      };

      (globalThis as any).indexedDB = fakeIndexedDB;

      // Defer write commit so we can assert saveImageToDB does NOT resolve on request.onsuccess alone
      let requestSucceeded = false;
      let resolveRequestSuccess!: () => void;
      const requestSuccessPromise = new Promise<void>((resolve) => {
        resolveRequestSuccess = resolve;
      });
      deferWriteCommit = () => {
        requestSucceeded = true;
        resolveRequestSuccess();
      };

      const sampleBlob = new Blob(['test'], { type: 'text/plain' });
      let saveSettled = false;
      const savePromise = saveImageToDB('logo_sekolah', sampleBlob).then(() => {
        saveSettled = true;
      });

      await requestSuccessPromise;
      await Promise.resolve();
      expect(requestSucceeded).toBe(true);
      expect(saveSettled).toBe(false);

      // Now commit the transaction
      deferWriteCommit!();
      await savePromise;
      expect(saveSettled).toBe(true);

      // Subsequent load & delete reuse the same cached connection (openCount stays 1)
      const loaded = await loadImageFromDB('logo_sekolah');
      expect(loaded).toBe(sampleBlob);
      await deleteImageFromDB('logo_sekolah');
      expect(await loadImageFromDB('logo_sekolah')).toBeUndefined();
      expect(openCount).toBe(1);

      // Simulate versionchange from another tab -> closes DB and forces clean reopen next call
      activeDbs[0].onversionchange();
      expect(activeDbs[0].closed).toBe(true);

      await saveImageToDB('logo_dinas', sampleBlob);
      expect(openCount).toBe(2);
    });
  });

  describe('4. Selective Reset summary counts cocurricular manual descriptions accurately', () => {
    beforeEach(() => {
      useStudentsStore.getState().setStudents([{ id: 's1', namaLengkap: 'Siswa 1' }]);
      useNilaiStore.getState().setGrades([]);
      useFormativeStore.getState().setFormativeJournal({});
      useExtracurricularStore.getState().setStudentExtracurriculars([]);
      useAttendanceStore.getState().setAttendance([]);
      useNotesStore.getState().setNotes({});
      useSettingsStore.getState().setSettings({ ...initialSettings });
      useSettingsStore.getState().setSubjects([...defaultSubjects]);
      useCurriculumStore.getState().setLearningObjectives({});
    });

    it('counts dimensionRatings.manualDescription, top-level manualDescription, and customDescription while ignoring empty or dash entries', () => {
      useCocurricularStore.getState().setCocurricularData({
        // 1. Only dimensionRatings.manualDescription
        s1: { dimensionRatings: { manualDescription: 'Catatan kokurikuler manual' } },
        // 2. Only top-level manualDescription
        s2: { dimensionRatings: {}, manualDescription: 'Catatan manual tingkat atas' },
        // 3. Only legacy customDescription
        s3: { customDescription: 'Catatan kustom lama' },
        // 4. Empty / dash placeholder should NOT count
        s4: { dimensionRatings: { keimanan: '-', manualDescription: '   ' }, manualDescription: '' },
      });

      const summaries = getClearDataSummaries();
      expect(summaries.cocurricular.count).toBe(3);
      expect(summaries.cocurricular.detailText).toBe('3 data kokurikuler');
    });
  });
});
