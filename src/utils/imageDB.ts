let dbPromise: Promise<IDBDatabase> | null = null;

export const resetImageDBConnection = async (): Promise<void> => {
    if (!dbPromise) return;
    const current = dbPromise;
    dbPromise = null;
    try {
        const db = await current;
        db.close();
    } catch {
        // Ignore failed connection during reset
    }
};

const initDB = (): Promise<IDBDatabase> => {
    if (dbPromise) return dbPromise;

    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            dbPromise = null;
            reject(new Error('IndexedDB is not available'));
            return;
        }

        let request: IDBOpenDBRequest;
        try {
            request = indexedDB.open('RKT_ImagesDB', 1);
        } catch (err) {
            dbPromise = null;
            reject(err);
            return;
        }

        request.onerror = () => {
            dbPromise = null;
            reject(request.error);
        };

        request.onblocked = () => {
            dbPromise = null;
            reject(new Error('IndexedDB open request was blocked'));
        };

        request.onupgradeneeded = (e: IDBVersionChangeEvent) => {
            const db = (e.target as IDBOpenDBRequest).result;
            if (!db.objectStoreNames.contains('images')) {
                db.createObjectStore('images');
            }
        };

        request.onsuccess = () => {
            const db = request.result;
            db.onversionchange = () => {
                dbPromise = null;
                db.close();
            };
            db.onclose = () => {
                dbPromise = null;
            };
            resolve(db);
        };
    });

    return dbPromise;
};

const openImagesTransaction = async (mode: IDBTransactionMode): Promise<IDBTransaction> => {
    const db = await initDB();
    try {
        return db.transaction(['images'], mode);
    } catch {
        // Connection may have been closed externally; clear cache and retry once
        dbPromise = null;
        const freshDb = await initDB();
        return freshDb.transaction(['images'], mode);
    }
};

export const saveImageToDB = async (key: string, blob: Blob): Promise<void> => {
    const transaction = await openImagesTransaction('readwrite');
    return new Promise((resolve, reject) => {
        let settled = false;
        const fail = (err: unknown) => {
            if (settled) return;
            settled = true;
            reject(err ?? new Error('Failed to save image to IndexedDB'));
        };

        transaction.oncomplete = () => {
            if (settled) return;
            settled = true;
            resolve();
        };
        transaction.onerror = () => fail(transaction.error);
        transaction.onabort = () => fail(transaction.error ?? new Error('IndexedDB transaction aborted'));

        const store = transaction.objectStore('images');
        const request = store.put(blob, key);
        request.onerror = () => fail(request.error);
    });
};

export const loadImageFromDB = async (key: string): Promise<Blob | undefined> => {
    const transaction = await openImagesTransaction('readonly');
    return new Promise((resolve, reject) => {
        let settled = false;
        const fail = (err: unknown) => {
            if (settled) return;
            settled = true;
            reject(err ?? new Error('Failed to load image from IndexedDB'));
        };

        transaction.onerror = () => fail(transaction.error);
        transaction.onabort = () => fail(transaction.error ?? new Error('IndexedDB transaction aborted'));

        const store = transaction.objectStore('images');
        const request = store.get(key);
        request.onsuccess = () => {
            if (settled) return;
            settled = true;
            resolve(request.result as Blob | undefined);
        };
        request.onerror = () => fail(request.error);
    });
};

export const deleteImageFromDB = async (key: string): Promise<void> => {
    const transaction = await openImagesTransaction('readwrite');
    return new Promise((resolve, reject) => {
        let settled = false;
        const fail = (err: unknown) => {
            if (settled) return;
            settled = true;
            reject(err ?? new Error('Failed to delete image from IndexedDB'));
        };

        transaction.oncomplete = () => {
            if (settled) return;
            settled = true;
            resolve();
        };
        transaction.onerror = () => fail(transaction.error);
        transaction.onabort = () => fail(transaction.error ?? new Error('IndexedDB transaction aborted'));

        const store = transaction.objectStore('images');
        const request = store.delete(key);
        request.onerror = () => fail(request.error);
    });
};

const listAllImageKeys = async (): Promise<string[]> => {
    const transaction = await openImagesTransaction('readonly');
    return new Promise((resolve, reject) => {
        let settled = false;
        const fail = (err: unknown) => {
            if (settled) return;
            settled = true;
            reject(err ?? new Error('Failed to list image keys from IndexedDB'));
        };

        transaction.onerror = () => fail(transaction.error);
        transaction.onabort = () => fail(transaction.error ?? new Error('IndexedDB transaction aborted'));

        const store = transaction.objectStore('images');
        const request = store.getAllKeys();
        request.onsuccess = () => {
            if (settled) return;
            settled = true;
            resolve((request.result || []).map((k) => String(k)));
        };
        request.onerror = () => fail(request.error);
    });
};

export const processAndCompressImage = (file: Blob, maxWidth: number, maxHeight: number, quality = 0.8): Promise<Blob> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = (event.target?.result as string) || '';
            img.onload = () => {
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
                if (height > maxHeight) {
                    width = Math.round((width * maxHeight) / height);
                    height = maxHeight;
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('Canvas context not available'));
                    return;
                }
                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob((blob) => {
                    if (blob) resolve(blob);
                    else reject(new Error('Failed to encode image blob'));
                }, 'image/webp', quality);
            };
            img.onerror = (e) => reject(e);
        };
        reader.onerror = (e) => reject(e);
    });
};

export const processAndCropImage3x4 = (file: Blob, targetWidth = 354, targetHeight = 472, quality = 0.9): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = (event.target?.result as string) || '';
            img.onload = () => {
                const sourceWidth = img.width;
                const sourceHeight = img.height;
                
                const targetRatio = targetWidth / targetHeight;
                const sourceRatio = sourceWidth / sourceHeight;
                
                let cropWidth = sourceWidth;
                let cropHeight = sourceHeight;
                let offsetX = 0;
                let offsetY = 0;
                
                if (sourceRatio > targetRatio) {
                    cropWidth = sourceHeight * targetRatio;
                    offsetX = (sourceWidth - cropWidth) / 2;
                } else {
                    cropHeight = sourceWidth / targetRatio;
                    offsetY = (sourceHeight - cropHeight) / 2;
                }
                
                const canvas = document.createElement('canvas');
                canvas.width = targetWidth;
                canvas.height = targetHeight;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    reject(new Error('Canvas context not available'));
                    return;
                }
                
                ctx.drawImage(img, offsetX, offsetY, cropWidth, cropHeight, 0, 0, targetWidth, targetHeight);
                
                const dataUrl = canvas.toDataURL('image/webp', quality);
                resolve(dataUrl);
            };
            img.onerror = (e) => reject(e);
        };
        reader.onerror = (e) => reject(e);
    });
};

export const IMAGE_KEYS = [
    'logo_sekolah', 'logo_dinas', 'logo_cover', 
    'piagam_background', 'ttd_kepala_sekolah', 'ttd_wali_kelas'
];

const STUDENT_PHOTO_PREFIX = 'student_photo_';

const getStudentPhotoKey = (studentId: string): string =>
    `${STUDENT_PHOTO_PREFIX}${studentId}`;

export const loadAllImagesFromDB = async (): Promise<Record<string, string>> => {
    const images: Record<string, string> = {};
    for (const key of IMAGE_KEYS) {
        try {
            const blob = await loadImageFromDB(key);
            if (blob) {
                images[key] = URL.createObjectURL(blob);
            }
        } catch (e) {
            console.error(`Failed to load image ${key} from DB`, e);
        }
    }
    return images;
};

export const loadAllStudentPhotosFromDB = async (validStudentIds?: Set<string>): Promise<Record<string, string>> => {
    const photoUrls: Record<string, string> = {};
    try {
        const keys = await listAllImageKeys();
        const studentKeys = keys.filter((k) => k.startsWith(STUDENT_PHOTO_PREFIX));
        await Promise.all(
            studentKeys.map(async (key) => {
                const studentId = key.slice(STUDENT_PHOTO_PREFIX.length);
                if (!studentId || (validStudentIds && !validStudentIds.has(studentId))) return;
                try {
                    const blob = await loadImageFromDB(key);
                    if (blob) {
                        photoUrls[studentId] = URL.createObjectURL(blob);
                    }
                } catch (err) {
                    console.error(`Failed to load student photo ${key} from DB`, err);
                }
            })
        );
    } catch (e) {
        console.error('Failed to list student photos from DB', e);
    }
    return photoUrls;
};

export const cleanupUnusedStudentPhotosInDB = async (validStudentIds: Set<string>): Promise<void> => {
    try {
        const keys = await listAllImageKeys();
        const orphanKeys = keys.filter((key) => {
            if (!key.startsWith(STUDENT_PHOTO_PREFIX)) return false;
            const studentId = key.slice(STUDENT_PHOTO_PREFIX.length);
            return !studentId || !validStudentIds.has(studentId);
        });
        if (orphanKeys.length > 0) {
            await Promise.all(orphanKeys.map((key) => deleteImageFromDB(key)));
        }
    } catch (e) {
        console.error('Failed to cleanup orphaned student photos in DB', e);
    }
};

export const saveStudentPhotoBlob = async (studentId: string, blob: Blob): Promise<string> => {
    const key = getStudentPhotoKey(studentId);
    await saveImageToDB(key, blob);
    return URL.createObjectURL(blob);
};

export const deleteStudentPhotoFromDB = async (studentId: string): Promise<void> => {
    try {
        await deleteImageFromDB(getStudentPhotoKey(studentId));
    } catch (e) {
        console.error(`Failed to delete student photo for ${studentId}`, e);
    }
};

export const convertDataUrlToWebPBlob = async (
    dataUrl: string,
    maxWidth = 354,
    maxHeight = 472,
    quality = 0.9
): Promise<Blob> => {
    let rawBlob: Blob;
    try {
        rawBlob = dataURLToBlob(dataUrl);
    } catch {
        const resp = await fetch(dataUrl);
        rawBlob = await resp.blob();
    }
    try {
        return await processAndCompressImage(rawBlob, maxWidth, maxHeight, quality);
    } catch {
        return rawBlob;
    }
};

export const loadStudentPhotoDataURL = async (studentId: string): Promise<string | null> => {
    try {
        const blob = await loadImageFromDB(getStudentPhotoKey(studentId));
        if (!blob) return null;
        return await blobToDataURL(blob);
    } catch (e) {
        console.error(`Failed to read student photo DataURL for ${studentId}`, e);
        return null;
    }
};

export const getImageDimensions = (key: string) => {
    switch (key) {
        case 'logo_sekolah':
        case 'logo_dinas':
        case 'logo_cover':
            return { width: 300, height: 300 };
        case 'piagam_background':
            return { width: 1200, height: 1600 };
        case 'ttd_kepala_sekolah':
        case 'ttd_wali_kelas':
            return { width: 400, height: 200 };
        default:
            return { width: 800, height: 800 };
    }
};

export const blobToDataURL = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
};

export const dataURLToBlob = (dataURL: string): Blob => {
    const parts = dataURL.split(',');
    const mime = parts[0].match(/:(.*?);/)?.[1] || 'image/png';
    const isBase64 = parts[0].includes('base64');
    if (isBase64) {
        const bstr = atob(parts[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
        }
        return new Blob([u8arr], { type: mime });
    } else {
        const decoded = decodeURIComponent(parts[1]);
        return new Blob([decoded], { type: mime });
    }
};


