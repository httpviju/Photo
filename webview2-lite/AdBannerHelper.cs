using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net.Http;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Photo4x6
{
    /// <summary>
    /// Ads-only companion addon for the original unmodified Photo 4x6 Print Form1 UI.
    /// Keeps every original control, font, color, layout, and 300 DPI print engine untouched.
    /// Adds only:
    ///   - Bottom 728x90 Adsterra WebView2 banner
    ///   - Right 300x250 Adsterra WebView2 banner + Pro / Remove Ads button
    ///   - Subscription-only offline mode (Free mode requires internet; active Pro pass hides ads & works offline)
    /// </summary>
    public static class AdBannerHelper
    {
        private const string SiteBaseUrl = "https://heroic-meringue-5c8f93.netlify.app";
        private const string BottomAdUrl = SiteBaseUrl + "/ads/bottom-728x90.html?v=2";
        private const string SidebarAdUrl = SiteBaseUrl + "/ads/sidebar-300x250.html?v=2";
        private const string AdminUrl = SiteBaseUrl + "/admin";
        private const long MaxOfflineMs = 15L * 24L * 60L * 60L * 1000L;

        private const int BottomPanelHeight = 118;
        private const int RightPanelWidth = 332;

        private static readonly string DataDir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "Photo4x6Print"
        );
        private static readonly string PassFilePath = Path.Combine(DataDir, "offline-pass.json");
        private static readonly string WebViewUserDataDir = Path.Combine(DataDir, "webview2-ads");

        private static readonly HttpClient Http = new HttpClient
        {
            Timeout = TimeSpan.FromSeconds(5)
        };

        private static Form _hostForm;
        private static Panel _studioHost;
        private static Panel _bottomAdPanel;
        private static Panel _rightAdPanel;
        private static Panel _offlineOverlay;
        private static Label _lblStatus;
        private static WebView2 _bottomWebView;
        private static WebView2 _sidebarWebView;
        private static Size _originalClientSize;
        private static bool _adsVisible;
        private static bool _attached;
        private static CoreWebView2Environment _sharedEnv;
        private static Timer _adRefreshTimer;
        private const int AdRefreshIntervalMs = 22 * 60 * 1000; // 22 minutes

        public sealed class OfflineProPass
        {
            public bool active { get; set; }
            public string uid { get; set; }
            public string email { get; set; }
            public string planName { get; set; }
            public double expiresAtMs { get; set; }
            public double verifiedAtMs { get; set; }
            public string sig { get; set; }
        }

        public static void Attach(Form form)
        {
            if (_attached || form == null) return;
            _attached = true;
            _hostForm = form;
            _originalClientSize = form.ClientSize;

            WrapOriginalControlsInHost(form);
            BuildAdPanels(form);
            BuildOfflineOverlay(form);

            form.Load += async (s, e) => await InitializeOnLoadAsync();
            form.FormClosing += (s, e) => Cleanup();
        }

        private static void WrapOriginalControlsInHost(Form form)
        {
            form.SuspendLayout();

            _studioHost = new Panel
            {
                Name = "originalStudioHost",
                Location = Point.Empty,
                Size = _originalClientSize,
                Dock = DockStyle.Fill,
                AutoScroll = true,
                BackColor = form.BackColor
            };

            // Move original top-level Form1 controls verbatim into studioHost
            Control[] existing = new Control[form.Controls.Count];
            form.Controls.CopyTo(existing, 0);
            form.Controls.Clear();

            for (int i = existing.Length - 1; i >= 0; i--)
            {
                _studioHost.Controls.Add(existing[i]);
            }

            form.Controls.Add(_studioHost);
            form.ResumeLayout(false);
        }

        private static void BuildAdPanels(Form form)
        {
            // Bottom 728x90 Ad Bar
            _bottomAdPanel = new Panel
            {
                Name = "panelBottomAdBar",
                Dock = DockStyle.Bottom,
                Height = BottomPanelHeight,
                BackColor = Color.FromArgb(245, 247, 250),
                Padding = new Padding(4, 2, 4, 4),
                Visible = false
            };

            Panel bottomTopLine = new Panel
            {
                Dock = DockStyle.Top,
                Height = 1,
                BackColor = Color.FromArgb(215, 220, 228)
            };

            Label lblBottomTag = new Label
            {
                Text = "SPONSORED AD  •  728×90  (Hidden when printing or saving)",
                Dock = DockStyle.Top,
                Height = 16,
                Font = new Font("Segoe UI", 7.25f, FontStyle.Regular),
                ForeColor = Color.FromArgb(110, 118, 129),
                TextAlign = ContentAlignment.MiddleCenter
            };

            Panel bottomCenter = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = Color.Transparent
            };

            _bottomWebView = new WebView2
            {
                Size = new Size(728, 90),
                BackColor = Color.White,
                DefaultBackgroundColor = Color.White
            };

            bottomCenter.Resize += (s, e) => CenterControl(bottomCenter, _bottomWebView);
            bottomCenter.Controls.Add(_bottomWebView);

            _bottomAdPanel.Controls.Add(bottomCenter);
            _bottomAdPanel.Controls.Add(lblBottomTag);
            _bottomAdPanel.Controls.Add(bottomTopLine);
            bottomCenter.BringToFront();

            // Right 300x250 Ad Sidebar (width 332 gives full 300px + border with zero clipping)
            _rightAdPanel = new Panel
            {
                Name = "panelRightAdSidebar",
                Dock = DockStyle.Right,
                Width = RightPanelWidth,
                BackColor = Color.FromArgb(245, 247, 250),
                Padding = new Padding(6, 8, 6, 8),
                Visible = false
            };

            Panel rightLeftLine = new Panel
            {
                Dock = DockStyle.Left,
                Width = 1,
                BackColor = Color.FromArgb(215, 220, 228)
            };

            Panel rightInner = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = Color.Transparent,
                Padding = new Padding(4, 0, 0, 0)
            };

            Label lblSidebarTag = new Label
            {
                Text = "SPONSORED AD  •  300×250",
                Location = new Point(4, 2),
                Size = new Size(300, 16),
                Font = new Font("Segoe UI", 7.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(95, 104, 118),
                TextAlign = ContentAlignment.MiddleCenter
            };

            Panel sidebarBox = new Panel
            {
                Location = new Point(2, 22),
                Size = new Size(300, 250),
                BackColor = Color.White,
                BorderStyle = BorderStyle.FixedSingle
            };

            _sidebarWebView = new WebView2
            {
                Dock = DockStyle.Fill,
                DefaultBackgroundColor = Color.White
            };
            sidebarBox.Controls.Add(_sidebarWebView);

            // Compact Pro / Ad Control Box (lives strictly inside the Ads section)
            GroupBox grpAdsInfo = new GroupBox
            {
                Text = "Ads & Pro Account",
                Location = new Point(2, 286),
                Size = new Size(300, 198),
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(40, 50, 65)
            };

            _lblStatus = new Label
            {
                Text = "Checking connection...",
                Location = new Point(12, 24),
                Size = new Size(276, 34),
                Font = new Font("Segoe UI", 8.5f, FontStyle.Regular),
                ForeColor = Color.FromArgb(70, 80, 95)
            };

            Button btnLoginPro = new Button
            {
                Text = "Sign In / Remove Ads (Pro ₹2/15d)",
                Location = new Point(12, 66),
                Size = new Size(276, 34),
                BackColor = Color.FromArgb(24, 119, 242),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnLoginPro.FlatAppearance.BorderSize = 0;
            btnLoginPro.Click += async (s, e) => await OpenProLoginDialogAsync();

            Button btnRefreshAds = new Button
            {
                Text = "Refresh Ads",
                Location = new Point(12, 108),
                Size = new Size(134, 30),
                BackColor = Color.White,
                ForeColor = Color.FromArgb(45, 55, 70),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 8.25f, FontStyle.Regular),
                Cursor = Cursors.Hand
            };
            btnRefreshAds.Click += (s, e) => ReloadAds();

            Button btnOpenAdmin = new Button
            {
                Text = "Admin Panel",
                Location = new Point(154, 108),
                Size = new Size(134, 30),
                BackColor = Color.White,
                ForeColor = Color.FromArgb(45, 55, 70),
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 8.25f, FontStyle.Regular),
                Cursor = Cursors.Hand
            };
            btnOpenAdmin.Click += (s, e) => OpenExternal(AdminUrl);

            Label lblPrintNote = new Label
            {
                Text = "Note: Original Photo 4x6 Print controls & 300 DPI print output are 100% unchanged. Ads never print.",
                Location = new Point(12, 146),
                Size = new Size(276, 42),
                Font = new Font("Segoe UI", 7.75f, FontStyle.Regular),
                ForeColor = Color.FromArgb(100, 110, 125)
            };

            grpAdsInfo.Controls.Add(_lblStatus);
            grpAdsInfo.Controls.Add(btnLoginPro);
            grpAdsInfo.Controls.Add(btnRefreshAds);
            grpAdsInfo.Controls.Add(btnOpenAdmin);
            grpAdsInfo.Controls.Add(lblPrintNote);

            rightInner.Controls.Add(lblSidebarTag);
            rightInner.Controls.Add(sidebarBox);
            rightInner.Controls.Add(grpAdsInfo);

            _rightAdPanel.Controls.Add(rightInner);
            _rightAdPanel.Controls.Add(rightLeftLine);
            rightInner.BringToFront();

            // Dock ordering: add Bottom & Right behind studioHost so studioHost fills remaining exact original space
            form.Controls.Add(_rightAdPanel);
            form.Controls.Add(_bottomAdPanel);
            _bottomAdPanel.SendToBack();
            _rightAdPanel.SendToBack();
            _studioHost.BringToFront();
        }

        private static void BuildOfflineOverlay(Form form)
        {
            _offlineOverlay = new Panel
            {
                Name = "panelOfflineGate",
                Dock = DockStyle.Fill,
                BackColor = Color.FromArgb(242, 245, 250),
                Visible = false
            };

            Panel card = new Panel
            {
                Size = new Size(440, 260),
                BackColor = Color.White,
                BorderStyle = BorderStyle.FixedSingle
            };

            Label lblTitle = new Label
            {
                Text = "Internet Connection Required",
                Location = new Point(24, 28),
                Size = new Size(392, 34),
                Font = new Font("Segoe UI", 15f, FontStyle.Bold),
                ForeColor = Color.FromArgb(22, 32, 48),
                TextAlign = ContentAlignment.MiddleCenter
            };

            Label lblBody = new Label
            {
                Text = "Free mode sirf internet connection ke saath chalta hai.\n\nOffline bina internet aur bina ads chalane ke liye apna Pro Subscription (₹2 / 15 days) activate karein.",
                Location = new Point(28, 74),
                Size = new Size(384, 84),
                Font = new Font("Segoe UI", 9.5f, FontStyle.Regular),
                ForeColor = Color.FromArgb(75, 85, 102),
                TextAlign = ContentAlignment.MiddleCenter
            };

            Button btnRetry = new Button
            {
                Text = "Retry Internet",
                Location = new Point(44, 180),
                Size = new Size(165, 38),
                BackColor = Color.FromArgb(24, 119, 242),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9.25f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnRetry.FlatAppearance.BorderSize = 0;
            btnRetry.Click += async (s, e) => await RefreshAccessStateAsync();

            Button btnProOffline = new Button
            {
                Text = "Sign In (Pro Pass)",
                Location = new Point(226, 180),
                Size = new Size(165, 38),
                BackColor = Color.FromArgb(16, 138, 76),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Font = new Font("Segoe UI", 9.25f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            btnProOffline.FlatAppearance.BorderSize = 0;
            btnProOffline.Click += async (s, e) => await OpenProLoginDialogAsync();

            card.Controls.Add(lblTitle);
            card.Controls.Add(lblBody);
            card.Controls.Add(btnRetry);
            card.Controls.Add(btnProOffline);

            _offlineOverlay.Controls.Add(card);
            _offlineOverlay.Resize += (s, e) => CenterControl(_offlineOverlay, card);

            _studioHost.Controls.Add(_offlineOverlay);
            _offlineOverlay.BringToFront();
        }

        private static async Task InitializeOnLoadAsync()
        {
            await RefreshAccessStateAsync();
            IntegrityGuard.Initialize(_hostForm, VerifyRuntimeIntegrity);
        }

        private static bool VerifyRuntimeIntegrity()
        {
            if (_hostForm == null || _hostForm.IsDisposed) return true;

            // Verify Ad URLs remain pinned to the official Netlify origin
            if (!BottomAdUrl.StartsWith(IntegrityGuard.ExpectedAdOrigin, StringComparison.OrdinalIgnoreCase) ||
                !SidebarAdUrl.StartsWith(IntegrityGuard.ExpectedAdOrigin, StringComparison.OrdinalIgnoreCase))
            {
                return false;
            }

            // Verify original author label inside Form1 was not changed or hidden
            Control[] authorHits = _studioHost?.Controls.Find("lblAuthorName", true);
            if (authorHits != null && authorHits.Length > 0)
            {
                Label lblAuthor = authorHits[0] as Label;
                if (lblAuthor != null &&
                    !string.Equals((lblAuthor.Text ?? "").Trim(), IntegrityGuard.ExpectedAuthor, StringComparison.Ordinal))
                {
                    return false;
                }
            }

            // When in Free mode and window is normal/visible, ensure ad panels were not removed/hidden/collapsed
            if (_adsVisible && _hostForm.WindowState != FormWindowState.Minimized)
            {
                if (_bottomAdPanel == null || _bottomAdPanel.IsDisposed || !_bottomAdPanel.Visible || _bottomAdPanel.Parent != _hostForm || _bottomAdPanel.Height < 90)
                {
                    return false;
                }
                if (_rightAdPanel == null || _rightAdPanel.IsDisposed || !_rightAdPanel.Visible || _rightAdPanel.Parent != _hostForm || _rightAdPanel.Width < 280)
                {
                    return false;
                }
            }

            return true;
        }

        private static async Task RefreshAccessStateAsync()
        {
            OfflineProPass pass = ReadValidOfflinePass();
            if (pass != null)
            {
                ApplyProAdFreeLayout(pass);
                return;
            }

            // Free mode: show ads area & check internet connectivity
            ApplyFreeAdsLayout();
            bool online = await IsInternetOnlineAsync();

            if (online)
            {
                _offlineOverlay.Visible = false;
                _lblStatus.Text = "Free Mode (Online) • Ads active\nSign in with Pro to remove ads & go offline.";
                _lblStatus.ForeColor = Color.FromArgb(20, 120, 65);
                await EnsureAdsLoadedAsync();
                StartAdRefreshTimer();
            }
            else
            {
                StopAdRefreshTimer();
                _offlineOverlay.Visible = true;
                _offlineOverlay.BringToFront();
                _lblStatus.Text = "Offline • Free mode paused.\nConnect internet or activate Pro.";
                _lblStatus.ForeColor = Color.FromArgb(180, 40, 40);
            }
        }

        private static void ApplyFreeAdsLayout()
        {
            if (_adsVisible) return;
            _adsVisible = true;

            _bottomAdPanel.Visible = true;
            _rightAdPanel.Visible = true;
            _offlineOverlay.Visible = false;

            int targetW = _originalClientSize.Width + RightPanelWidth;
            int targetH = _originalClientSize.Height + BottomPanelHeight;

            Rectangle workArea = Screen.FromControl(_hostForm).WorkingArea;
            int maxW = Math.Max(_originalClientSize.Width, workArea.Width - 20);
            int maxH = Math.Max(_originalClientSize.Height, workArea.Height - 40);

            _hostForm.MinimumSize = new Size(Math.Min(targetW, maxW), Math.Min(targetH, maxH));
            _hostForm.ClientSize = new Size(Math.Min(targetW, maxW), Math.Min(targetH, maxH));
            _hostForm.Left = Math.Max(workArea.Left, workArea.Left + (workArea.Width - _hostForm.Width) / 2);
            _hostForm.Top = Math.Max(workArea.Top, workArea.Top + (workArea.Height - _hostForm.Height) / 2);

            if (_bottomWebView.Parent != null)
            {
                CenterControl(_bottomWebView.Parent, _bottomWebView);
            }
        }

        private static void ApplyProAdFreeLayout(OfflineProPass pass)
        {
            StopAdRefreshTimer();
            _adsVisible = false;
            _offlineOverlay.Visible = false;
            _bottomAdPanel.Visible = false;
            _rightAdPanel.Visible = false;

            _hostForm.MinimumSize = new Size(_originalClientSize.Width, _originalClientSize.Height + 13);
            _hostForm.ClientSize = _originalClientSize;

            try
            {
                string who = string.IsNullOrWhiteSpace(pass.email) ? "Pro Member" : pass.email;
                _hostForm.Text = "Photo 4x6 Print - @unfiltered.vijudo - PRO Offline Mode (" + who + ")";
            }
            catch { }
        }

        private static async Task EnsureAdsLoadedAsync()
        {
            try
            {
                if (_sharedEnv == null)
                {
                    Directory.CreateDirectory(WebViewUserDataDir);
                    _sharedEnv = await CoreWebView2Environment.CreateAsync(null, WebViewUserDataDir);
                }

                await InitAdWebViewAsync(_bottomWebView, BottomAdUrl);
                await InitAdWebViewAsync(_sidebarWebView, SidebarAdUrl);
            }
            catch (WebView2RuntimeNotFoundException)
            {
                ShowAdFallback("Edge WebView2 Runtime missing.\nInstall WebView2 to display ads.");
            }
            catch (Exception ex)
            {
                ShowAdFallback("Ads could not load: " + ex.Message);
            }
        }

        private static async Task InitAdWebViewAsync(WebView2 view, string adUrl)
        {
            if (view == null) return;

            if (view.CoreWebView2 == null)
            {
                await view.EnsureCoreWebView2Async(_sharedEnv);
                var settings = view.CoreWebView2.Settings;
                settings.AreDefaultContextMenusEnabled = false;
                settings.AreDevToolsEnabled = false;
                settings.IsStatusBarEnabled = false;
                settings.IsZoomControlEnabled = false;

                // Clicking an ad opens the user's default browser cleanly
                view.CoreWebView2.NewWindowRequested += (s, e) =>
                {
                    e.Handled = true;
                    if (!string.IsNullOrWhiteSpace(e.Uri))
                    {
                        OpenExternal(e.Uri);
                    }
                };

                view.CoreWebView2.NavigationStarting += (s, e) =>
                {
                    if (string.IsNullOrWhiteSpace(e.Uri)) return;
                    if (e.Uri.StartsWith(SiteBaseUrl, StringComparison.OrdinalIgnoreCase) ||
                        e.Uri.StartsWith("about:blank", StringComparison.OrdinalIgnoreCase) ||
                        e.Uri.StartsWith("data:", StringComparison.OrdinalIgnoreCase) ||
                        e.Uri.Contains("bauval.org", StringComparison.OrdinalIgnoreCase))
                    {
                        return;
                    }
                    e.Cancel = true;
                    OpenExternal(e.Uri);
                };
            }

            if (view.Source == null || !string.Equals(view.Source.ToString(), adUrl, StringComparison.OrdinalIgnoreCase))
            {
                view.CoreWebView2.Navigate(adUrl);
            }
        }

        private static void ReloadAds()
        {
            try
            {
                long ts = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
                if (_bottomWebView != null && _bottomWebView.CoreWebView2 != null)
                {
                    _bottomWebView.CoreWebView2.Navigate(BottomAdUrl + "&t=" + ts);
                }
                if (_sidebarWebView != null && _sidebarWebView.CoreWebView2 != null)
                {
                    _sidebarWebView.CoreWebView2.Navigate(SidebarAdUrl + "&t=" + ts);
                }
            }
            catch { }
        }

        private static void StartAdRefreshTimer()
        {
            if (_adRefreshTimer == null)
            {
                _adRefreshTimer = new Timer { Interval = AdRefreshIntervalMs };
                _adRefreshTimer.Tick += (s, e) =>
                {
                    if (!_adsVisible || _hostForm == null || _hostForm.IsDisposed) return;
                    if (_offlineOverlay != null && _offlineOverlay.Visible) return;
                    if (_hostForm.WindowState == FormWindowState.Minimized) return;
                    ReloadAds();
                };
            }
            if (!_adRefreshTimer.Enabled)
            {
                _adRefreshTimer.Start();
            }
        }

        private static void StopAdRefreshTimer()
        {
            try
            {
                if (_adRefreshTimer != null && _adRefreshTimer.Enabled)
                {
                    _adRefreshTimer.Stop();
                }
            }
            catch { }
        }

        private static void ShowAdFallback(string msg)
        {
            if (_lblStatus != null)
            {
                _lblStatus.Text = msg;
                _lblStatus.ForeColor = Color.FromArgb(150, 75, 0);
            }
        }

        private static async Task<bool> IsInternetOnlineAsync()
        {
            try
            {
                using (HttpRequestMessage req = new HttpRequestMessage(HttpMethod.Get, SiteBaseUrl + "/"))
                using (HttpResponseMessage res = await Http.SendAsync(req, HttpCompletionOption.ResponseHeadersRead))
                {
                    return (int)res.StatusCode >= 200 && (int)res.StatusCode < 500;
                }
            }
            catch
            {
                return false;
            }
        }

        private static async Task OpenProLoginDialogAsync()
        {
            using (Form dlg = new Form())
            {
                dlg.Text = "Photo 4x6 Print — Sign In / Pro Subscription";
                dlg.Size = new Size(1020, 700);
                dlg.StartPosition = FormStartPosition.CenterParent;
                dlg.Icon = _hostForm.Icon;

                WebView2 web = new WebView2 { Dock = DockStyle.Fill };
                dlg.Controls.Add(web);

                Timer pollTimer = new Timer { Interval = 2500 };
                bool passFound = false;

                dlg.Load += async (s, e) =>
                {
                    try
                    {
                        if (_sharedEnv == null)
                        {
                            Directory.CreateDirectory(WebViewUserDataDir);
                            _sharedEnv = await CoreWebView2Environment.CreateAsync(null, WebViewUserDataDir);
                        }
                        await web.EnsureCoreWebView2Async(_sharedEnv);
                        web.CoreWebView2.Navigate(SiteBaseUrl + "/");
                        pollTimer.Start();
                    }
                    catch (Exception ex)
                    {
                        MessageBox.Show(dlg, "WebView2 Runtime required for sign-in:\n" + ex.Message, "Sign In", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                        dlg.Close();
                    }
                };

                pollTimer.Tick += async (s, e) =>
                {
                    if (passFound || web.CoreWebView2 == null) return;
                    try
                    {
                        string raw = await web.CoreWebView2.ExecuteScriptAsync("window.localStorage.getItem('photo4x6_offline_pass_v1')");
                        if (string.IsNullOrWhiteSpace(raw) || raw == "null") return;

                        string json = JsonSerializer.Deserialize<string>(raw);
                        if (string.IsNullOrWhiteSpace(json)) return;

                        OfflineProPass parsed = JsonSerializer.Deserialize<OfflineProPass>(json);
                        if (IsPassValid(parsed))
                        {
                            passFound = true;
                            pollTimer.Stop();
                            SaveOfflinePass(parsed);
                            MessageBox.Show(dlg, "Pro Subscription verified! Ads removed & Offline Pro Mode unlocked.", "Pro Active", MessageBoxButtons.OK, MessageBoxIcon.Information);
                            dlg.Close();
                        }
                    }
                    catch { }
                };

                dlg.FormClosing += (s, e) =>
                {
                    pollTimer.Stop();
                    pollTimer.Dispose();
                    web.Dispose();
                };

                dlg.ShowDialog(_hostForm);
            }

            await RefreshAccessStateAsync();
        }

        private static OfflineProPass ReadValidOfflinePass()
        {
            try
            {
                if (!File.Exists(PassFilePath)) return null;
                string json = File.ReadAllText(PassFilePath);
                OfflineProPass pass = JsonSerializer.Deserialize<OfflineProPass>(json);
                if (!IsPassValid(pass)) return null;

                // Reject manually forged or edited offline-pass.json files
                string expectedSig = IntegrityGuard.ComputePassSignature(
                    pass.active,
                    pass.uid,
                    pass.email,
                    pass.planName,
                    pass.expiresAtMs,
                    pass.verifiedAtMs
                );
                if (string.IsNullOrEmpty(pass.sig) ||
                    !string.Equals(pass.sig, expectedSig, StringComparison.Ordinal))
                {
                    try { File.Delete(PassFilePath); } catch { }
                    IntegrityGuard.TriggerAutoClose("Subscription pass file was tampered with.");
                    return null;
                }
                return pass;
            }
            catch
            {
                return null;
            }
        }

        private static bool IsPassValid(OfflineProPass pass)
        {
            if (pass == null || !pass.active) return false;
            double now = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            if (double.IsNaN(pass.expiresAtMs) || double.IsNaN(pass.verifiedAtMs)) return false;
            if (pass.expiresAtMs <= now) return false;
            if (now - pass.verifiedAtMs > MaxOfflineMs) return false;
            return true;
        }

        private static void SaveOfflinePass(OfflineProPass pass)
        {
            try
            {
                pass.sig = IntegrityGuard.ComputePassSignature(
                    pass.active,
                    pass.uid,
                    pass.email,
                    pass.planName,
                    pass.expiresAtMs,
                    pass.verifiedAtMs
                );
                Directory.CreateDirectory(DataDir);
                File.WriteAllText(PassFilePath, JsonSerializer.Serialize(pass));
            }
            catch { }
        }

        /// <summary>
        /// Shows a policy-compliant 5-second sponsored countdown before printing for Free users.
        /// Active Pro subscribers bypass immediately (0s wait, no ads).
        /// Clicking the ad is optional (never forced, to protect the Adsterra account from bans).
        /// </summary>
        public static bool WaitForPrePrintAd(IWin32Window owner)
        {
            if (ReadValidOfflinePass() != null)
            {
                return true;
            }

            if (_offlineOverlay != null && _offlineOverlay.Visible)
            {
                MessageBox.Show(
                    owner,
                    "Free mode me print karne ke liye internet connection zaroori hai.\n\nOffline aur instant print ke liye Pro Subscription activate karein.",
                    "Internet Required",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information
                );
                return false;
            }

            const int waitSeconds = 5;
            int remaining = waitSeconds;
            bool proceed = false;
            bool openProAfter = false;

            using (Form dlg = new Form())
            {
                dlg.Text = "Preparing Print — Sponsored Preview";
                dlg.ClientSize = new Size(340, 422);
                dlg.FormBorderStyle = FormBorderStyle.FixedDialog;
                dlg.MaximizeBox = false;
                dlg.MinimizeBox = false;
                dlg.StartPosition = FormStartPosition.CenterParent;
                dlg.BackColor = Color.White;
                if (_hostForm != null) dlg.Icon = _hostForm.Icon;

                Label lblHeader = new Label
                {
                    Text = "Preparing Print (" + remaining + "s)",
                    Location = new Point(16, 12),
                    Size = new Size(308, 24),
                    Font = new Font("Segoe UI", 11f, FontStyle.Bold),
                    ForeColor = Color.FromArgb(20, 30, 48),
                    TextAlign = ContentAlignment.MiddleCenter
                };

                Label lblSub = new Label
                {
                    Text = "SPONSORED AD  •  Pro subscribers skip this wait",
                    Location = new Point(16, 36),
                    Size = new Size(308, 16),
                    Font = new Font("Segoe UI", 7.25f, FontStyle.Regular),
                    ForeColor = Color.FromArgb(105, 114, 126),
                    TextAlign = ContentAlignment.MiddleCenter
                };

                ProgressBar progress = new ProgressBar
                {
                    Location = new Point(20, 56),
                    Size = new Size(300, 8),
                    Minimum = 0,
                    Maximum = waitSeconds,
                    Value = 0,
                    Style = ProgressBarStyle.Continuous
                };

                Panel adFrame = new Panel
                {
                    Location = new Point(20, 72),
                    Size = new Size(300, 250),
                    BorderStyle = BorderStyle.FixedSingle,
                    BackColor = Color.White
                };

                WebView2 web = new WebView2
                {
                    Dock = DockStyle.Fill,
                    DefaultBackgroundColor = Color.White
                };
                adFrame.Controls.Add(web);

                Label lblHint = new Label
                {
                    Text = "Free print " + remaining + " second me unlock hoga.\nAd par click karna optional hai.",
                    Location = new Point(16, 327),
                    Size = new Size(308, 30),
                    Font = new Font("Segoe UI", 8f, FontStyle.Regular),
                    ForeColor = Color.FromArgb(90, 99, 112),
                    TextAlign = ContentAlignment.MiddleCenter
                };

                Button btnPrintNow = new Button
                {
                    Text = "Please wait " + remaining + "s...",
                    Location = new Point(20, 360),
                    Size = new Size(192, 34),
                    Enabled = false,
                    BackColor = Color.FromArgb(220, 224, 230),
                    ForeColor = Color.FromArgb(100, 108, 120),
                    FlatStyle = FlatStyle.Flat,
                    Font = new Font("Segoe UI", 9f, FontStyle.Bold),
                    Cursor = Cursors.Arrow
                };
                btnPrintNow.FlatAppearance.BorderSize = 0;
                btnPrintNow.Click += (s, e) =>
                {
                    proceed = true;
                    dlg.Close();
                };

                Button btnGoPro = new Button
                {
                    Text = "Go Pro (0s)",
                    Location = new Point(220, 360),
                    Size = new Size(100, 34),
                    BackColor = Color.FromArgb(255, 243, 205),
                    ForeColor = Color.FromArgb(140, 88, 0),
                    FlatStyle = FlatStyle.Flat,
                    Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                    Cursor = Cursors.Hand
                };
                btnGoPro.FlatAppearance.BorderColor = Color.FromArgb(240, 200, 90);
                btnGoPro.Click += (s, e) =>
                {
                    openProAfter = true;
                    dlg.Close();
                };

                Label lblCancel = new Label
                {
                    Text = "Cancel",
                    Location = new Point(140, 398),
                    Size = new Size(60, 18),
                    Font = new Font("Segoe UI", 8f, FontStyle.Underline),
                    ForeColor = Color.FromArgb(110, 118, 129),
                    TextAlign = ContentAlignment.MiddleCenter,
                    Cursor = Cursors.Hand
                };
                lblCancel.Click += (s, e) => dlg.Close();

                Timer countdown = new Timer { Interval = 1000 };
                countdown.Tick += (s, e) =>
                {
                    remaining--;
                    if (remaining <= 0)
                    {
                        countdown.Stop();
                        progress.Value = waitSeconds;
                        lblHeader.Text = "Print Ready!";
                        lblHint.Text = "Ab aap Print Now dabakar 4x6 photo print kar sakte hain.";
                        btnPrintNow.Enabled = true;
                        btnPrintNow.Text = "Print Now";
                        btnPrintNow.BackColor = Color.FromArgb(16, 138, 76);
                        btnPrintNow.ForeColor = Color.White;
                        btnPrintNow.Cursor = Cursors.Hand;
                    }
                    else
                    {
                        progress.Value = Math.Min(waitSeconds, waitSeconds - remaining);
                        lblHeader.Text = "Preparing Print (" + remaining + "s)";
                        lblHint.Text = "Free print " + remaining + " second me unlock hoga.\nAd par click karna optional hai.";
                        btnPrintNow.Text = "Please wait " + remaining + "s...";
                    }
                };

                dlg.Controls.Add(lblHeader);
                dlg.Controls.Add(lblSub);
                dlg.Controls.Add(progress);
                dlg.Controls.Add(adFrame);
                dlg.Controls.Add(lblHint);
                dlg.Controls.Add(btnPrintNow);
                dlg.Controls.Add(btnGoPro);
                dlg.Controls.Add(lblCancel);

                dlg.Load += async (s, e) =>
                {
                    countdown.Start();
                    try
                    {
                        await InitAdWebViewAsync(web, SidebarAdUrl + "&p=" + DateTimeOffset.UtcNow.ToUnixTimeSeconds());
                    }
                    catch { }
                };

                dlg.FormClosing += (s, e) =>
                {
                    countdown.Stop();
                    countdown.Dispose();
                    try { web.Dispose(); } catch { }
                };

                dlg.ShowDialog(owner);
            }

            if (openProAfter)
            {
                _ = OpenProLoginDialogAsync();
                return false;
            }

            return proceed;
        }

        private static void CenterControl(Control parent, Control child)
        {
            if (parent == null || child == null) return;
            child.Left = Math.Max(0, (parent.ClientSize.Width - child.Width) / 2);
            child.Top = Math.Max(0, (parent.ClientSize.Height - child.Height) / 2);
        }

        private static void OpenExternal(string url)
        {
            try
            {
                if (!url.StartsWith("https://", StringComparison.OrdinalIgnoreCase) &&
                    !url.StartsWith("http://", StringComparison.OrdinalIgnoreCase))
                {
                    return;
                }
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            }
            catch { }
        }

        private static void Cleanup()
        {
            IntegrityGuard.Stop();
            StopAdRefreshTimer();
            try { _adRefreshTimer?.Dispose(); } catch { }
            try { _bottomWebView?.Dispose(); } catch { }
            try { _sidebarWebView?.Dispose(); } catch { }
        }
    }
}
