import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import multer from 'multer';
import sharp from 'sharp';
import { config } from '../config';

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxUploadBytes,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Поддерживаются только изображения форматов PNG, JPG и WEBP'));
      return;
    }
    cb(null, true);
  },
});

export class UploadService {
  static async ensureUploadDir(): Promise<void> {
    await fs.mkdir(config.UPLOAD_DIR, { recursive: true });
  }

  /**
   * Валидирует, сжимает и сохраняет изображение в формате WEBP (макс. 1600x1200).
   */
  static async saveImage(buffer: Buffer, mimetype: string): Promise<{ imageUrl: string; filename: string }> {
    if (!ALLOWED_MIME_TYPES.has(mimetype)) {
      throw new Error('Недопустимый формат файла. Разрешены PNG, JPG и WEBP.');
    }

    await this.ensureUploadDir();

    const filename = `q_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.webp`;
    const outputPath = path.join(config.UPLOAD_DIR, filename);

    await sharp(buffer)
      .rotate() // Авто-поворот по EXIF
      .resize(1600, 1200, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 84 })
      .toFile(outputPath);

    return {
      imageUrl: `/uploads/${filename}`,
      filename,
    };
  }

  /**
   * Безопасное удаление загруженного файла по его URL (/uploads/<filename>).
   */
  static async deleteByUrl(imageUrl: string): Promise<void> {
    if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
    const filename = path.basename(imageUrl);
    if (!filename || filename.includes('..')) return;

    const fullPath = path.resolve(config.UPLOAD_DIR, filename);
    const resolvedDir = path.resolve(config.UPLOAD_DIR);
    if (!fullPath.startsWith(resolvedDir)) return;

    try {
      await fs.unlink(fullPath);
    } catch {
      // Файл уже отсутствует — игнорируем
    }
  }
}
