import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const imagesDir = path.resolve(__dirname, '../assets/images');

async function optimize() {
  const files = await fs.readdir(imagesDir);
  const jpgFiles = files.filter((f) => f.endsWith('.jpg') && !f.includes('-thumb') && !f.includes('-card'));

  console.log(`총 ${jpgFiles.length}개 이미지 최적화 시작...`);

  for (const file of jpgFiles) {
    const baseName = path.basename(file, '.jpg');
    const inputPath = path.join(imagesDir, file);
    const inputBuffer = await fs.readFile(inputPath);

    // 1. Full-size WebP (최대 가로 1080px)
    const fullWebpPath = path.join(imagesDir, `${baseName}.webp`);
    await sharp(inputBuffer)
      .resize(1080, null, { withoutEnlargement: true })
      .webp({ quality: 80, effort: 6 })
      .toFile(fullWebpPath);

    // 2. Card WebP (카테고리 카드용, 480x300)
    const cardWebpPath = path.join(imagesDir, `${baseName}-card.webp`);
    await sharp(inputBuffer)
      .resize(480, 300, { fit: 'cover' })
      .webp({ quality: 80, effort: 6 })
      .toFile(cardWebpPath);

    // 3. Thumb WebP (글 목록 행용, 176x128)
    const thumbWebpPath = path.join(imagesDir, `${baseName}-thumb.webp`);
    await sharp(inputBuffer)
      .resize(176, 128, { fit: 'cover' })
      .webp({ quality: 80, effort: 6 })
      .toFile(thumbWebpPath);

    // 4. 원본 JPG 고압축 재인코딩 (최대 1080px, mozjpeg quality: 75)
    await sharp(inputBuffer)
      .resize(1080, null, { withoutEnlargement: true })
      .jpeg({ quality: 75, mozjpeg: true })
      .toFile(inputPath);

    const sWebp = (await fs.stat(fullWebpPath)).size;
    const sCard = (await fs.stat(cardWebpPath)).size;
    const sThumb = (await fs.stat(thumbWebpPath)).size;
    const sJpg = (await fs.stat(inputPath)).size;

    console.log(`✓ ${file} -> webp:${Math.round(sWebp/1024)}KB, card:${Math.round(sCard/1024)}KB, thumb:${Math.round(sThumb/1024)}KB, jpg:${Math.round(sJpg/1024)}KB`);
  }

  console.log('이미지 최적화 완료!');
}

optimize().catch((err) => {
  console.error(err);
  process.exit(1);
});
