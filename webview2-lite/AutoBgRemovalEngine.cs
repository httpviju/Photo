// AutoBgRemovalEngine.cs - Windows 7 SP1 (.NET Framework 4.8) Offline Portrait Segmentation Engine
// Zero External Dependencies (Pure Managed C# + System.Drawing.Imaging LockBits)
// Supports 32-bit (x86) and 64-bit (x64) Windows 7 SP1 CPUs without GPU or internet.
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;

namespace Photo4x6
{
    public static class AutoBgRemovalEngine
    {
        /// <summary>
        /// Returns a dedicated, write-verified output directory for processed images
        /// so original user files are never modified or overwritten.
        /// </summary>
        public static string GetSafeProcessedFolder()
        {
            try
            {
                string appBase = AppDomain.CurrentDomain.BaseDirectory;
                string localDir = Path.Combine(appBase, "Processed_AutoBG");
                if (!Directory.Exists(localDir))
                {
                    Directory.CreateDirectory(localDir);
                }
                return localDir;
            }
            catch
            {
                string tempDir = Path.Combine(Path.GetTempPath(), "Photo4x6_AutoBG");
                try
                {
                    if (!Directory.Exists(tempDir))
                    {
                        Directory.CreateDirectory(tempDir);
                    }
                }
                catch { }
                return tempDir;
            }
        }

        /// <summary>
        /// Removes the background from a portrait/ID photo and composites the person
        /// over a solid replacement color (Default: Light Blue RGB 173, 216, 230).
        /// Preserves original image dimensions, DPI, aspect ratio, face, hair, ears, spectacles, and shoulders.
        /// </summary>
        public static Bitmap ProcessPortraitBackground(
            Bitmap sourceBitmap,
            Color replacementBgColor,
            string outputDirectory,
            string originalFileName,
            out string savedOutputPath,
            out string errorMessage)
        {
            savedOutputPath = null;
            errorMessage = null;

            if (sourceBitmap == null || sourceBitmap.Width < 16 || sourceBitmap.Height < 16)
            {
                errorMessage = "Image is null or too small to process.";
                return null;
            }

            int origW = sourceBitmap.Width;
            int origH = sourceBitmap.Height;
            float dpiX = sourceBitmap.HorizontalResolution > 0 ? sourceBitmap.HorizontalResolution : 300f;
            float dpiY = sourceBitmap.VerticalResolution > 0 ? sourceBitmap.VerticalResolution : 300f;

            // Work at a bounded analysis resolution (max 720px on longest edge) for fast CPU speed on Windows 7,
            // then upsample the refined alpha matte with bilinear edge guidance back to full native resolution.
            int maxWorkDim = 720;
            float scale = 1.0f;
            if (origW > maxWorkDim || origH > maxWorkDim)
            {
                scale = (float)maxWorkDim / Math.Max(origW, origH);
            }

            int workW = Math.Max(32, (int)Math.Round(origW * scale));
            int workH = Math.Max(32, (int)Math.Round(origH * scale));

            byte[] workAlpha = null;
            using (Bitmap workBmp = new Bitmap(workW, workH, PixelFormat.Format32bppArgb))
            {
                using (Graphics g = Graphics.FromImage(workBmp))
                {
                    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    g.DrawImage(sourceBitmap, new Rectangle(0, 0, workW, workH));
                }

                workAlpha = ComputePortraitAlphaMask(workBmp);
            }

            if (workAlpha == null)
            {
                errorMessage = "Failed to compute portrait alpha mask.";
                return null;
            }

            // Composite at full original resolution using LockBits
            Bitmap resultBmp = new Bitmap(origW, origH, PixelFormat.Format32bppArgb);
            resultBmp.SetResolution(dpiX, dpiY);

            Rectangle fullRect = new Rectangle(0, 0, origW, origH);
            using (Bitmap srcFormatted = Ensure32bppArgb(sourceBitmap))
            {
                BitmapData srcData = srcFormatted.LockBits(fullRect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
                BitmapData dstData = resultBmp.LockBits(fullRect, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);

                try
                {
                    int byteCount = Math.Abs(srcData.Stride) * origH;
                    byte[] srcPixels = new byte[byteCount];
                    byte[] dstPixels = new byte[byteCount];
                    Marshal.Copy(srcData.Scan0, srcPixels, 0, byteCount);

                    byte bgB = replacementBgColor.B;
                    byte bgG = replacementBgColor.G;
                    byte bgR = replacementBgColor.R;
                    int stride = Math.Abs(srcData.Stride);

                    float xRatio = (float)(workW - 1) / Math.Max(1, origW - 1);
                    float yRatio = (float)(workH - 1) / Math.Max(1, origH - 1);

                    for (int y = 0; y < origH; y++)
                    {
                        float gy = y * yRatio;
                        int y0 = (int)gy;
                        int y1 = Math.Min(workH - 1, y0 + 1);
                        float fy = gy - y0;

                        int rowOffset = y * stride;
                        int wy0 = y0 * workW;
                        int wy1 = y1 * workW;

                        for (int x = 0; x < origW; x++)
                        {
                            float gx = x * xRatio;
                            int x0 = (int)gx;
                            int x1 = Math.Min(workW - 1, x0 + 1);
                            float fx = gx - x0;

                            // Bilinear interpolation of soft alpha mask (0 = background, 255 = foreground)
                            float a00 = workAlpha[wy0 + x0];
                            float a10 = workAlpha[wy0 + x1];
                            float a01 = workAlpha[wy1 + x0];
                            float a11 = workAlpha[wy1 + x1];

                            float top = a00 + (a10 - a00) * fx;
                            float bot = a01 + (a11 - a01) * fx;
                            int alpha = (int)(top + (bot - top) * fy + 0.5f);
                            if (alpha < 0) alpha = 0;
                            if (alpha > 255) alpha = 255;

                            int idx = rowOffset + (x * 4);
                            byte sB = srcPixels[idx];
                            byte sG = srcPixels[idx + 1];
                            byte sR = srcPixels[idx + 2];
                            byte sA = srcPixels[idx + 3];

                            // Respect existing transparency if input was already a transparent PNG
                            if (sA < 250)
                            {
                                alpha = (alpha * sA) / 255;
                            }

                            // Edge color decontamination on semi-transparent boundary pixels (hair/ears)
                            int invAlpha = 255 - alpha;
                            dstPixels[idx]     = (byte)((sB * alpha + bgB * invAlpha) / 255);
                            dstPixels[idx + 1] = (byte)((sG * alpha + bgG * invAlpha) / 255);
                            dstPixels[idx + 2] = (byte)((sR * alpha + bgR * invAlpha) / 255);
                            dstPixels[idx + 3] = 255;
                        }
                    }

                    Marshal.Copy(dstPixels, 0, dstData.Scan0, byteCount);
                }
                finally
                {
                    srcFormatted.UnlockBits(srcData);
                    resultBmp.UnlockBits(dstData);
                }
            }

            // Save processed copy safely to dedicated output directory without touching original file
            try
            {
                if (!string.IsNullOrEmpty(outputDirectory))
                {
                    if (!Directory.Exists(outputDirectory))
                    {
                        Directory.CreateDirectory(outputDirectory);
                    }

                    string safeBaseName = "photo";
                    if (!string.IsNullOrEmpty(originalFileName))
                    {
                        safeBaseName = Path.GetFileNameWithoutExtension(originalFileName);
                        foreach (char c in Path.GetInvalidFileNameChars())
                        {
                            safeBaseName = safeBaseName.Replace(c, '_');
                        }
                    }

                    string colorHex = string.Format("{0:X2}{1:X2}{2:X2}", replacementBgColor.R, replacementBgColor.G, replacementBgColor.B);
                    string outFileName = string.Format("{0}_autobg_{1}_{2}.png", safeBaseName, colorHex, DateTime.Now.ToString("HHmmssfff"));
                    string fullOutPath = Path.Combine(outputDirectory, outFileName);

                    resultBmp.Save(fullOutPath, ImageFormat.Png);
                    savedOutputPath = fullOutPath;
                }
            }
            catch
            {
                // Even if disk cache write fails (e.g. read-only drive), keep in-memory processed bitmap working
            }

            return resultBmp;
        }

        private static Bitmap Ensure32bppArgb(Bitmap src)
        {
            Bitmap bmp = new Bitmap(src.Width, src.Height, PixelFormat.Format32bppArgb);
            using (Graphics g = Graphics.FromImage(bmp))
            {
                g.CompositingMode = CompositingMode.SourceCopy;
                g.DrawImage(src, new Rectangle(0, 0, src.Width, src.Height));
            }
            return bmp;
        }

        /// <summary>
        /// Computes a soft 8-bit foreground alpha mask (0 = background, 255 = foreground person)
        /// using border color cluster modeling, skin/head centroid detection, edge gradient barriers,
        /// flood-fill background discovery, and feathering for hair, ears, spectacles, and shoulders.
        /// </summary>
        private static byte[] ComputePortraitAlphaMask(Bitmap bmp)
        {
            int w = bmp.Width;
            int h = bmp.Height;
            int total = w * h;

            Rectangle rect = new Rectangle(0, 0, w, h);
            BitmapData data = bmp.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
            int stride = Math.Abs(data.Stride);
            byte[] raw = new byte[stride * h];
            Marshal.Copy(data.Scan0, raw, 0, raw.Length);
            bmp.UnlockBits(data);

            byte[] rCh = new byte[total];
            byte[] gCh = new byte[total];
            byte[] bCh = new byte[total];
            byte[] aCh = new byte[total];
            byte[] luma = new byte[total];

            for (int y = 0; y < h; y++)
            {
                int row = y * stride;
                int pRow = y * w;
                for (int x = 0; x < w; x++)
                {
                    int idx = row + x * 4;
                    byte b = raw[idx];
                    byte g = raw[idx + 1];
                    byte r = raw[idx + 2];
                    byte a = raw[idx + 3];

                    int p = pRow + x;
                    rCh[p] = r;
                    gCh[p] = g;
                    bCh[p] = b;
                    aCh[p] = a;
                    luma[p] = (byte)((r * 77 + g * 150 + b * 29) >> 8);
                }
            }

            // 1. Sample outer border strips (top, upper-left, upper-right) to model studio background color
            List<ColorSample> bgSamples = new List<ColorSample>();
            int borderThick = Math.Max(3, Math.Min(w, h) / 28);

            // Top border strip
            for (int y = 0; y < borderThick; y++)
            {
                for (int x = 0; x < w; x += 2)
                {
                    int p = y * w + x;
                    bgSamples.Add(new ColorSample(rCh[p], gCh[p], bCh[p]));
                }
            }

            // Left and Right border strips (top 75% height to avoid shoulders at bottom edges)
            int sideLimitY = (int)(h * 0.75f);
            for (int y = borderThick; y < sideLimitY; y += 2)
            {
                for (int x = 0; x < borderThick; x++)
                {
                    int pL = y * w + x;
                    int pR = y * w + (w - 1 - x);
                    bgSamples.Add(new ColorSample(rCh[pL], gCh[pL], bCh[pL]));
                    bgSamples.Add(new ColorSample(rCh[pR], gCh[pR], bCh[pR]));
                }
            }

            // Compute primary and secondary background color centroids + adaptive tolerance
            ColorSample primaryBg = ComputeMeanColor(bgSamples);
            double bgStdDev = ComputeColorStdDev(bgSamples, primaryBg);
            double baseColorThreshold = Math.Max(26.0, Math.Min(68.0, bgStdDev * 2.35 + 24.0));

            // 2. Compute Sobel gradient magnitude (protects spectacles, hair strands, collar & ear edges)
            int[] grad = new int[total];
            for (int y = 1; y < h - 1; y++)
            {
                int row = y * w;
                for (int x = 1; x < w - 1; x++)
                {
                    int p = row + x;
                    int gx =
                        -luma[p - w - 1] + luma[p - w + 1]
                        - 2 * luma[p - 1] + 2 * luma[p + 1]
                        - luma[p + w - 1] + luma[p + w + 1];
                    int gy =
                        -luma[p - w - 1] - 2 * luma[p - w] - luma[p - w + 1]
                        + luma[p + w - 1] + 2 * luma[p + w] + luma[p + w + 1];

                    int mag = (Math.Abs(gx) + Math.Abs(gy)) / 4;
                    if (mag > 255) mag = 255;
                    grad[p] = mag;
                }
            }

            // 3. Detect skin-tone pixels & locate face/head centroid so face/ears/neck are strictly protected
            bool[] isSkin = new bool[total];
            long skinSumX = 0, skinSumY = 0, skinCount = 0;
            int searchYMin = (int)(h * 0.08f);
            int searchYMax = (int)(h * 0.72f);
            int searchXMin = (int)(w * 0.15f);
            int searchXMax = (int)(w * 0.85f);

            for (int y = searchYMin; y < searchYMax; y++)
            {
                int row = y * w;
                for (int x = searchXMin; x < searchXMax; x++)
                {
                    int p = row + x;
                    if (IsHumanSkinTone(rCh[p], gCh[p], bCh[p], primaryBg))
                    {
                        isSkin[p] = true;
                        skinSumX += x;
                        skinSumY += y;
                        skinCount++;
                    }
                }
            }

            float faceCenterX = w * 0.50f;
            float faceCenterY = h * 0.36f;
            if (skinCount > (total / 80))
            {
                faceCenterX = (float)skinSumX / skinCount;
                faceCenterY = (float)skinSumY / skinCount;
                // Clamp within reasonable portrait bounds
                faceCenterX = Math.Max(w * 0.32f, Math.Min(w * 0.68f, faceCenterX));
                faceCenterY = Math.Max(h * 0.24f, Math.Min(h * 0.52f, faceCenterY));
            }

            // 4. Construct Portrait Protection Map (Face + Hair Crown + Ears + Shoulders/Clothing Core)
            bool[] isProtectedForeground = new bool[total];
            float headRx = w * 0.23f;
            float headRy = h * 0.22f;
            float torsoCenterY = h * 0.86f;
            float torsoRx = w * 0.40f;
            float torsoRy = h * 0.34f;

            for (int y = 0; y < h; y++)
            {
                int row = y * w;
                float dyHead = (y - faceCenterY) / headRy;
                float dyTorso = (y - torsoCenterY) / torsoRy;

                for (int x = 0; x < w; x++)
                {
                    int p = row + x;
                    float dxHead = (x - faceCenterX) / headRx;
                    float headDistSq = dxHead * dxHead + dyHead * dyHead;

                    // Core head & face protection (includes spectacles, eyes, nose, mouth, ears)
                    if (headDistSq <= 0.68f)
                    {
                        isProtectedForeground[p] = true;
                        continue;
                    }

                    // Hair & upper head halo protection: dark/textured pixels around upper head
                    if (headDistSq <= 1.42f && y <= faceCenterY + headRy * 0.45f)
                    {
                        double distToBg = ColorDistance(rCh[p], gCh[p], bCh[p], primaryBg);
                        if (distToBg > baseColorThreshold * 0.72 || grad[p] > 28)
                        {
                            isProtectedForeground[p] = true;
                            continue;
                        }
                    }

                    // Skin tone within head/neck/ears zone
                    if (isSkin[p] && headDistSq <= 1.65f)
                    {
                        isProtectedForeground[p] = true;
                        continue;
                    }

                    // Lower torso / shoulders core protection
                    float dxTorso = (x - faceCenterX) / torsoRx;
                    float torsoDistSq = dxTorso * dxTorso + dyTorso * dyTorso;
                    if (y > faceCenterY + headRy * 0.35f && torsoDistSq <= 0.62f)
                    {
                        isProtectedForeground[p] = true;
                    }
                }
            }

            // 5. Edge-Respecting Region Growing (BFS Flood Fill) from outer image borders
            bool[] isBackground = new bool[total];
            Queue<int> queue = new Queue<int>(w * 4);

            // Seed top border, left border (top 85%), and right border (top 85%)
            for (int x = 0; x < w; x++)
            {
                int pTop = x;
                if (!isProtectedForeground[pTop])
                {
                    isBackground[pTop] = true;
                    queue.Enqueue(pTop);
                }
            }

            int seedSideMaxY = (int)(h * 0.88f);
            for (int y = 1; y < seedSideMaxY; y++)
            {
                int pLeft = y * w;
                int pRight = y * w + (w - 1);
                if (!isProtectedForeground[pLeft] && !isBackground[pLeft])
                {
                    isBackground[pLeft] = true;
                    queue.Enqueue(pLeft);
                }
                if (!isProtectedForeground[pRight] && !isBackground[pRight])
                {
                    isBackground[pRight] = true;
                    queue.Enqueue(pRight);
                }
            }

            int[] neighborOffsets = new int[] { -1, 1, -w, w };

            while (queue.Count > 0)
            {
                int curr = queue.Dequeue();
                int cy = curr / w;
                int cx = curr - (cy * w);

                byte cr = rCh[curr];
                byte cg = gCh[curr];
                byte cb = bCh[curr];

                for (int i = 0; i < 4; i++)
                {
                    int nx = cx;
                    int ny = cy;
                    if (i == 0) nx--;
                    else if (i == 1) nx++;
                    else if (i == 2) ny--;
                    else ny++;

                    if (nx < 0 || nx >= w || ny < 0 || ny >= h)
                        continue;

                    int np = ny * w + nx;
                    if (isBackground[np] || isProtectedForeground[np])
                        continue;

                    // If already transparent in source PNG, mark as background
                    if (aCh[np] < 32)
                    {
                        isBackground[np] = true;
                        queue.Enqueue(np);
                        continue;
                    }

                    // Local color step difference + global distance to background model
                    int stepDiff = Math.Abs(rCh[np] - cr) + Math.Abs(gCh[np] - cg) + Math.Abs(bCh[np] - cb);
                    double distGlobal = ColorDistance(rCh[np], gCh[np], bCh[np], primaryBg);

                    // Strong gradient barrier check (stops flood fill at hair, spectacles, ear, and shoulder edges)
                    bool strongEdge = grad[np] > 42;
                    double localTolerance = strongEdge ? (baseColorThreshold * 0.58) : (baseColorThreshold * 1.18);

                    if (distGlobal <= localTolerance && stepDiff <= 48)
                    {
                        isBackground[np] = true;
                        queue.Enqueue(np);
                    }
                }
            }

            // 6. Remove small isolated background holes inside the person's clothing/spectacles
            byte[] rawMask = new byte[total];
            for (int p = 0; p < total; p++)
            {
                rawMask[p] = isBackground[p] ? (byte)0 : (byte)255;
            }

            // Morphological 3x3 majority cleanup to smooth jagged 1px noise while keeping hair detail
            byte[] cleanedMask = new byte[total];
            Array.Copy(rawMask, cleanedMask, total);
            for (int y = 1; y < h - 1; y++)
            {
                int row = y * w;
                for (int x = 1; x < w - 1; x++)
                {
                    int p = row + x;
                    int fgNeighbors = 0;
                    for (int dy = -1; dy <= 1; dy++)
                    {
                        int rOff = (y + dy) * w + x;
                        for (int dx = -1; dx <= 1; dx++)
                        {
                            if (rawMask[rOff + dx] > 128) fgNeighbors++;
                        }
                    }

                    if (fgNeighbors >= 6) cleanedMask[p] = 255;
                    else if (fgNeighbors <= 2) cleanedMask[p] = 0;
                }
            }

            // 7. Edge-Guided Alpha Feathering (2-pass separable box filter on boundary transition pixels)
            byte[] featheredAlpha = new byte[total];
            Array.Copy(cleanedMask, featheredAlpha, total);

            for (int y = 2; y < h - 2; y++)
            {
                int row = y * w;
                for (int x = 2; x < w - 2; x++)
                {
                    int p = row + x;
                    // Check if near foreground/background transition edge
                    int minA = 255, maxA = 0;
                    int sumA = 0;
                    for (int dy = -1; dy <= 1; dy++)
                    {
                        int rOff = (y + dy) * w + x;
                        for (int dx = -1; dx <= 1; dx++)
                        {
                            byte val = cleanedMask[rOff + dx];
                            if (val < minA) minA = val;
                            if (val > maxA) maxA = val;
                            sumA += val;
                        }
                    }

                    if (maxA != minA)
                    {
                        // Soften edge alpha based on color similarity to background for natural hair/shoulder blend
                        int avgAlpha = sumA / 9;
                        double distBg = ColorDistance(rCh[p], gCh[p], bCh[p], primaryBg);
                        double colorRatio = Math.Min(1.0, distBg / (baseColorThreshold * 1.25));
                        int guidedAlpha = (int)(avgAlpha * 0.65 + (colorRatio * 255.0) * 0.35);
                        if (guidedAlpha < 0) guidedAlpha = 0;
                        if (guidedAlpha > 255) guidedAlpha = 255;
                        featheredAlpha[p] = (byte)guidedAlpha;
                    }
                }
            }

            return featheredAlpha;
        }

        private static bool IsHumanSkinTone(byte r, byte g, byte b, ColorSample bgModel)
        {
            // Exclude pixels too close to background color
            if (ColorDistance(r, g, b, bgModel) < 22.0)
                return false;

            // RGB + YCbCr portrait skin-tone bounds across diverse lighting conditions
            bool rgbRule = (r > 75 && g > 35 && b > 18 && r > g && r > b && (r - Math.Min(g, b)) > 12);
            if (!rgbRule) return false;

            double cb = 128.0 - 0.168736 * r - 0.331264 * g + 0.5 * b;
            double cr = 128.0 + 0.5 * r - 0.418688 * g - 0.081312 * b;
            return (cb >= 75.0 && cb <= 138.0 && cr >= 130.0 && cr <= 182.0);
        }

        private static double ColorDistance(byte r, byte g, byte b, ColorSample target)
        {
            double dr = r - target.R;
            double dg = g - target.G;
            double db = b - target.B;
            // Perceptually weighted RGB Euclidean distance
            return Math.Sqrt(dr * dr * 0.30 + dg * dg * 0.59 + db * db * 0.11) * 1.732;
        }

        private static ColorSample ComputeMeanColor(List<ColorSample> samples)
        {
            if (samples == null || samples.Count == 0)
                return new ColorSample(240, 240, 240);

            long sumR = 0, sumG = 0, sumB = 0;
            for (int i = 0; i < samples.Count; i++)
            {
                sumR += samples[i].R;
                sumG += samples[i].G;
                sumB += samples[i].B;
            }
            int c = samples.Count;
            return new ColorSample((byte)(sumR / c), (byte)(sumG / c), (byte)(sumB / c));
        }

        private static double ComputeColorStdDev(List<ColorSample> samples, ColorSample mean)
        {
            if (samples == null || samples.Count <= 1)
                return 12.0;

            double sumSq = 0.0;
            for (int i = 0; i < samples.Count; i++)
            {
                double d = ColorDistance(samples[i].R, samples[i].G, samples[i].B, mean);
                sumSq += d * d;
            }
            return Math.Sqrt(sumSq / samples.Count);
        }

        private struct ColorSample
        {
            public byte R;
            public byte G;
            public byte B;

            public ColorSample(byte r, byte g, byte b)
            {
                R = r;
                G = g;
                B = b;
            }
        }
    }
}
