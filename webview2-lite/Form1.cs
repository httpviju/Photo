using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Drawing.Printing;
using System.IO;
using System.Windows.Forms;

namespace Photo4x6
{
    public partial class Form1 : Form
    {
        // 4x6 Canvas Constants at 300 DPI
        private const int CANVAS_WIDTH = 1200;  // 4 inches @ 300 DPI
        private const int CANVAS_HEIGHT = 1800; // 6 inches @ 300 DPI

        private List<PhotoItem> loadedPhotos = new List<PhotoItem>();
        private int rotationAngle = 0; // 0, 90, 180, 270
        private Bitmap canvasBitmap = null;

        // Auto Background Removal state (Default Light Blue: RGB 173, 216, 230)
        private Color selectedBgColor = Color.FromArgb(173, 216, 230);
        private bool isProcessingBg = false;
        private BackgroundWorker bgWorker = null;

        public Form1()
        {
            InitializeComponent();
            InitializeAutoBgSubsystem();
            SecurityGuard.EnforceIntegrity(this, this.lblAuthorName, this.lblAuthorTitle, this.lblVLogoBadge);
            ApplyVLogoIcon();
            AdBannerHelper.Attach(this);
        }

        private void InitializeAutoBgSubsystem()
        {
            if (cmbApplyTo.Items.Count > 0)
            {
                cmbApplyTo.SelectedIndex = 0; // Default: "Selected Photos"
            }
            pnlBgColorPreview.BackColor = selectedBgColor;

            bgWorker = new BackgroundWorker();
            bgWorker.WorkerReportsProgress = true;
            bgWorker.WorkerSupportsCancellation = true;
            bgWorker.DoWork += BgWorker_DoWork;
            bgWorker.ProgressChanged += BgWorker_ProgressChanged;
            bgWorker.RunWorkerCompleted += BgWorker_RunWorkerCompleted;
        }

        private void Form1_Load(object sender, EventArgs e)
        {
            SecurityGuard.EnforceIntegrity(this, this.lblAuthorName, this.lblAuthorTitle, this.lblVLogoBadge);
            ApplyVLogoIcon();
            this.Text = "Photo 4x6 Print - " + SecurityGuard.ExpectedAuthor + " - 4x6 High-Definition Photo Studio";
            cmbLayout.SelectedIndex = 4; // Default to 8-Photo layout
            UpdateCopiesSummary();
            UpdateCanvas();
        }

        private void Form1_FormClosing(object sender, FormClosingEventArgs e)
        {
            try
            {
                if (bgWorker != null && bgWorker.IsBusy)
                {
                    bgWorker.CancelAsync();
                }
                DisposeLoadedPhotos();
                if (canvasBitmap != null)
                {
                    canvasBitmap.Dispose();
                    canvasBitmap = null;
                }
            }
            catch { }
        }

        private void DisposeLoadedPhotos()
        {
            foreach (var p in loadedPhotos)
            {
                if (p != null)
                {
                    p.DisposeAll();
                }
            }
            loadedPhotos.Clear();
        }

        private void btnSelectPhoto_Click(object sender, EventArgs e)
        {
            if (isProcessingBg)
            {
                MessageBox.Show("Please wait for background processing to finish before importing new photos.", "Processing Busy", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }

            using (OpenFileDialog ofd = new OpenFileDialog())
            {
                ofd.Title = "Select Photo(s) (4x6 Print - Select 1, 2, 3 or Multiple)";
                ofd.Multiselect = true;
                ofd.Filter = "Image Files (*.jpg;*.jpeg;*.png;*.bmp)|*.jpg;*.jpeg;*.png;*.bmp|All Files (*.*)|*.*";
                if (ofd.ShowDialog() == DialogResult.OK)
                {
                    try
                    {
                        DisposeLoadedPhotos();

                        int skippedInvalid = 0;
                        foreach (string fileName in ofd.FileNames)
                        {
                            Bitmap safeOriginal = LoadBitmapUnlocked(fileName);
                            if (safeOriginal == null)
                            {
                                skippedInvalid++;
                                continue;
                            }

                            loadedPhotos.Add(new PhotoItem
                            {
                                OriginalFilePath = fileName,
                                FileName = Path.GetFileName(fileName),
                                OriginalImage = safeOriginal,
                                Image = safeOriginal,
                                ProcessedImage = null,
                                ProcessedFilePath = null,
                                IsProcessed = false,
                                IsSelected = true,
                                Copies = 1,
                                Rotation = 0
                            });
                        }

                        if (loadedPhotos.Count == 0)
                        {
                            lblPhotoPath.Text = "No valid photo loaded";
                            lblBgStatus.Text = "Error: Selected file(s) could not be decoded.";
                            lblBgStatus.ForeColor = Color.Firebrick;
                            return;
                        }

                        rotationAngle = 0;
                        AutoDistributeCopies();
                        UpdateCopiesSummary();

                        if (loadedPhotos.Count == 1)
                        {
                            lblPhotoPath.Text = loadedPhotos[0].FileName;
                        }
                        else
                        {
                            lblPhotoPath.Text = string.Format("{0} Photos loaded", loadedPhotos.Count);
                        }

                        progressBarBg.Value = 0;
                        if (skippedInvalid > 0)
                        {
                            lblBgStatus.Text = string.Format("Loaded {0} photo(s) ({1} invalid skipped).", loadedPhotos.Count, skippedInvalid);
                            lblBgStatus.ForeColor = Color.DarkOrange;
                        }
                        else if (chkAutoBg.Checked)
                        {
                            lblBgStatus.Text = "Photos loaded. Click 'Apply Background' or processing now...";
                            lblBgStatus.ForeColor = Color.FromArgb(0, 85, 185);
                        }
                        else
                        {
                            lblBgStatus.Text = "Status: Ready (Original photos active)";
                            lblBgStatus.ForeColor = Color.FromArgb(45, 65, 95);
                        }

                        UpdateCanvas();

                        // If Auto BG Removal is already checked ON when importing new photos, process automatically
                        if (chkAutoBg.Checked)
                        {
                            StartBackgroundRemovalBatch();
                        }
                    }
                    catch (Exception ex)
                    {
                        MessageBox.Show("Error loading image(s): " + ex.Message, "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    }
                }
            }
        }

        /// <summary>
        /// Loads an image file into an independent 32bpp memory Bitmap without locking the source file on disk.
        /// Never modifies or overwrites the original file.
        /// </summary>
        private Bitmap LoadBitmapUnlocked(string filePath)
        {
            if (string.IsNullOrEmpty(filePath) || !File.Exists(filePath))
                return null;

            try
            {
                byte[] fileBytes = File.ReadAllBytes(filePath);
                if (fileBytes == null || fileBytes.Length < 32)
                    return null;

                using (MemoryStream ms = new MemoryStream(fileBytes))
                using (Image img = Image.FromStream(ms, false, true))
                {
                    if (img.Width <= 0 || img.Height <= 0)
                        return null;

                    Bitmap clone = new Bitmap(img.Width, img.Height, PixelFormat.Format32bppArgb);
                    float dpiX = img.HorizontalResolution > 0 ? img.HorizontalResolution : 300f;
                    float dpiY = img.VerticalResolution > 0 ? img.VerticalResolution : 300f;
                    clone.SetResolution(dpiX, dpiY);

                    using (Graphics g = Graphics.FromImage(clone))
                    {
                        g.CompositingMode = CompositingMode.SourceCopy;
                        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        g.DrawImage(img, new Rectangle(0, 0, clone.Width, clone.Height));
                    }
                    return clone;
                }
            }
            catch
            {
                return null;
            }
        }

        #region Auto Background Removal Event Handlers & Batch Worker

        private void chkAutoBg_CheckedChanged(object sender, EventArgs e)
        {
            if (loadedPhotos.Count == 0)
            {
                lblBgStatus.Text = chkAutoBg.Checked
                    ? "Auto BG ON: Select photo(s) to process."
                    : "Status: Auto BG OFF (Original photos active)";
                lblBgStatus.ForeColor = Color.FromArgb(45, 65, 95);
                UpdateCanvas();
                return;
            }

            if (!chkAutoBg.Checked)
            {
                // Auto BG OFF: Use original photos immediately without losing cached processed copies
                progressBarBg.Value = 0;
                lblBgStatus.Text = "Auto BG OFF: Using original unmodified photos.";
                lblBgStatus.ForeColor = Color.FromArgb(45, 65, 95);
                UpdateCanvas();
            }
            else
            {
                // Auto BG ON: Check if target photos need processing
                List<PhotoItem> targets = GetTargetPhotosForBgRemoval();
                bool anyNeedsProcessing = false;
                int targetColorArgb = selectedBgColor.ToArgb();

                foreach (var item in targets)
                {
                    if (!item.IsProcessed || item.ProcessedImage == null || item.LastProcessedColorArgb != targetColorArgb)
                    {
                        anyNeedsProcessing = true;
                        break;
                    }
                }

                if (anyNeedsProcessing)
                {
                    StartBackgroundRemovalBatch();
                }
                else
                {
                    progressBarBg.Value = 100;
                    lblBgStatus.Text = string.Format("Auto BG ON: Showing {0} processed photo(s).", targets.Count);
                    lblBgStatus.ForeColor = Color.FromArgb(0, 125, 50);
                    UpdateCanvas();
                }
            }
        }

        private void btnSelectBgColor_Click(object sender, EventArgs e)
        {
            using (ColorDialog cd = new ColorDialog())
            {
                cd.AllowFullOpen = true;
                cd.FullOpen = true;
                cd.Color = selectedBgColor;
                // Pre-populate standard studio Light Blue and passport colors in CustomColors
                cd.CustomColors = new int[]
                {
                    ColorTranslator.ToOle(Color.FromArgb(173, 216, 230)), // Default Studio Light Blue
                    ColorTranslator.ToOle(Color.FromArgb(135, 206, 250)), // Sky Light Blue
                    ColorTranslator.ToOle(Color.FromArgb(186, 225, 255)), // Soft Baby Blue
                    ColorTranslator.ToOle(Color.FromArgb(0, 120, 215)),   // Royal Studio Blue
                    ColorTranslator.ToOle(Color.FromArgb(255, 255, 255)), // Pure White
                    ColorTranslator.ToOle(Color.FromArgb(230, 235, 240))  // Light Gray
                };

                if (cd.ShowDialog(this) == DialogResult.OK)
                {
                    selectedBgColor = cd.Color;
                    pnlBgColorPreview.BackColor = selectedBgColor;

                    if (selectedBgColor.R == 173 && selectedBgColor.G == 216 && selectedBgColor.B == 230)
                    {
                        btnSelectBgColor.Text = "Light Blue (Change)";
                    }
                    else
                    {
                        btnSelectBgColor.Text = string.Format("RGB({0},{1},{2})", selectedBgColor.R, selectedBgColor.G, selectedBgColor.B);
                    }

                    lblBgStatus.Text = "Color updated. Click 'Apply Background' to apply.";
                    lblBgStatus.ForeColor = Color.FromArgb(0, 85, 185);
                }
            }
        }

        private void btnApplyBg_Click(object sender, EventArgs e)
        {
            if (loadedPhotos.Count == 0)
            {
                MessageBox.Show("Please select photo(s) first by clicking 'SELECT PHOTO(S)'.", "No Photos Loaded", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }

            if (isProcessingBg)
            {
                MessageBox.Show("Background removal is already in progress. Please wait.", "Busy", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }

            // Ensure Auto BG is switched ON when the user explicitly clicks Apply Background
            if (!chkAutoBg.Checked)
            {
                chkAutoBg.CheckedChanged -= chkAutoBg_CheckedChanged;
                chkAutoBg.Checked = true;
                chkAutoBg.CheckedChanged += chkAutoBg_CheckedChanged;
            }

            StartBackgroundRemovalBatch();
        }

        private void btnRestoreOriginal_Click(object sender, EventArgs e)
        {
            if (isProcessingBg)
            {
                if (bgWorker != null && bgWorker.IsBusy)
                {
                    bgWorker.CancelAsync();
                }
                return;
            }

            if (loadedPhotos.Count == 0)
            {
                lblBgStatus.Text = "Status: No photos loaded to restore.";
                return;
            }

            bool applyToSelectedOnly = (cmbApplyTo.SelectedIndex == 0);
            int restoredCount = 0;

            foreach (var item in loadedPhotos)
            {
                if (applyToSelectedOnly && !item.IsSelected && item.Copies <= 0)
                    continue;

                item.ClearProcessedCopy();
                restoredCount++;
            }

            // If all photos are now restored to original, uncheck Auto BG silently
            bool anyStillProcessed = false;
            foreach (var item in loadedPhotos)
            {
                if (item.IsProcessed && item.ProcessedImage != null)
                {
                    anyStillProcessed = true;
                    break;
                }
            }

            if (!anyStillProcessed && chkAutoBg.Checked)
            {
                chkAutoBg.CheckedChanged -= chkAutoBg_CheckedChanged;
                chkAutoBg.Checked = false;
                chkAutoBg.CheckedChanged += chkAutoBg_CheckedChanged;
            }

            progressBarBg.Value = 0;
            lblBgStatus.Text = string.Format("Restored {0} original photo(s). Originals untouched.", restoredCount);
            lblBgStatus.ForeColor = Color.FromArgb(45, 65, 95);
            UpdateCanvas();
        }

        private List<PhotoItem> GetTargetPhotosForBgRemoval()
        {
            List<PhotoItem> list = new List<PhotoItem>();
            bool selectedOnly = (cmbApplyTo.SelectedIndex == 0);

            if (!selectedOnly)
            {
                list.AddRange(loadedPhotos);
                return list;
            }

            // "Selected Photos": includes photos marked IsSelected or actively allocated with Copies > 0
            foreach (var p in loadedPhotos)
            {
                if (p.IsSelected && p.Copies > 0)
                {
                    list.Add(p);
                }
            }

            // Fallback if none had Copies > 0
            if (list.Count == 0 && loadedPhotos.Count > 0)
            {
                list.AddRange(loadedPhotos);
            }

            return list;
        }

        private void StartBackgroundRemovalBatch()
        {
            if (isProcessingBg || bgWorker == null || bgWorker.IsBusy)
                return;

            List<PhotoItem> targets = GetTargetPhotosForBgRemoval();
            if (targets.Count == 0)
            {
                lblBgStatus.Text = "No target photos selected for processing.";
                return;
            }

            isProcessingBg = true;
            SetControlsEnabledDuringProcessing(false);
            progressBarBg.Minimum = 0;
            progressBarBg.Maximum = 100;
            progressBarBg.Value = 2;
            lblBgStatus.Text = string.Format("Starting Auto BG Removal on {0} photo(s)...", targets.Count);
            lblBgStatus.ForeColor = Color.FromArgb(0, 85, 185);

            BgBatchRequest req = new BgBatchRequest
            {
                TargetPhotos = targets,
                ReplacementColor = selectedBgColor,
                OutputDirectory = AutoBgRemovalEngine.GetSafeProcessedFolder()
            };

            bgWorker.RunWorkerAsync(req);
        }

        private void SetControlsEnabledDuringProcessing(bool enabled)
        {
            btnSelectPhoto.Enabled = enabled;
            btnManageCopies.Enabled = enabled;
            btnApplyBg.Enabled = enabled;
            btnSelectBgColor.Enabled = enabled;
            pnlBgColorPreview.Enabled = enabled;
            cmbApplyTo.Enabled = enabled;
            btnPrint.Enabled = enabled;
            btnSave.Enabled = enabled;
        }

        private void BgWorker_DoWork(object sender, DoWorkEventArgs e)
        {
            BackgroundWorker worker = sender as BackgroundWorker;
            BgBatchRequest req = e.Argument as BgBatchRequest;
            BgBatchSummary summary = new BgBatchSummary();

            if (req == null || req.TargetPhotos == null || req.TargetPhotos.Count == 0)
            {
                e.Result = summary;
                return;
            }

            int total = req.TargetPhotos.Count;
            int targetArgb = req.ReplacementColor.ToArgb();

            for (int i = 0; i < total; i++)
            {
                if (worker != null && worker.CancellationPending)
                {
                    e.Cancel = true;
                    break;
                }

                PhotoItem item = req.TargetPhotos[i];
                if (item == null || item.OriginalImage == null)
                {
                    summary.FailedCount++;
                    summary.LastError = "Missing or invalid source image.";
                    continue;
                }

                int pctStart = (int)((i * 100.0) / total);
                if (worker != null)
                {
                    worker.ReportProgress(Math.Max(2, pctStart),
                        string.Format("Processing ({0}/{1}): {2}...", i + 1, total, item.FileName));
                }

                // Rule: Never repeatedly process an already processed image if the background color hasn't changed
                if (item.IsProcessed && item.ProcessedImage != null && item.LastProcessedColorArgb == targetArgb)
                {
                    summary.SkippedCachedCount++;
                    summary.SuccessCount++;
                    int pctDoneCached = (int)(((i + 1) * 100.0) / total);
                    if (worker != null)
                    {
                        worker.ReportProgress(pctDoneCached,
                            string.Format("Cached ({0}/{1}): {2}", i + 1, total, item.FileName));
                    }
                    continue;
                }

                try
                {
                    string savedPath;
                    string errText;
                    Bitmap processedBmp = AutoBgRemovalEngine.ProcessPortraitBackground(
                        item.OriginalImage,
                        req.ReplacementColor,
                        req.OutputDirectory,
                        item.FileName,
                        out savedPath,
                        out errText);

                    if (processedBmp != null)
                    {
                        item.SetProcessedCopy(processedBmp, savedPath, targetArgb);
                        summary.SuccessCount++;
                    }
                    else
                    {
                        summary.FailedCount++;
                        summary.LastError = string.IsNullOrEmpty(errText) ? "Segmentation failed" : errText;
                    }
                }
                catch (OutOfMemoryException)
                {
                    summary.FailedCount++;
                    summary.LastError = "Insufficient memory on Windows 7 for image " + item.FileName;
                    GC.Collect();
                }
                catch (Exception ex)
                {
                    summary.FailedCount++;
                    summary.LastError = ex.Message;
                }

                int pctDone = (int)(((i + 1) * 100.0) / total);
                if (worker != null)
                {
                    worker.ReportProgress(pctDone,
                        string.Format("Processed ({0}/{1}): {2}", i + 1, total, item.FileName));
                }
            }

            e.Result = summary;
        }

        private void BgWorker_ProgressChanged(object sender, ProgressChangedEventArgs e)
        {
            int val = Math.Max(0, Math.Min(100, e.ProgressPercentage));
            progressBarBg.Value = val;
            string msg = e.UserState as string;
            if (!string.IsNullOrEmpty(msg))
            {
                lblBgStatus.Text = msg;
            }
        }

        private void BgWorker_RunWorkerCompleted(object sender, RunWorkerCompletedEventArgs e)
        {
            isProcessingBg = false;
            SetControlsEnabledDuringProcessing(true);

            if (e.Cancelled)
            {
                progressBarBg.Value = 0;
                lblBgStatus.Text = "Processing cancelled. Original photos preserved.";
                lblBgStatus.ForeColor = Color.DarkOrange;
                UpdateCanvas();
                return;
            }

            if (e.Error != null)
            {
                progressBarBg.Value = 0;
                lblBgStatus.Text = "Error: " + e.Error.Message;
                lblBgStatus.ForeColor = Color.Firebrick;
                UpdateCanvas();
                return;
            }

            BgBatchSummary summary = e.Result as BgBatchSummary;
            progressBarBg.Value = 100;

            if (summary != null)
            {
                if (summary.FailedCount == 0)
                {
                    if (summary.SkippedCachedCount == summary.SuccessCount && summary.SuccessCount > 0)
                    {
                        lblBgStatus.Text = string.Format("✓ Ready: {0} photo(s) already processed (cached).", summary.SuccessCount);
                    }
                    else
                    {
                        lblBgStatus.Text = string.Format("✓ Done: {0} photo(s) with Light Blue BG applied.", summary.SuccessCount);
                    }
                    lblBgStatus.ForeColor = Color.FromArgb(0, 125, 50);
                }
                else
                {
                    lblBgStatus.Text = string.Format("⚠ {0} succeeded, {1} failed ({2}). Originals kept.",
                        summary.SuccessCount, summary.FailedCount, summary.LastError);
                    lblBgStatus.ForeColor = Color.DarkOrange;
                }
            }

            UpdateCanvas();
            picPreview.Invalidate();
            picPreview.Refresh();
        }

        private class BgBatchRequest
        {
            public List<PhotoItem> TargetPhotos { get; set; }
            public Color ReplacementColor { get; set; }
            public string OutputDirectory { get; set; }
        }

        private class BgBatchSummary
        {
            public int SuccessCount { get; set; }
            public int FailedCount { get; set; }
            public int SkippedCachedCount { get; set; }
            public string LastError { get; set; }
        }

        #endregion

        private void AutoDistributeCopies()
        {
            if (loadedPhotos.Count == 0) return;
            int totalSlots = GetLayoutCells(cmbLayout.SelectedIndex).Count;

            if (loadedPhotos.Count == 1)
            {
                loadedPhotos[0].Copies = totalSlots;
            }
            else if (loadedPhotos.Count == 3 && totalSlots == 8)
            {
                // Explicit user requirement: 3 photos on 8-copy layout -> Photo 1 = 6 copies, Photo 2 = 1, Photo 3 = 1
                loadedPhotos[0].Copies = 6;
                loadedPhotos[1].Copies = 1;
                loadedPhotos[2].Copies = 1;
            }
            else if (loadedPhotos.Count == 2)
            {
                int half = totalSlots / 2;
                loadedPhotos[0].Copies = half;
                loadedPhotos[1].Copies = totalSlots - half;
            }
            else
            {
                // Majority to Photo 1, 1 copy to each remaining photo
                int remainingSlots = totalSlots - (loadedPhotos.Count - 1);
                if (remainingSlots >= 1)
                {
                    loadedPhotos[0].Copies = remainingSlots;
                    for (int i = 1; i < loadedPhotos.Count; i++) loadedPhotos[i].Copies = 1;
                }
                else
                {
                    for (int i = 0; i < loadedPhotos.Count; i++) loadedPhotos[i].Copies = 1;
                }
            }
        }

        private void UpdateCopiesSummary()
        {
            if (loadedPhotos.Count == 0)
            {
                lblCopiesSummary.Text = "No photos loaded";
                return;
            }

            int totalSlots = GetLayoutCells(cmbLayout.SelectedIndex).Count;
            int sumAllocated = 0;
            foreach (var p in loadedPhotos) sumAllocated += p.Copies;

            if (loadedPhotos.Count == 1)
            {
                lblCopiesSummary.Text = string.Format("Photo 1: {0} copies ({1}/{2} slots)", loadedPhotos[0].Copies, sumAllocated, totalSlots);
            }
            else
            {
                string summary = "";
                for (int i = 0; i < loadedPhotos.Count; i++)
                {
                    if (i > 0) summary += ", ";
                    summary += string.Format("P{0}:{1}", i + 1, loadedPhotos[i].Copies);
                    if (summary.Length > 20)
                    {
                        summary += "...";
                        break;
                    }
                }
                lblCopiesSummary.Text = string.Format("{0} ({1}/{2} slots)", summary, sumAllocated, totalSlots);
            }
        }

        private void btnManageCopies_Click(object sender, EventArgs e)
        {
            if (loadedPhotos.Count == 0)
            {
                MessageBox.Show("Please select photo(s) first by clicking 'SELECT PHOTO(S)'.", "No Photos", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }

            int totalSlots = GetLayoutCells(cmbLayout.SelectedIndex).Count;
            using (var dlg = new CopiesManagerDialog(loadedPhotos, totalSlots, chkAutoBg != null && chkAutoBg.Checked))
            {
                if (dlg.ShowDialog(this) == DialogResult.OK)
                {
                    UpdateCopiesSummary();
                    UpdateCanvas();
                    picPreview.Invalidate();
                    picPreview.Refresh();
                }
            }
        }

        private void cmbLayout_SelectedIndexChanged(object sender, EventArgs e)
        {
            AutoDistributeCopies();
            UpdateCopiesSummary();
            UpdateCanvas();
        }

        private void chkCutLines_CheckedChanged(object sender, EventArgs e)
        {
            UpdateCanvas();
        }

        private void chkBorder_CheckedChanged(object sender, EventArgs e)
        {
            UpdateCanvas();
        }

        private void chkFitPhoto_CheckedChanged(object sender, EventArgs e)
        {
            UpdateCanvas();
        }

        private void btnRotate_Click(object sender, EventArgs e)
        {
            rotationAngle = (rotationAngle + 90) % 360;
            UpdateCanvas();
        }

        private void UpdateCanvas()
        {
            SecurityGuard.VerifyActiveAuthor(this.lblAuthorName);

            if (canvasBitmap != null)
            {
                canvasBitmap.Dispose();
            }
            canvasBitmap = new Bitmap(CANVAS_WIDTH, CANVAS_HEIGHT, PixelFormat.Format32bppArgb);
            canvasBitmap.SetResolution(300, 300);

            using (Graphics g = Graphics.FromImage(canvasBitmap))
            {
                g.Clear(Color.White);
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.SmoothingMode = SmoothingMode.HighQuality;

                List<Rectangle> cells = GetLayoutCells(cmbLayout.SelectedIndex);

                for (int i = 0; i < cells.Count; i++)
                {
                    DrawPhotoCell(g, cells[i], i, cells.Count);
                }

                if (chkCutLines.Checked)
                {
                    DrawCutGuides(g, cells);
                }
            }

            picPreview.Image = canvasBitmap;
        }

        private List<Rectangle> GetLayoutCells(int layoutIndex)
        {
            var list = new List<Rectangle>();
            switch (layoutIndex)
            {
                case 0: // 1 Photo (full 4x6 with tight 16px margin)
                    list.Add(new Rectangle(16, 16, 1168, 1768));
                    break;

                case 1: // Wallet (2) - 2 exact equal halves with tight 16px gap
                    list.Add(new Rectangle(16, 16, 1168, 876));
                    list.Add(new Rectangle(16, 908, 1168, 876));
                    break;

                case 2: // 2 Photo - 2 exact equal halves with tight 16px gap
                    list.Add(new Rectangle(16, 16, 1168, 876));
                    list.Add(new Rectangle(16, 908, 1168, 876));
                    break;

                case 3: // 4 Photo (2x2) - exact equal quarters with tight 16px gap
                    list.Add(new Rectangle(16, 16, 576, 876));
                    list.Add(new Rectangle(608, 16, 576, 876));
                    list.Add(new Rectangle(16, 908, 576, 876));
                    list.Add(new Rectangle(608, 908, 576, 876));
                    break;

                case 4: // 8 Photo (2x4) - exact equal 576x430 with tight 16px gap
                    for (int r = 0; r < 4; r++)
                        for (int c = 0; c < 2; c++)
                            list.Add(new Rectangle(16 + c * (576 + 16), 16 + r * (430 + 16), 576, 430));
                    break;

                case 5: // 16 Photo (4x4) - exact equal 280x430 with tight 16px gap
                    for (int r = 0; r < 4; r++)
                        for (int c = 0; c < 4; c++)
                            list.Add(new Rectangle(16 + c * (280 + 16), 16 + r * (430 + 16), 280, 430));
                    break;

                case 6: // 35 x 45 mm ID (6) - Physical: 413 x 531 px, symmetric margins & 24px gap
                    list.Add(new Rectangle(175, 80, 413, 531));
                    list.Add(new Rectangle(612, 80, 413, 531));
                    list.Add(new Rectangle(175, 635, 413, 531));
                    list.Add(new Rectangle(612, 635, 413, 531));
                    list.Add(new Rectangle(175, 1190, 413, 531));
                    list.Add(new Rectangle(612, 1190, 413, 531));
                    break;

                case 7: // 25 x 36 mm ID (8) - Physical: 295 x 425 px, symmetric 26px top/bottom & 16px/24px gap
                    list.Add(new Rectangle(293, 26, 295, 425));
                    list.Add(new Rectangle(612, 26, 295, 425));
                    list.Add(new Rectangle(293, 467, 295, 425));
                    list.Add(new Rectangle(612, 467, 295, 425));
                    list.Add(new Rectangle(293, 908, 295, 425));
                    list.Add(new Rectangle(612, 908, 295, 425));
                    list.Add(new Rectangle(293, 1349, 295, 425));
                    list.Add(new Rectangle(612, 1349, 295, 425));
                    break;
            }
            return list;
        }

        private List<PhotoItem> GetAllocatedSequence(int totalSlots)
        {
            List<PhotoItem> seq = new List<PhotoItem>();
            foreach (var p in loadedPhotos)
            {
                for (int i = 0; i < p.Copies; i++)
                {
                    seq.Add(p);
                }
            }

            // If sequence is shorter than total slots, fill remaining with first photo
            while (seq.Count < totalSlots && loadedPhotos.Count > 0)
            {
                seq.Add(loadedPhotos[0]);
            }
            return seq;
        }

        private void DrawPhotoCell(Graphics g, Rectangle cell, int cellIndex, int totalCells)
        {
            List<PhotoItem> sequence = GetAllocatedSequence(totalCells);
            PhotoItem activeItem = (cellIndex < sequence.Count) ? sequence[cellIndex] : (loadedPhotos.Count > 0 ? loadedPhotos[0] : null);
            bool useAutoBg = (chkAutoBg != null && chkAutoBg.Checked);
            Image activeImg = activeItem != null ? activeItem.GetDisplayImage(useAutoBg) : null;

            if (activeImg != null)
            {
                var state = g.Save();
                g.SetClip(cell);

                int itemRot = (rotationAngle + (activeItem != null ? activeItem.Rotation : 0)) % 360;
                int imgW = activeImg.Width;
                int imgH = activeImg.Height;
                bool swap = (itemRot == 90 || itemRot == 270);
                int effW = swap ? imgH : imgW;
                int effH = swap ? imgW : imgH;

                float cellAspect = (float)cell.Width / cell.Height;
                float imgAspect = (float)effW / effH;

                float drawW, drawH;
                bool isFitMode = (chkFitPhoto != null && chkFitPhoto.Checked);

                if (isFitMode)
                {
                    if (imgAspect > cellAspect)
                    {
                        drawW = cell.Width;
                        drawH = drawW / imgAspect;
                    }
                    else
                    {
                        drawH = cell.Height;
                        drawW = drawH * imgAspect;
                    }
                }
                else
                {
                    if (imgAspect > cellAspect)
                    {
                        drawH = cell.Height;
                        drawW = drawH * imgAspect;
                    }
                    else
                    {
                        drawW = cell.Width;
                        drawH = drawW / imgAspect;
                    }
                }

                float centerX = cell.X + cell.Width / 2f;
                float centerY = cell.Y + cell.Height / 2f;

                g.TranslateTransform(centerX, centerY);
                g.RotateTransform(itemRot);

                float actualW = swap ? drawH : drawW;
                float actualH = swap ? drawW : drawH;

                g.DrawImage(activeImg, -actualW / 2f, -actualH / 2f, actualW, actualH);
                g.Restore(state);
            }
            else
            {
                using (Brush b = new SolidBrush(Color.FromArgb(245, 245, 248)))
                using (Pen p = new Pen(Color.FromArgb(200, 200, 200), 2))
                {
                    p.DashStyle = DashStyle.Dash;
                    g.FillRectangle(b, cell);
                    g.DrawRectangle(p, cell);
                }

                using (Font f = new Font("Segoe UI", 12, FontStyle.Bold))
                using (Brush textBrush = new SolidBrush(Color.Gray))
                {
                    string label = string.Format("#{0} ({1}x{2})", cellIndex + 1, cell.Width, cell.Height);
                    SizeF sz = g.MeasureString(label, f);
                    g.DrawString(label, f, textBrush, cell.X + (cell.Width - sz.Width) / 2f, cell.Y + (cell.Height - sz.Height) / 2f);
                }
            }

            if (chkBorder.Checked)
            {
                using (Pen borderPen = new Pen(Color.FromArgb(180, 180, 180), 2))
                {
                    g.DrawRectangle(borderPen, cell);
                }
            }
        }

        private void DrawCutGuides(Graphics g, List<Rectangle> cells)
        {
            using (Pen pen = new Pen(Color.FromArgb(140, 150, 160), 1))
            {
                pen.DashStyle = DashStyle.Dash;
                int tick = 10;

                foreach (var c in cells)
                {
                    // Top-Left
                    g.DrawLine(pen, c.Left - tick, c.Top, c.Left, c.Top);
                    g.DrawLine(pen, c.Left, c.Top - tick, c.Left, c.Top);

                    // Top-Right
                    g.DrawLine(pen, c.Right, c.Top, c.Right + tick, c.Top);
                    g.DrawLine(pen, c.Right, c.Top - tick, c.Right, c.Top);

                    // Bottom-Left
                    g.DrawLine(pen, c.Left - tick, c.Bottom, c.Left, c.Bottom);
                    g.DrawLine(pen, c.Left, c.Bottom, c.Left, c.Bottom + tick);

                    // Bottom-Right
                    g.DrawLine(pen, c.Right, c.Bottom, c.Right + tick, c.Bottom);
                    g.DrawLine(pen, c.Right, c.Bottom, c.Right, c.Bottom + tick);
                }
            }
        }

        private void btnPrint_Click(object sender, EventArgs e)
        {
            SecurityGuard.VerifyActiveAuthor(this.lblAuthorName);
            if (canvasBitmap == null) return;
            if (!AdBannerHelper.WaitForPrePrintAd(this)) return;

            using (PrintDialog pd = new PrintDialog())
            {
                pd.AllowSomePages = false;
                pd.UseEXDialog = true;
                // Keep driver Copies at 1 because HasMorePages prints the exact requested sheet count
                pd.PrinterSettings.Copies = 1;

                PrintDocument doc = new PrintDocument();
                doc.DocumentName = string.Format("Photo 4x6 Print ({0}) - @unfiltered.vijudo", cmbLayout.Text);
                pd.Document = doc;

                // Automatically search printer paper sizes for standard 4x6 (10x15cm / Postcard)
                PaperSize target4x6Size = null;
                try
                {
                    foreach (PaperSize ps in pd.PrinterSettings.PaperSizes)
                    {
                        string pName = ps.PaperName.ToLower();
                        bool is4x6Dim = ((ps.Width >= 380 && ps.Width <= 420 && ps.Height >= 580 && ps.Height <= 620) ||
                                         (ps.Height >= 380 && ps.Height <= 420 && ps.Width >= 580 && ps.Width <= 620));
                        bool is4x6Name = (pName.Contains("4x6") || pName.Contains("4 x 6") || 
                                          pName.Contains("10x15") || pName.Contains("10 x 15") || 
                                          pName.Contains("100 x 150") || pName.Contains("100x150") ||
                                          pName.Contains("postcard") || pName.Contains("photo 4") ||
                                          pName.Contains("4 * 6") || pName.Contains("hagaki"));
                        if (is4x6Dim || is4x6Name)
                        {
                            target4x6Size = ps;
                            break;
                        }
                    }
                }
                catch { }

                if (target4x6Size != null)
                {
                    doc.DefaultPageSettings.PaperSize = target4x6Size;
                    doc.PrinterSettings.DefaultPageSettings.PaperSize = target4x6Size;
                    pd.PrinterSettings.DefaultPageSettings.PaperSize = target4x6Size;
                }
                else
                {
                    PaperSize custom4x6 = new PaperSize("4 x 6 in (10x15cm)", 400, 600);
                    doc.DefaultPageSettings.PaperSize = custom4x6;
                    doc.PrinterSettings.DefaultPageSettings.PaperSize = custom4x6;
                    pd.PrinterSettings.DefaultPageSettings.PaperSize = custom4x6;
                }

                // Force 4x6 Portrait orientation and zero margins for borderless/edge-to-edge printing
                doc.DefaultPageSettings.Landscape = false;
                doc.DefaultPageSettings.Margins = new Margins(0, 0, 0, 0);
                doc.OriginAtMargins = false;

                int printedCopies = 0;
                int totalCopies = (int)numQuantity.Value;

                doc.PrintPage += (s, ev) =>
                {
                    ev.Graphics.InterpolationMode = InterpolationMode.HighQualityBicubic;
                    ev.Graphics.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    ev.Graphics.SmoothingMode = SmoothingMode.HighQuality;

                    // Automatically draw the exact 1200x1800 300 DPI canvas onto 4x6 page bounds
                    Rectangle bounds = ev.PageBounds;
                    ev.Graphics.DrawImage(canvasBitmap, bounds);

                    printedCopies++;
                    ev.HasMorePages = (printedCopies < totalCopies);
                };

                if (pd.ShowDialog(this) == DialogResult.OK)
                {
                    try
                    {
                        doc.Print();
                    }
                    catch (Exception ex)
                    {
                        MessageBox.Show("Printing error: " + ex.Message, "Print Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    }
                }
            }
        }

        private void btnSave_Click(object sender, EventArgs e)
        {
            SecurityGuard.VerifyActiveAuthor(this.lblAuthorName);
            if (canvasBitmap == null) return;

            using (SaveFileDialog sfd = new SaveFileDialog())
            {
                sfd.Title = "Save 4x6 Layout (300 DPI)";
                sfd.Filter = "JPEG Image (*.jpg)|*.jpg|PNG Image (*.png)|*.png";
                sfd.FileName = string.Format("Photo4x6_{0}_{1}.jpg", cmbLayout.Text.Replace(" ", "_").Replace("×", "x"), DateTime.Now.ToString("yyyyMMdd_HHmmss"));

                if (sfd.ShowDialog() == DialogResult.OK)
                {
                    try
                    {
                        if (sfd.FilterIndex == 2)
                        {
                            canvasBitmap.Save(sfd.FileName, ImageFormat.Png);
                        }
                        else
                        {
                            ImageCodecInfo jpgEncoder = GetEncoder(ImageFormat.Jpeg);
                            EncoderParameters encParams = new EncoderParameters(1);
                            encParams.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 95L);
                            canvasBitmap.Save(sfd.FileName, jpgEncoder, encParams);
                        }
                        MessageBox.Show("Saved successfully (1200 x 1800 px @ 300 DPI)!\n\n" + sfd.FileName, "Success", MessageBoxButtons.OK, MessageBoxIcon.Information);
                    }
                    catch (Exception ex)
                    {
                        MessageBox.Show("Save error: " + ex.Message, "Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    }
                }
            }
        }

        private void ApplyVLogoIcon()
        {
            try
            {
                using (Bitmap bmp = new Bitmap(64, 64, System.Drawing.Imaging.PixelFormat.Format32bppArgb))
                {
                    using (Graphics g = Graphics.FromImage(bmp))
                    {
                        g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.HighQuality;
                        g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;
                        g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                        g.Clear(Color.Transparent);

                        using (System.Drawing.Drawing2D.GraphicsPath path = new System.Drawing.Drawing2D.GraphicsPath())
                        {
                            int r = 16;
                            Rectangle rect = new Rectangle(2, 2, 60, 60);
                            path.AddArc(rect.X, rect.Y, r, r, 180, 90);
                            path.AddArc(rect.Right - r, rect.Y, r, r, 270, 90);
                            path.AddArc(rect.Right - r, rect.Bottom - r, r, r, 0, 90);
                            path.AddArc(rect.X, rect.Bottom - r, r, r, 90, 90);
                            path.CloseFigure();

                            using (System.Drawing.Drawing2D.LinearGradientBrush bgBrush = new System.Drawing.Drawing2D.LinearGradientBrush(
                                rect,
                                Color.FromArgb(16, 44, 87),
                                Color.FromArgb(5, 12, 36),
                                45f))
                            {
                                g.FillPath(bgBrush, path);
                            }

                            using (Pen borderPen = new Pen(Color.FromArgb(255, 204, 0), 2.5f))
                            {
                                g.DrawPath(borderPen, path);
                            }
                        }

                        using (Font font = new Font("Arial Black", 34f, FontStyle.Bold, GraphicsUnit.Pixel))
                        {
                            using (System.Drawing.Drawing2D.LinearGradientBrush vBrush = new System.Drawing.Drawing2D.LinearGradientBrush(
                                new Rectangle(0, 0, 64, 64),
                                Color.FromArgb(255, 235, 120),
                                Color.FromArgb(255, 170, 0),
                                90f))
                            {
                                StringFormat sf = new StringFormat
                                {
                                    Alignment = StringAlignment.Center,
                                    LineAlignment = StringAlignment.Center
                                };
                                g.DrawString("V", font, vBrush, new RectangleF(0, 2, 64, 64), sf);
                            }
                        }
                    }

                    IntPtr hIcon = bmp.GetHicon();
                    this.Icon = Icon.FromHandle(hIcon);
                }
            }
            catch
            {
                // Fallback gracefully on legacy Windows 7
            }
        }

        private ImageCodecInfo GetEncoder(ImageFormat format)
        {
            ImageCodecInfo[] codecs = ImageCodecInfo.GetImageDecoders();
            foreach (ImageCodecInfo codec in codecs)
            {
                if (codec.FormatID == format.Guid)
                    return codec;
            }
            return null;
        }
    }

    /// <summary>
    /// Photo item data structure storing original unmodified image, optional background-removed copy,
    /// selection state, and manual copies count.
    /// </summary>
    public class PhotoItem
    {
        public string OriginalFilePath { get; set; }
        public string FileName { get; set; }
        public Bitmap OriginalImage { get; set; }
        public Bitmap Image { get; set; }
        public Bitmap ProcessedImage { get; set; }
        public string ProcessedFilePath { get; set; }
        public bool IsProcessed { get; set; }
        public bool IsSelected { get; set; }
        public int LastProcessedColorArgb { get; set; }
        public int Copies { get; set; }
        public int Rotation { get; set; }

        public PhotoItem()
        {
            IsSelected = true;
            Copies = 1;
        }

        public Bitmap GetDisplayImage(bool autoBgEnabled)
        {
            if (autoBgEnabled && IsProcessed && ProcessedImage != null)
            {
                return ProcessedImage;
            }
            return OriginalImage ?? Image;
        }

        public void SetProcessedCopy(Bitmap processed, string savedPath, int colorArgb)
        {
            if (ProcessedImage != null && ! object.ReferenceEquals(ProcessedImage, OriginalImage))
            {
                try { ProcessedImage.Dispose(); } catch { }
            }
            ProcessedImage = processed;
            ProcessedFilePath = savedPath;
            LastProcessedColorArgb = colorArgb;
            IsProcessed = (processed != null);
        }

        public void ClearProcessedCopy()
        {
            if (ProcessedImage != null && !object.ReferenceEquals(ProcessedImage, OriginalImage))
            {
                try { ProcessedImage.Dispose(); } catch { }
            }
            ProcessedImage = null;
            ProcessedFilePath = null;
            IsProcessed = false;
            LastProcessedColorArgb = 0;
        }

        public void DisposeAll()
        {
            ClearProcessedCopy();
            if (OriginalImage != null)
            {
                try { OriginalImage.Dispose(); } catch { }
                OriginalImage = null;
            }
            if (Image != null)
            {
                try { Image.Dispose(); } catch { }
                Image = null;
            }
        }
    }

    /// <summary>
    /// Windows Forms Dialog allowing manual per-photo copy configuration and selection
    /// (e.g. Photo 1 = 6 copies, Photo 2 = 1 copy, Photo 3 = 1 copy for 8 slots)
    /// Created by @unfiltered.vijudo
    /// </summary>
    public class CopiesManagerDialog : Form
    {
        private List<PhotoItem> photos;
        private int totalSlots;
        private bool autoBgEnabled;
        private List<NumericUpDown> numInputs = new List<NumericUpDown>();
        private List<CheckBox> chkSelectedInputs = new List<CheckBox>();
        private Label lblTotalStatus;

        public CopiesManagerDialog(List<PhotoItem> loadedPhotos, int totalSlots, bool autoBgActive)
        {
            this.photos = loadedPhotos;
            this.totalSlots = totalSlots;
            this.autoBgEnabled = autoBgActive;
            InitializeDialog();
        }

        private void InitializeDialog()
        {
            this.Text = "Multi-Photo Copies Manager - @unfiltered.vijudo";
            this.Size = new Size(640, 560);
            this.MinimumSize = new Size(580, 460);
            this.StartPosition = FormStartPosition.CenterParent;
            this.FormBorderStyle = FormBorderStyle.Sizable;
            this.MaximizeBox = true;
            this.MinimizeBox = false;
            this.BackColor = Color.FromArgb(245, 247, 250);
            this.Font = new Font("Segoe UI", 9F, FontStyle.Regular);

            Panel headerPanel = new Panel
            {
                Dock = DockStyle.Top,
                Height = 110,
                BackColor = Color.FromArgb(15, 30, 60),
                Padding = new Padding(12, 8, 12, 6)
            };

            Label lblTitle = new Label
            {
                Text = "MANUAL PHOTO COPIES & SELECTION ALLOCATION",
                Font = new Font("Segoe UI", 10F, FontStyle.Bold),
                ForeColor = Color.FromArgb(255, 215, 0),
                AutoSize = true,
                Location = new Point(14, 8)
            };
            Label lblDesc = new Label
            {
                Text = string.Format("Set exact copies for each photo on 4x6 paper ({0} slots total on sheet)", totalSlots),
                Font = new Font("Segoe UI", 8.25F),
                ForeColor = Color.FromArgb(200, 220, 255),
                AutoSize = true,
                Location = new Point(14, 30)
            };

            FlowLayoutPanel flowPresets = new FlowLayoutPanel
            {
                Location = new Point(10, 58),
                Size = new Size(600, 44),
                BackColor = Color.Transparent,
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
            };

            Button btnPreset611 = new Button
            {
                Text = totalSlots == 8 ? "6 + 1 + 1 (8 Slots)" : "Majority (6+1+1)",
                Font = new Font("Segoe UI", 8.25F, FontStyle.Bold),
                BackColor = Color.FromArgb(230, 240, 255),
                ForeColor = Color.FromArgb(0, 70, 180),
                AutoSize = true,
                Height = 30,
                Cursor = Cursors.Hand
            };
            btnPreset611.Click += (s, e) =>
            {
                if (photos.Count == 0) return;
                if (totalSlots == 8)
                {
                    if (numInputs.Count > 0) numInputs[0].Value = 6;
                    if (numInputs.Count > 1) numInputs[1].Value = 1;
                    if (numInputs.Count > 2) numInputs[2].Value = 1;
                    for (int i = 3; i < numInputs.Count; i++) numInputs[i].Value = 0;
                }
                else
                {
                    int mainCopies = Math.Max(1, totalSlots - (photos.Count - 1));
                    if (numInputs.Count > 0) numInputs[0].Value = Math.Min(totalSlots, mainCopies);
                    for (int i = 1; i < numInputs.Count; i++) numInputs[i].Value = 1;
                }
                UpdateTotalStatus();
            };

            Button btnPreset5111 = new Button
            {
                Text = "5 + 1 + 1 + 1",
                Font = new Font("Segoe UI", 8.25F),
                AutoSize = true,
                Height = 30,
                Cursor = Cursors.Hand
            };
            btnPreset5111.Click += (s, e) =>
            {
                if (numInputs.Count > 0) numInputs[0].Value = Math.Min(totalSlots, 5);
                if (numInputs.Count > 1) numInputs[1].Value = 1;
                if (numInputs.Count > 2) numInputs[2].Value = 1;
                if (numInputs.Count > 3) numInputs[3].Value = 1;
                for (int i = 4; i < numInputs.Count; i++) numInputs[i].Value = 0;
                UpdateTotalStatus();
            };

            Button btnPreset5050 = new Button
            {
                Text = "50/50 Split",
                Font = new Font("Segoe UI", 8.25F),
                AutoSize = true,
                Height = 30,
                Cursor = Cursors.Hand
            };
            btnPreset5050.Click += (s, e) =>
            {
                if (photos.Count < 2) return;
                int half = totalSlots / 2;
                if (numInputs.Count > 0) numInputs[0].Value = half;
                if (numInputs.Count > 1) numInputs[1].Value = totalSlots - half;
                for (int i = 2; i < numInputs.Count; i++) numInputs[i].Value = 0;
                UpdateTotalStatus();
            };

            Button btnPresetEqual = new Button
            {
                Text = "Equal Split",
                Font = new Font("Segoe UI", 8.25F),
                AutoSize = true,
                Height = 30,
                Cursor = Cursors.Hand
            };
            btnPresetEqual.Click += (s, e) =>
            {
                if (photos.Count == 0) return;
                int perPhoto = totalSlots / photos.Count;
                int rem = totalSlots % photos.Count;
                for (int i = 0; i < numInputs.Count; i++)
                {
                    numInputs[i].Value = perPhoto + (i < rem ? 1 : 0);
                }
                UpdateTotalStatus();
            };

            Button btnPresetAllOne = new Button
            {
                Text = "All Photo 1",
                Font = new Font("Segoe UI", 8.25F),
                AutoSize = true,
                Height = 30,
                Cursor = Cursors.Hand
            };
            btnPresetAllOne.Click += (s, e) =>
            {
                if (numInputs.Count > 0) numInputs[0].Value = totalSlots;
                for (int i = 1; i < numInputs.Count; i++) numInputs[i].Value = 0;
                UpdateTotalStatus();
            };

            flowPresets.Controls.Add(btnPreset611);
            flowPresets.Controls.Add(btnPreset5111);
            flowPresets.Controls.Add(btnPreset5050);
            flowPresets.Controls.Add(btnPresetEqual);
            flowPresets.Controls.Add(btnPresetAllOne);

            headerPanel.Controls.Add(lblTitle);
            headerPanel.Controls.Add(lblDesc);
            headerPanel.Controls.Add(flowPresets);

            Panel bottomPanel = new Panel
            {
                Dock = DockStyle.Bottom,
                Height = 55,
                BackColor = Color.White,
                Padding = new Padding(15, 10, 15, 10)
            };

            lblTotalStatus = new Label
            {
                AutoSize = true,
                Font = new Font("Segoe UI", 9.5F, FontStyle.Bold),
                Location = new Point(15, 16)
            };

            FlowLayoutPanel flowButtons = new FlowLayoutPanel
            {
                Dock = DockStyle.Right,
                FlowDirection = FlowDirection.RightToLeft,
                Width = 260,
                Height = 45,
                Padding = new Padding(0, 8, 10, 0),
                BackColor = Color.Transparent
            };

            Button btnCancel = new Button
            {
                Text = "Cancel",
                Size = new Size(85, 34),
                DialogResult = DialogResult.Cancel,
                Cursor = Cursors.Hand
            };

            Button btnOk = new Button
            {
                Text = "APPLY COPIES",
                Font = new Font("Segoe UI", 9.75F, FontStyle.Bold),
                BackColor = Color.FromArgb(0, 102, 204),
                ForeColor = Color.White,
                Size = new Size(140, 34),
                Cursor = Cursors.Hand
            };
            btnOk.Click += (s, e) =>
            {
                for (int i = 0; i < photos.Count && i < numInputs.Count; i++)
                {
                    var num = numInputs[i];
                    int val = (int)num.Value;
                    int typedVal = 0;
                    if (int.TryParse(num.Text, out typedVal))
                    {
                        val = typedVal;
                    }
                    photos[i].Copies = Math.Max(0, Math.Min(totalSlots, val));
                    if (i < chkSelectedInputs.Count)
                    {
                        photos[i].IsSelected = chkSelectedInputs[i].Checked;
                    }
                }
                this.DialogResult = DialogResult.OK;
            };

            flowButtons.Controls.Add(btnCancel);
            flowButtons.Controls.Add(btnOk);

            bottomPanel.Controls.Add(lblTotalStatus);
            bottomPanel.Controls.Add(flowButtons);

            this.AcceptButton = btnOk;
            this.CancelButton = btnCancel;

            Panel listContainer = new Panel
            {
                Dock = DockStyle.Fill,
                AutoScroll = true,
                BackColor = Color.FromArgb(245, 247, 250),
                Padding = new Padding(12, 12, 12, 12)
            };
            listContainer.MouseEnter += (s, e) => { if (!listContainer.Focused) listContainer.Focus(); };

            int yOffset = 10;
            for (int i = 0; i < photos.Count; i++)
            {
                int index = i;
                PhotoItem item = photos[i];
                Bitmap displayThumb = item.GetDisplayImage(autoBgEnabled);

                Panel itemRow = new Panel
                {
                    Size = new Size(585, 76),
                    Location = new Point(12, yOffset),
                    BackColor = Color.White,
                    BorderStyle = BorderStyle.FixedSingle,
                    Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
                };

                PictureBox pbThumb = new PictureBox
                {
                    Size = new Size(64, 64),
                    Location = new Point(6, 6),
                    SizeMode = PictureBoxSizeMode.Zoom,
                    Image = displayThumb,
                    BorderStyle = BorderStyle.FixedSingle
                };

                Label lblPhotoName = new Label
                {
                    Text = string.Format("Photo {0}: {1}", index + 1, item.FileName),
                    Font = new Font("Segoe UI", 9.5F, FontStyle.Bold),
                    Location = new Point(78, 8),
                    Size = new Size(165, 20),
                    AutoEllipsis = true
                };

                Label lblDim = new Label
                {
                    Text = string.Format("{0} x {1} px {2}",
                        displayThumb != null ? displayThumb.Width : 0,
                        displayThumb != null ? displayThumb.Height : 0,
                        item.IsProcessed ? "[BG Removed]" : ""),
                    Font = new Font("Segoe UI", 7.75F),
                    ForeColor = item.IsProcessed ? Color.FromArgb(0, 115, 50) : Color.Gray,
                    Location = new Point(78, 30),
                    Size = new Size(165, 16)
                };

                CheckBox chkSel = new CheckBox
                {
                    Text = "Selected for Auto BG",
                    Checked = item.IsSelected,
                    Font = new Font("Segoe UI", 7.75F),
                    ForeColor = Color.FromArgb(0, 85, 185),
                    Location = new Point(80, 48),
                    AutoSize = true
                };
                chkSelectedInputs.Add(chkSel);

                NumericUpDown num = new NumericUpDown
                {
                    Minimum = 0,
                    Maximum = totalSlots,
                    Value = Math.Min(totalSlots, Math.Max(0, item.Copies)),
                    Location = new Point(252, 24),
                    Size = new Size(55, 28),
                    Font = new Font("Segoe UI", 11F, FontStyle.Bold)
                };
                num.ValueChanged += (s, e) => UpdateTotalStatus();
                numInputs.Add(num);

                Label lblCopyTag = new Label
                {
                    Text = "copies",
                    Font = new Font("Segoe UI", 8.25F),
                    ForeColor = Color.Gray,
                    Location = new Point(312, 28),
                    AutoSize = true
                };

                Button btnQuick6 = new Button
                {
                    Text = "6",
                    Font = new Font("Segoe UI", 8.5F, FontStyle.Bold),
                    BackColor = Color.FromArgb(235, 245, 255),
                    ForeColor = Color.FromArgb(0, 80, 200),
                    Location = new Point(360, 22),
                    Size = new Size(34, 30),
                    Cursor = Cursors.Hand
                };
                btnQuick6.Click += (s, e) => { num.Value = Math.Min(totalSlots, 6); UpdateTotalStatus(); };

                Button btnQuick1 = new Button
                {
                    Text = "1",
                    Font = new Font("Segoe UI", 8.5F),
                    Location = new Point(397, 22),
                    Size = new Size(34, 30),
                    Cursor = Cursors.Hand
                };
                btnQuick1.Click += (s, e) => { num.Value = Math.Min(totalSlots, 1); UpdateTotalStatus(); };

                Button btnQuick0 = new Button
                {
                    Text = "0",
                    Font = new Font("Segoe UI", 8.5F),
                    Location = new Point(434, 22),
                    Size = new Size(34, 30),
                    Cursor = Cursors.Hand
                };
                btnQuick0.Click += (s, e) => { num.Value = 0; UpdateTotalStatus(); };

                Button btnAddRest = new Button
                {
                    Text = "+ Rest",
                    Font = new Font("Segoe UI", 8F, FontStyle.Bold),
                    BackColor = Color.FromArgb(235, 248, 240),
                    ForeColor = Color.FromArgb(0, 130, 60),
                    Location = new Point(473, 22),
                    Size = new Size(58, 30),
                    Cursor = Cursors.Hand
                };
                btnAddRest.Click += (s, e) =>
                {
                    int curSum = 0;
                    foreach (var n in numInputs) curSum += (int)n.Value;
                    int diff = totalSlots - curSum;
                    if (diff > 0)
                    {
                        num.Value = Math.Min(totalSlots, num.Value + diff);
                    }
                };

                itemRow.Controls.Add(pbThumb);
                itemRow.Controls.Add(lblPhotoName);
                itemRow.Controls.Add(lblDim);
                itemRow.Controls.Add(chkSel);
                itemRow.Controls.Add(num);
                itemRow.Controls.Add(lblCopyTag);
                itemRow.Controls.Add(btnQuick6);
                itemRow.Controls.Add(btnQuick1);
                itemRow.Controls.Add(btnQuick0);
                itemRow.Controls.Add(btnAddRest);

                listContainer.Controls.Add(itemRow);
                yOffset += 84;
            }

            listContainer.AutoScrollMinSize = new Size(560, yOffset + 15);

            this.Controls.Add(listContainer);
            this.Controls.Add(bottomPanel);
            this.Controls.Add(headerPanel);

            UpdateTotalStatus();
        }

        private void UpdateTotalStatus()
        {
            int currentTotal = 0;
            foreach (var num in numInputs)
            {
                currentTotal += (int)num.Value;
            }

            if (currentTotal == totalSlots)
            {
                lblTotalStatus.Text = string.Format("✓ Exact Fit: {0} / {1} slots allocated (100% Filled)", currentTotal, totalSlots);
                lblTotalStatus.ForeColor = Color.FromArgb(0, 130, 40);
            }
            else if (currentTotal < totalSlots)
            {
                lblTotalStatus.Text = string.Format("⚠ {0} / {1} slots ({2} remaining empty)", currentTotal, totalSlots, totalSlots - currentTotal);
                lblTotalStatus.ForeColor = Color.FromArgb(180, 100, 0);
            }
            else
            {
                lblTotalStatus.Text = string.Format("⚠ Over allocated: {0} / {1} slots", currentTotal, totalSlots);
                lblTotalStatus.ForeColor = Color.Red;
            }
        }
    }

    /// <summary>
    /// Software Branding and Attribution Subsystem
    /// Created by @unfiltered.vijudo
    /// </summary>
    public static class SecurityGuard
    {
        public static readonly string ExpectedAuthor = "@unfiltered.vijudo";

        public static void VerifyBootstrapSignature()
        {
            // Safe startup check
        }

        public static void EnforceIntegrity(Form form, Label lblAuthor, Label lblTitle, Label lblLogo)
        {
            try
            {
                if (lblAuthor != null && string.IsNullOrEmpty(lblAuthor.Text))
                {
                    lblAuthor.Text = "@unfiltered.vijudo";
                }
                if (lblLogo != null)
                {
                    lblLogo.Text = "V";
                }
            }
            catch { }
        }

        public static void VerifyActiveAuthor(Label lblAuthor)
        {
            // Safe runtime verification
        }
    }
}
