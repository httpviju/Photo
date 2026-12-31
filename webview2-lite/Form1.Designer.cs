namespace Photo4x6
{
    partial class Form1
    {
        private System.ComponentModel.IContainer components = null;

        protected override void Dispose(bool disposing)
        {
            if (disposing && (components != null))
            {
                components.Dispose();
            }
            base.Dispose(disposing);
        }

        #region Windows Form Designer generated code

        private void InitializeComponent()
        {
            this.panelAuthorBanner = new System.Windows.Forms.Panel();
            this.lblVLogoBadge = new System.Windows.Forms.Label();
            this.lblAuthorTitle = new System.Windows.Forms.Label();
            this.lblAuthorName = new System.Windows.Forms.Label();
            this.lblBannerBadge = new System.Windows.Forms.Label();
            this.groupBoxControls = new System.Windows.Forms.GroupBox();
            this.btnSelectPhoto = new System.Windows.Forms.Button();
            this.lblPhotoPath = new System.Windows.Forms.Label();
            this.btnManageCopies = new System.Windows.Forms.Button();
            this.lblCopiesSummary = new System.Windows.Forms.Label();
            this.lblLayout = new System.Windows.Forms.Label();
            this.cmbLayout = new System.Windows.Forms.ComboBox();
            this.lblQuantity = new System.Windows.Forms.Label();
            this.numQuantity = new System.Windows.Forms.NumericUpDown();
            this.chkCutLines = new System.Windows.Forms.CheckBox();
            this.chkBorder = new System.Windows.Forms.CheckBox();
            this.chkFitPhoto = new System.Windows.Forms.CheckBox();
            this.btnRotate = new System.Windows.Forms.Button();
            this.groupBoxAutoBg = new System.Windows.Forms.GroupBox();
            this.chkAutoBg = new System.Windows.Forms.CheckBox();
            this.lblApplyTo = new System.Windows.Forms.Label();
            this.cmbApplyTo = new System.Windows.Forms.ComboBox();
            this.lblBgColor = new System.Windows.Forms.Label();
            this.pnlBgColorPreview = new System.Windows.Forms.Panel();
            this.btnSelectBgColor = new System.Windows.Forms.Button();
            this.btnApplyBg = new System.Windows.Forms.Button();
            this.btnRestoreOriginal = new System.Windows.Forms.Button();
            this.progressBarBg = new System.Windows.Forms.ProgressBar();
            this.lblBgStatus = new System.Windows.Forms.Label();
            this.btnPrint = new System.Windows.Forms.Button();
            this.btnSave = new System.Windows.Forms.Button();
            this.lblInfo = new System.Windows.Forms.Label();
            this.panelPreview = new System.Windows.Forms.Panel();
            this.picPreview = new System.Windows.Forms.PictureBox();
            this.panelAuthorBanner.SuspendLayout();
            this.groupBoxControls.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)(this.numQuantity)).BeginInit();
            this.groupBoxAutoBg.SuspendLayout();
            this.panelPreview.SuspendLayout();
            ((System.ComponentModel.ISupportInitialize)(this.picPreview)).BeginInit();
            this.SuspendLayout();
            // 
            // panelAuthorBanner
            // 
            this.panelAuthorBanner.Anchor = ((System.Windows.Forms.AnchorStyles)(((System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Left) 
            | System.Windows.Forms.AnchorStyles.Right)));
            this.panelAuthorBanner.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(20)))), ((int)(((byte)(35)))), ((int)(((byte)(65)))));
            this.panelAuthorBanner.BorderStyle = System.Windows.Forms.BorderStyle.FixedSingle;
            this.panelAuthorBanner.Controls.Add(this.lblVLogoBadge);
            this.panelAuthorBanner.Controls.Add(this.lblBannerBadge);
            this.panelAuthorBanner.Controls.Add(this.lblAuthorName);
            this.panelAuthorBanner.Controls.Add(this.lblAuthorTitle);
            this.panelAuthorBanner.Location = new System.Drawing.Point(12, 10);
            this.panelAuthorBanner.Name = "panelAuthorBanner";
            this.panelAuthorBanner.Size = new System.Drawing.Size(796, 42);
            this.panelAuthorBanner.TabIndex = 2;
            // 
            // lblVLogoBadge
            // 
            this.lblVLogoBadge.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(10)))), ((int)(((byte)(25)))), ((int)(((byte)(55)))));
            this.lblVLogoBadge.BorderStyle = System.Windows.Forms.BorderStyle.FixedSingle;
            this.lblVLogoBadge.Font = new System.Drawing.Font("Arial Black", 13F, System.Drawing.FontStyle.Bold, System.Drawing.GraphicsUnit.Point, ((byte)(0)));
            this.lblVLogoBadge.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(255)))), ((int)(((byte)(204)))), ((int)(((byte)(0)))));
            this.lblVLogoBadge.Location = new System.Drawing.Point(8, 6);
            this.lblVLogoBadge.Name = "lblVLogoBadge";
            this.lblVLogoBadge.Size = new System.Drawing.Size(30, 28);
            this.lblVLogoBadge.TabIndex = 3;
            this.lblVLogoBadge.Text = "V";
            this.lblVLogoBadge.TextAlign = System.Drawing.ContentAlignment.MiddleCenter;
            // 
            // lblAuthorTitle
            // 
            this.lblAuthorTitle.AutoSize = true;
            this.lblAuthorTitle.Font = new System.Drawing.Font("Segoe UI", 8.25F, System.Drawing.FontStyle.Bold);
            this.lblAuthorTitle.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(140)))), ((int)(((byte)(185)))), ((int)(((byte)(255)))));
            this.lblAuthorTitle.Location = new System.Drawing.Point(45, 5);
            this.lblAuthorTitle.Name = "lblAuthorTitle";
            this.lblAuthorTitle.Size = new System.Drawing.Size(124, 13);
            this.lblAuthorTitle.TabIndex = 0;
            this.lblAuthorTitle.Text = "SOFTWARE CREATED BY";
            // 
            // lblAuthorName
            // 
            this.lblAuthorName.AutoSize = true;
            this.lblAuthorName.Font = new System.Drawing.Font("Segoe UI", 11.25F, System.Drawing.FontStyle.Bold);
            this.lblAuthorName.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(255)))), ((int)(((byte)(215)))), ((int)(((byte)(0)))));
            this.lblAuthorName.Location = new System.Drawing.Point(44, 18);
            this.lblAuthorName.Name = "lblAuthorName";
            this.lblAuthorName.Size = new System.Drawing.Size(165, 20);
            this.lblAuthorName.TabIndex = 1;
            this.lblAuthorName.Text = "@unfiltered.vijudo";
            // 
            // lblBannerBadge
            // 
            this.lblBannerBadge.Anchor = ((System.Windows.Forms.AnchorStyles)((System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Right)));
            this.lblBannerBadge.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(30)))), ((int)(((byte)(55)))), ((int)(((byte)(100)))));
            this.lblBannerBadge.Font = new System.Drawing.Font("Segoe UI", 8.25F, System.Drawing.FontStyle.Bold);
            this.lblBannerBadge.ForeColor = System.Drawing.Color.White;
            this.lblBannerBadge.Location = new System.Drawing.Point(584, 8);
            this.lblBannerBadge.Name = "lblBannerBadge";
            this.lblBannerBadge.Size = new System.Drawing.Size(200, 24);
            this.lblBannerBadge.TabIndex = 2;
            this.lblBannerBadge.Text = "Photo 4x6 Print (300 DPI)";
            this.lblBannerBadge.TextAlign = System.Drawing.ContentAlignment.MiddleCenter;
            // 
            // groupBoxControls
            // 
            this.groupBoxControls.Controls.Add(this.btnSelectPhoto);
            this.groupBoxControls.Controls.Add(this.lblPhotoPath);
            this.groupBoxControls.Controls.Add(this.btnManageCopies);
            this.groupBoxControls.Controls.Add(this.lblCopiesSummary);
            this.groupBoxControls.Controls.Add(this.lblLayout);
            this.groupBoxControls.Controls.Add(this.cmbLayout);
            this.groupBoxControls.Controls.Add(this.lblQuantity);
            this.groupBoxControls.Controls.Add(this.numQuantity);
            this.groupBoxControls.Controls.Add(this.chkCutLines);
            this.groupBoxControls.Controls.Add(this.chkBorder);
            this.groupBoxControls.Controls.Add(this.chkFitPhoto);
            this.groupBoxControls.Controls.Add(this.btnRotate);
            this.groupBoxControls.Controls.Add(this.groupBoxAutoBg);
            this.groupBoxControls.Controls.Add(this.btnPrint);
            this.groupBoxControls.Controls.Add(this.btnSave);
            this.groupBoxControls.Controls.Add(this.lblInfo);
            this.groupBoxControls.Font = new System.Drawing.Font("Segoe UI", 9.75F, System.Drawing.FontStyle.Regular, System.Drawing.GraphicsUnit.Point, ((byte)(0)));
            this.groupBoxControls.Location = new System.Drawing.Point(12, 58);
            this.groupBoxControls.Name = "groupBoxControls";
            this.groupBoxControls.Size = new System.Drawing.Size(268, 712);
            this.groupBoxControls.TabIndex = 0;
            this.groupBoxControls.TabStop = false;
            this.groupBoxControls.Text = "Settings";
            // 
            // btnSelectPhoto
            // 
            this.btnSelectPhoto.Font = new System.Drawing.Font("Segoe UI", 9.75F, System.Drawing.FontStyle.Bold);
            this.btnSelectPhoto.Location = new System.Drawing.Point(16, 22);
            this.btnSelectPhoto.Name = "btnSelectPhoto";
            this.btnSelectPhoto.Size = new System.Drawing.Size(236, 34);
            this.btnSelectPhoto.TabIndex = 0;
            this.btnSelectPhoto.Text = "SELECT PHOTO(S)";
            this.btnSelectPhoto.UseVisualStyleBackColor = true;
            this.btnSelectPhoto.Click += new System.EventHandler(this.btnSelectPhoto_Click);
            // 
            // lblPhotoPath
            // 
            this.lblPhotoPath.AutoEllipsis = true;
            this.lblPhotoPath.Font = new System.Drawing.Font("Segoe UI", 8.25F);
            this.lblPhotoPath.ForeColor = System.Drawing.Color.DimGray;
            this.lblPhotoPath.Location = new System.Drawing.Point(16, 58);
            this.lblPhotoPath.Name = "lblPhotoPath";
            this.lblPhotoPath.Size = new System.Drawing.Size(236, 18);
            this.lblPhotoPath.TabIndex = 1;
            this.lblPhotoPath.Text = "No photo selected";
            // 
            // btnManageCopies
            // 
            this.btnManageCopies.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(235)))), ((int)(((byte)(243)))), ((int)(((byte)(255)))));
            this.btnManageCopies.Font = new System.Drawing.Font("Segoe UI", 9F, System.Drawing.FontStyle.Bold);
            this.btnManageCopies.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(0)))), ((int)(((byte)(80)))), ((int)(((byte)(200)))));
            this.btnManageCopies.Location = new System.Drawing.Point(16, 78);
            this.btnManageCopies.Name = "btnManageCopies";
            this.btnManageCopies.Size = new System.Drawing.Size(236, 28);
            this.btnManageCopies.TabIndex = 2;
            this.btnManageCopies.Text = "MANAGE COPIES (6 + 1 + 1)";
            this.btnManageCopies.UseVisualStyleBackColor = false;
            this.btnManageCopies.Click += new System.EventHandler(this.btnManageCopies_Click);
            // 
            // lblCopiesSummary
            // 
            this.lblCopiesSummary.AutoEllipsis = true;
            this.lblCopiesSummary.Font = new System.Drawing.Font("Segoe UI", 8F, System.Drawing.FontStyle.Regular);
            this.lblCopiesSummary.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(20)))), ((int)(((byte)(120)))), ((int)(((byte)(60)))));
            this.lblCopiesSummary.Location = new System.Drawing.Point(16, 108);
            this.lblCopiesSummary.Name = "lblCopiesSummary";
            this.lblCopiesSummary.Size = new System.Drawing.Size(236, 16);
            this.lblCopiesSummary.TabIndex = 3;
            this.lblCopiesSummary.Text = "Allocated: 1 Photo (8 copies)";
            // 
            // lblLayout
            // 
            this.lblLayout.AutoSize = true;
            this.lblLayout.Location = new System.Drawing.Point(13, 126);
            this.lblLayout.Name = "lblLayout";
            this.lblLayout.Size = new System.Drawing.Size(50, 17);
            this.lblLayout.TabIndex = 4;
            this.lblLayout.Text = "Layout:";
            // 
            // cmbLayout
            // 
            this.cmbLayout.DropDownStyle = System.Windows.Forms.ComboBoxStyle.DropDownList;
            this.cmbLayout.FormattingEnabled = true;
            this.cmbLayout.Items.AddRange(new object[] {
            "1 Photo",
            "Wallet (2)",
            "2 Photo",
            "4 Photo",
            "8 Photo",
            "16 Photo",
            "35 × 45 mm ID (6)",
            "25 × 36 mm ID (8)"});
            this.cmbLayout.Location = new System.Drawing.Point(16, 145);
            this.cmbLayout.Name = "cmbLayout";
            this.cmbLayout.Size = new System.Drawing.Size(236, 25);
            this.cmbLayout.TabIndex = 5;
            this.cmbLayout.SelectedIndexChanged += new System.EventHandler(this.cmbLayout_SelectedIndexChanged);
            // 
            // lblQuantity
            // 
            this.lblQuantity.AutoSize = true;
            this.lblQuantity.Location = new System.Drawing.Point(13, 175);
            this.lblQuantity.Name = "lblQuantity";
            this.lblQuantity.Size = new System.Drawing.Size(117, 17);
            this.lblQuantity.TabIndex = 6;
            this.lblQuantity.Text = "Quantity (Sheets):";
            // 
            // numQuantity
            // 
            this.numQuantity.Location = new System.Drawing.Point(140, 173);
            this.numQuantity.Minimum = new decimal(new int[] { 1, 0, 0, 0 });
            this.numQuantity.Maximum = new decimal(new int[] { 999, 0, 0, 0 });
            this.numQuantity.Name = "numQuantity";
            this.numQuantity.Size = new System.Drawing.Size(112, 25);
            this.numQuantity.TabIndex = 7;
            this.numQuantity.Value = new decimal(new int[] { 1, 0, 0, 0 });
            // 
            // chkCutLines
            // 
            this.chkCutLines.AutoSize = true;
            this.chkCutLines.Location = new System.Drawing.Point(16, 202);
            this.chkCutLines.Name = "chkCutLines";
            this.chkCutLines.Size = new System.Drawing.Size(126, 21);
            this.chkCutLines.TabIndex = 8;
            this.chkCutLines.Text = "Show Cut Guides";
            this.chkCutLines.UseVisualStyleBackColor = true;
            this.chkCutLines.CheckedChanged += new System.EventHandler(this.chkCutLines_CheckedChanged);
            // 
            // chkBorder
            // 
            this.chkBorder.AutoSize = true;
            this.chkBorder.Location = new System.Drawing.Point(16, 224);
            this.chkBorder.Name = "chkBorder";
            this.chkBorder.Size = new System.Drawing.Size(139, 21);
            this.chkBorder.TabIndex = 9;
            this.chkBorder.Text = "Thin Photo Border";
            this.chkBorder.UseVisualStyleBackColor = true;
            this.chkBorder.CheckedChanged += new System.EventHandler(this.chkBorder_CheckedChanged);
            // 
            // chkFitPhoto
            // 
            this.chkFitPhoto.AutoSize = true;
            this.chkFitPhoto.Location = new System.Drawing.Point(16, 246);
            this.chkFitPhoto.Name = "chkFitPhoto";
            this.chkFitPhoto.Size = new System.Drawing.Size(210, 21);
            this.chkFitPhoto.TabIndex = 10;
            this.chkFitPhoto.Text = "Fit Full Photo (No Crop / Fit)";
            this.chkFitPhoto.UseVisualStyleBackColor = true;
            this.chkFitPhoto.CheckedChanged += new System.EventHandler(this.chkFitPhoto_CheckedChanged);
            // 
            // btnRotate
            // 
            this.btnRotate.Location = new System.Drawing.Point(16, 270);
            this.btnRotate.Name = "btnRotate";
            this.btnRotate.Size = new System.Drawing.Size(236, 26);
            this.btnRotate.TabIndex = 11;
            this.btnRotate.Text = "Rotate Photos 90°";
            this.btnRotate.UseVisualStyleBackColor = true;
            this.btnRotate.Click += new System.EventHandler(this.btnRotate_Click);
            // 
            // groupBoxAutoBg
            // 
            this.groupBoxAutoBg.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(244)))), ((int)(((byte)(248)))), ((int)(((byte)(254)))));
            this.groupBoxAutoBg.Controls.Add(this.chkAutoBg);
            this.groupBoxAutoBg.Controls.Add(this.lblApplyTo);
            this.groupBoxAutoBg.Controls.Add(this.cmbApplyTo);
            this.groupBoxAutoBg.Controls.Add(this.lblBgColor);
            this.groupBoxAutoBg.Controls.Add(this.pnlBgColorPreview);
            this.groupBoxAutoBg.Controls.Add(this.btnSelectBgColor);
            this.groupBoxAutoBg.Controls.Add(this.btnApplyBg);
            this.groupBoxAutoBg.Controls.Add(this.btnRestoreOriginal);
            this.groupBoxAutoBg.Controls.Add(this.progressBarBg);
            this.groupBoxAutoBg.Controls.Add(this.lblBgStatus);
            this.groupBoxAutoBg.Font = new System.Drawing.Font("Segoe UI", 8.75F, System.Drawing.FontStyle.Bold);
            this.groupBoxAutoBg.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(15)))), ((int)(((byte)(45)))), ((int)(((byte)(95)))));
            this.groupBoxAutoBg.Location = new System.Drawing.Point(12, 302);
            this.groupBoxAutoBg.Name = "groupBoxAutoBg";
            this.groupBoxAutoBg.Size = new System.Drawing.Size(244, 214);
            this.groupBoxAutoBg.TabIndex = 12;
            this.groupBoxAutoBg.TabStop = false;
            this.groupBoxAutoBg.Text = "Auto Background Removal";
            // 
            // chkAutoBg
            // 
            this.chkAutoBg.AutoSize = true;
            this.chkAutoBg.Font = new System.Drawing.Font("Segoe UI", 8.75F, System.Drawing.FontStyle.Bold);
            this.chkAutoBg.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(0)))), ((int)(((byte)(85)))), ((int)(((byte)(185)))));
            this.chkAutoBg.Location = new System.Drawing.Point(10, 20);
            this.chkAutoBg.Name = "chkAutoBg";
            this.chkAutoBg.Size = new System.Drawing.Size(172, 19);
            this.chkAutoBg.TabIndex = 0;
            this.chkAutoBg.Text = "Auto BG Removal ON/OFF";
            this.chkAutoBg.UseVisualStyleBackColor = true;
            this.chkAutoBg.CheckedChanged += new System.EventHandler(this.chkAutoBg_CheckedChanged);
            // 
            // lblApplyTo
            // 
            this.lblApplyTo.AutoSize = true;
            this.lblApplyTo.Font = new System.Drawing.Font("Segoe UI", 8.25F, System.Drawing.FontStyle.Regular);
            this.lblApplyTo.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(40)))), ((int)(((byte)(40)))), ((int)(((byte)(40)))));
            this.lblApplyTo.Location = new System.Drawing.Point(8, 46);
            this.lblApplyTo.Name = "lblApplyTo";
            this.lblApplyTo.Size = new System.Drawing.Size(53, 13);
            this.lblApplyTo.TabIndex = 1;
            this.lblApplyTo.Text = "Apply To:";
            // 
            // cmbApplyTo
            // 
            this.cmbApplyTo.DropDownStyle = System.Windows.Forms.ComboBoxStyle.DropDownList;
            this.cmbApplyTo.Font = new System.Drawing.Font("Segoe UI", 8.25F, System.Drawing.FontStyle.Regular);
            this.cmbApplyTo.FormattingEnabled = true;
            this.cmbApplyTo.Items.AddRange(new object[] {
            "Selected Photos",
            "All Imported Photos"});
            this.cmbApplyTo.Location = new System.Drawing.Point(68, 42);
            this.cmbApplyTo.Name = "cmbApplyTo";
            this.cmbApplyTo.Size = new System.Drawing.Size(166, 21);
            this.cmbApplyTo.TabIndex = 2;
            // 
            // lblBgColor
            // 
            this.lblBgColor.AutoSize = true;
            this.lblBgColor.Font = new System.Drawing.Font("Segoe UI", 8.25F, System.Drawing.FontStyle.Regular);
            this.lblBgColor.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(40)))), ((int)(((byte)(40)))), ((int)(((byte)(40)))));
            this.lblBgColor.Location = new System.Drawing.Point(8, 74);
            this.lblBgColor.Name = "lblBgColor";
            this.lblBgColor.Size = new System.Drawing.Size(54, 13);
            this.lblBgColor.TabIndex = 3;
            this.lblBgColor.Text = "BG Color:";
            // 
            // pnlBgColorPreview
            // 
            this.pnlBgColorPreview.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(173)))), ((int)(((byte)(216)))), ((int)(((byte)(230)))));
            this.pnlBgColorPreview.BorderStyle = System.Windows.Forms.BorderStyle.FixedSingle;
            this.pnlBgColorPreview.Cursor = System.Windows.Forms.Cursors.Hand;
            this.pnlBgColorPreview.Location = new System.Drawing.Point(68, 70);
            this.pnlBgColorPreview.Name = "pnlBgColorPreview";
            this.pnlBgColorPreview.Size = new System.Drawing.Size(36, 22);
            this.pnlBgColorPreview.TabIndex = 4;
            this.pnlBgColorPreview.Click += new System.EventHandler(this.btnSelectBgColor_Click);
            // 
            // btnSelectBgColor
            // 
            this.btnSelectBgColor.Font = new System.Drawing.Font("Segoe UI", 8F, System.Drawing.FontStyle.Regular);
            this.btnSelectBgColor.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(20)))), ((int)(((byte)(40)))), ((int)(((byte)(80)))));
            this.btnSelectBgColor.Location = new System.Drawing.Point(110, 69);
            this.btnSelectBgColor.Name = "btnSelectBgColor";
            this.btnSelectBgColor.Size = new System.Drawing.Size(124, 24);
            this.btnSelectBgColor.TabIndex = 5;
            this.btnSelectBgColor.Text = "Light Blue (Change)";
            this.btnSelectBgColor.UseVisualStyleBackColor = true;
            this.btnSelectBgColor.Click += new System.EventHandler(this.btnSelectBgColor_Click);
            // 
            // btnApplyBg
            // 
            this.btnApplyBg.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(0)))), ((int)(((byte)(110)))), ((int)(((byte)(215)))));
            this.btnApplyBg.Font = new System.Drawing.Font("Segoe UI", 8.25F, System.Drawing.FontStyle.Bold);
            this.btnApplyBg.ForeColor = System.Drawing.Color.White;
            this.btnApplyBg.Location = new System.Drawing.Point(10, 100);
            this.btnApplyBg.Name = "btnApplyBg";
            this.btnApplyBg.Size = new System.Drawing.Size(114, 28);
            this.btnApplyBg.TabIndex = 6;
            this.btnApplyBg.Text = "Apply Background";
            this.btnApplyBg.UseVisualStyleBackColor = false;
            this.btnApplyBg.Click += new System.EventHandler(this.btnApplyBg_Click);
            // 
            // btnRestoreOriginal
            // 
            this.btnRestoreOriginal.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(245)))), ((int)(((byte)(245)))), ((int)(((byte)(245)))));
            this.btnRestoreOriginal.Font = new System.Drawing.Font("Segoe UI", 8.25F, System.Drawing.FontStyle.Regular);
            this.btnRestoreOriginal.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(60)))), ((int)(((byte)(60)))), ((int)(((byte)(60)))));
            this.btnRestoreOriginal.Location = new System.Drawing.Point(128, 100);
            this.btnRestoreOriginal.Name = "btnRestoreOriginal";
            this.btnRestoreOriginal.Size = new System.Drawing.Size(106, 28);
            this.btnRestoreOriginal.TabIndex = 7;
            this.btnRestoreOriginal.Text = "Restore Original";
            this.btnRestoreOriginal.UseVisualStyleBackColor = false;
            this.btnRestoreOriginal.Click += new System.EventHandler(this.btnRestoreOriginal_Click);
            // 
            // progressBarBg
            // 
            this.progressBarBg.Location = new System.Drawing.Point(10, 134);
            this.progressBarBg.Name = "progressBarBg";
            this.progressBarBg.Size = new System.Drawing.Size(224, 16);
            this.progressBarBg.TabIndex = 8;
            // 
            // lblBgStatus
            // 
            this.lblBgStatus.AutoEllipsis = true;
            this.lblBgStatus.Font = new System.Drawing.Font("Segoe UI", 7.75F, System.Drawing.FontStyle.Regular);
            this.lblBgStatus.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(45)))), ((int)(((byte)(65)))), ((int)(((byte)(95)))));
            this.lblBgStatus.Location = new System.Drawing.Point(10, 154);
            this.lblBgStatus.Name = "lblBgStatus";
            this.lblBgStatus.Size = new System.Drawing.Size(224, 54);
            this.lblBgStatus.TabIndex = 9;
            this.lblBgStatus.Text = "Status: Auto BG OFF (Original photos active)";
            // 
            // lblInfo
            // 
            this.lblInfo.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(240)))), ((int)(((byte)(243)))), ((int)(((byte)(246)))));
            this.lblInfo.BorderStyle = System.Windows.Forms.BorderStyle.FixedSingle;
            this.lblInfo.Font = new System.Drawing.Font("Segoe UI", 8F);
            this.lblInfo.ForeColor = System.Drawing.Color.FromArgb(((int)(((byte)(50)))), ((int)(((byte)(50)))), ((int)(((byte)(50)))));
            this.lblInfo.Location = new System.Drawing.Point(16, 522);
            this.lblInfo.Name = "lblInfo";
            this.lblInfo.Padding = new System.Windows.Forms.Padding(4);
            this.lblInfo.Size = new System.Drawing.Size(236, 86);
            this.lblInfo.TabIndex = 13;
            this.lblInfo.Text = "Paper: 4 x 6 inch (10 x 15 cm)\nResolution: 1200 x 1800 px (300 DPI)\nCreated by: @unfiltered.vijudo\nInstagram: instagram.com/unfiltered.vijudo";
            // 
            // btnPrint
            // 
            this.btnPrint.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(0)))), ((int)(((byte)(102)))), ((int)(((byte)(204)))));
            this.btnPrint.Font = new System.Drawing.Font("Segoe UI", 11.25F, System.Drawing.FontStyle.Bold);
            this.btnPrint.ForeColor = System.Drawing.Color.White;
            this.btnPrint.Location = new System.Drawing.Point(16, 616);
            this.btnPrint.Name = "btnPrint";
            this.btnPrint.Size = new System.Drawing.Size(236, 42);
            this.btnPrint.TabIndex = 14;
            this.btnPrint.Text = "PRINT (4x6)";
            this.btnPrint.UseVisualStyleBackColor = false;
            this.btnPrint.Click += new System.EventHandler(this.btnPrint_Click);
            // 
            // btnSave
            // 
            this.btnSave.Font = new System.Drawing.Font("Segoe UI", 9.75F);
            this.btnSave.Location = new System.Drawing.Point(16, 664);
            this.btnSave.Name = "btnSave";
            this.btnSave.Size = new System.Drawing.Size(236, 36);
            this.btnSave.TabIndex = 15;
            this.btnSave.Text = "SAVE (JPG 300 DPI)";
            this.btnSave.UseVisualStyleBackColor = true;
            this.btnSave.Click += new System.EventHandler(this.btnSave_Click);
            // 
            // panelPreview
            // 
            this.panelPreview.Anchor = ((System.Windows.Forms.AnchorStyles)((((System.Windows.Forms.AnchorStyles.Top | System.Windows.Forms.AnchorStyles.Bottom) 
            | System.Windows.Forms.AnchorStyles.Left) 
            | System.Windows.Forms.AnchorStyles.Right)));
            this.panelPreview.AutoScroll = true;
            this.panelPreview.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(220)))), ((int)(((byte)(224)))), ((int)(((byte)(230)))));
            this.panelPreview.BorderStyle = System.Windows.Forms.BorderStyle.Fixed3D;
            this.panelPreview.Controls.Add(this.picPreview);
            this.panelPreview.Location = new System.Drawing.Point(290, 58);
            this.panelPreview.Name = "panelPreview";
            this.panelPreview.Size = new System.Drawing.Size(518, 712);
            this.panelPreview.TabIndex = 1;
            // 
            // picPreview
            // 
            this.picPreview.BackColor = System.Drawing.Color.White;
            this.picPreview.Location = new System.Drawing.Point(24, 20);
            this.picPreview.Name = "picPreview";
            this.picPreview.Size = new System.Drawing.Size(440, 660);
            this.picPreview.SizeMode = System.Windows.Forms.PictureBoxSizeMode.Zoom;
            this.picPreview.TabIndex = 0;
            this.picPreview.TabStop = false;
            // 
            // Form1
            // 
            this.AutoScaleDimensions = new System.Drawing.SizeF(6F, 13F);
            this.AutoScaleMode = System.Windows.Forms.AutoScaleMode.Font;
            this.BackColor = System.Drawing.Color.FromArgb(((int)(((byte)(240)))), ((int)(((byte)(240)))), ((int)(((byte)(240)))));
            this.ClientSize = new System.Drawing.Size(820, 782);
            this.Controls.Add(this.panelAuthorBanner);
            this.Controls.Add(this.panelPreview);
            this.Controls.Add(this.groupBoxControls);
            this.MinimumSize = new System.Drawing.Size(820, 795);
            this.Name = "Form1";
            this.StartPosition = System.Windows.Forms.FormStartPosition.CenterScreen;
            this.Text = "Photo 4x6 Print - Created by @unfiltered.vijudo - Windows 7/8/10/11 (.NET 4.8)";
            this.FormClosing += new System.Windows.Forms.FormClosingEventHandler(this.Form1_FormClosing);
            this.Load += new System.EventHandler(this.Form1_Load);
            this.panelAuthorBanner.ResumeLayout(false);
            this.panelAuthorBanner.PerformLayout();
            this.groupBoxControls.ResumeLayout(false);
            this.groupBoxControls.PerformLayout();
            ((System.ComponentModel.ISupportInitialize)(this.numQuantity)).EndInit();
            this.groupBoxAutoBg.ResumeLayout(false);
            this.groupBoxAutoBg.PerformLayout();
            this.panelPreview.ResumeLayout(false);
            ((System.ComponentModel.ISupportInitialize)(this.picPreview)).EndInit();
            this.ResumeLayout(false);

        }

        #endregion

        private System.Windows.Forms.Panel panelAuthorBanner;
        private System.Windows.Forms.Label lblVLogoBadge;
        private System.Windows.Forms.Label lblAuthorTitle;
        private System.Windows.Forms.Label lblAuthorName;
        private System.Windows.Forms.Label lblBannerBadge;
        private System.Windows.Forms.GroupBox groupBoxControls;
        private System.Windows.Forms.Button btnSelectPhoto;
        private System.Windows.Forms.Label lblPhotoPath;
        private System.Windows.Forms.Button btnManageCopies;
        private System.Windows.Forms.Label lblCopiesSummary;
        private System.Windows.Forms.Label lblLayout;
        private System.Windows.Forms.ComboBox cmbLayout;
        private System.Windows.Forms.Label lblQuantity;
        private System.Windows.Forms.NumericUpDown numQuantity;
        private System.Windows.Forms.CheckBox chkCutLines;
        private System.Windows.Forms.CheckBox chkBorder;
        private System.Windows.Forms.CheckBox chkFitPhoto;
        private System.Windows.Forms.Button btnRotate;
        private System.Windows.Forms.GroupBox groupBoxAutoBg;
        private System.Windows.Forms.CheckBox chkAutoBg;
        private System.Windows.Forms.Label lblApplyTo;
        private System.Windows.Forms.ComboBox cmbApplyTo;
        private System.Windows.Forms.Label lblBgColor;
        private System.Windows.Forms.Panel pnlBgColorPreview;
        private System.Windows.Forms.Button btnSelectBgColor;
        private System.Windows.Forms.Button btnApplyBg;
        private System.Windows.Forms.Button btnRestoreOriginal;
        private System.Windows.Forms.ProgressBar progressBarBg;
        private System.Windows.Forms.Label lblBgStatus;
        private System.Windows.Forms.Button btnPrint;
        private System.Windows.Forms.Button btnSave;
        private System.Windows.Forms.Label lblInfo;
        private System.Windows.Forms.Panel panelPreview;
        private System.Windows.Forms.PictureBox picPreview;
    }
}
