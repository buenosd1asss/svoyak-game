import { Router } from 'express';
import { uploadMiddleware, UploadService } from '../services/UploadService';

export const uploadsRouter = Router();

uploadsRouter.post('/image', (req, res, next) => {
  uploadMiddleware.single('image')(req, res, async (err: any) => {
    if (err) {
      res.status(400).json({
        error: err.code === 'LIMIT_FILE_SIZE'
          ? 'Размер файла превышает допустимый лимит'
          : err.message || 'Ошибка загрузки файла',
      });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: 'Файл изображения не передан' });
      return;
    }

    try {
      const saved = await UploadService.saveImage(req.file.buffer, req.file.mimetype);
      res.status(201).json(saved);
    } catch (saveErr: any) {
      res.status(400).json({ error: saveErr.message || 'Не удалось обработать изображение' });
    }
  });
});

uploadsRouter.delete('/image', async (req, res, next) => {
  try {
    const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl : '';
    if (!imageUrl) {
      res.status(400).json({ error: 'Укажите imageUrl для удаления' });
      return;
    }
    await UploadService.deleteByUrl(imageUrl);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});
